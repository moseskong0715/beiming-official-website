package cn.beiming.resource;

import cn.beiming.core.BusinessCoreServiceApplication;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * 资源库「我的下载记录 / 我的收藏」的 PostgreSQL 真库验收。
 *
 * <p>核心要证的不是「能存」，而是**下一次业务写不会把收藏洗掉** —— resource 的写路径是
 * {@code replaceRows}（DELETE 全表 + 重插），收藏表如果没进 loadAll/replaceRows，
 * 任何一次无关的资源写都会静默清空它，且不报错。
 *
 * <p>契约见 docs/api-reference.md「我的下载记录与收藏（2026-12-23 定）」。
 */
@SpringBootTest(
        classes = BusinessCoreServiceApplication.class,
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
                "beiming.business-core.test-control-headers.enabled=true",
                "spring.autoconfigure.exclude=",
                "spring.flyway.enabled=true"
        }
)
@Testcontainers
class ResourceUserMarksPostgresIntegrationTest {
    private static final String FLOW_ID = "resource-marks-" + UUID.randomUUID();

    static {
        System.setProperty("api.version", System.getProperty("api.version", "1.40"));
    }

    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("beiming_resource_marks")
            .withUsername("beiming")
            .withPassword("beiming");

    @DynamicPropertySource
    static void postgresqlProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.datasource.driver-class-name", POSTGRES::getDriverClassName);
    }

    @LocalServerPort
    int port;

    @Autowired
    ObjectMapper objectMapper;

    @Autowired
    ResourceStore store;

    @Test
    void favoritePersistsToResourceFavoritesAndSurvivesUnrelatedBusinessWrite() throws Exception {
        exchange(HttpMethod.POST, "/api/v1/resources/res-public-client/favorite", "user-token",
                requestId("fav-add"), Map.of(), 200);

        try (Connection connection = openConnection()) {
            assertSingleValue(connection,
                    "SELECT COUNT(*) FROM resource_favorites WHERE actor_user_id = 'user' AND resource_id = 'res-public-client'",
                    1L);
        }
        System.out.println("SQL evidence: POST /resources/{id}/favorite wrote a resource_favorites row for actor=user.");

        // 关键一步：任何一次后续业务写都会走 replaceRows（DELETE 全表 + 重插）。
        // 这里用一次无关的资源创建当「下一次业务写」。
        String slug = "marks-decoy-" + UUID.randomUUID().toString().replace("-", "").substring(0, 8);
        exchange(HttpMethod.POST, "/api/v1/resources/admin/items", "admin-token", requestId("fav-decoy"),
                resourceBody(slug), 201);

        try (Connection connection = openConnection()) {
            assertSingleValue(connection,
                    "SELECT COUNT(*) FROM resource_favorites WHERE actor_user_id = 'user' AND resource_id = 'res-public-client'",
                    1L);
        }
        System.out.println("SQL evidence: resource_favorites survived an unrelated resource write that rewrote every other table.");

        JsonNode favorites = exchangeGet("/api/v1/resources/me/favorites", "user-token", requestId("fav-list"), 200);
        assertThat(favorites.at("/data/total").asInt()).isEqualTo(1);
        assertThat(favorites.at("/data/items/0/resourceId").asText()).isEqualTo("res-public-client");
    }

    /**
     * 重启（bootstrap 从库读回）后收藏仍在，并且能正常取消。
     *
     * <p>loadAll 漏读 favorites 时，bootstrap 会读到空列表 —— 重启一次收藏全丢。
     */
    @Test
    void favoritesSurviveBootstrapReloadAndCanStillBeUnfavorited() throws Exception {
        exchange(HttpMethod.POST, "/api/v1/resources/res-public-client/favorite", "user-token",
                requestId("reload-fav-add"), Map.of(), 200);

        // 模拟进程重启：内存清空后从库整体读回。
        store.bootstrap();

        JsonNode favorites = exchangeGet("/api/v1/resources/me/favorites", "user-token", requestId("reload-fav-list"), 200);
        assertThat(favorites.at("/data/total").asInt())
                .as("bootstrap 必须把 resource_favorites 读回内存，否则重启一次收藏全丢")
                .isEqualTo(1);

        exchange(HttpMethod.DELETE, "/api/v1/resources/res-public-client/favorite", "user-token",
                requestId("reload-fav-del"), Map.of(), 200);
        try (Connection connection = openConnection()) {
            assertSingleValue(connection,
                    "SELECT COUNT(*) FROM resource_favorites WHERE actor_user_id = 'user' AND resource_id = 'res-public-client'",
                    0L);
        }
        System.out.println("SQL evidence: resource_favorites read back by bootstrap and deleted through the API.");
    }

    /**
     * 下载记录按 actor_user_id 归属：登录用户的下载能读到，匿名下载不属于任何人。
     *
     * <p>注意既有口径：{@code download()} 对 PUBLIC 资源**即使带了 token 也不解析用户**
     * （不解析就等于不认人），所以「登录着下载公开资源」记的是匿名。要验证归属必须走
     * AUTHENTICATED 资源 —— 那里才真的 requireAuthenticated。
     */
    @Test
    void downloadRecordsAreScopedToTheActingUserAndAudited() throws Exception {
        JsonNode download = exchange(HttpMethod.POST,
                "/api/v1/resources/res-auth-doc/versions/ver-auth-doc-1/download",
                "user-token", requestId("dl-user"), Map.of(), 200);
        String ticketId = download.at("/data/ticketId").asText();

        exchange(HttpMethod.POST,
                "/api/v1/resources/res-public-client/versions/ver-client-1/download",
                null, requestId("dl-anon"), Map.of(), 200);

        JsonNode mine = exchangeGet("/api/v1/resources/me/downloads", "user-token", requestId("dl-list"), 200);
        assertThat(mine.at("/data/items")).hasSize(1);
        assertThat(mine.at("/data/items/0/ticketId").asText()).isEqualTo(ticketId);

        try (Connection connection = openConnection()) {
            assertSingleValue(connection,
                    "SELECT COUNT(*) FROM resource_download_records WHERE ticket_id = ? AND actor_user_id = 'user' AND anonymous = false",
                    ticketId, 1L);
            assertSingleValue(connection,
                    "SELECT COUNT(*) FROM resource_download_records WHERE request_id = ? AND actor_user_id IS NULL AND anonymous = true",
                    requestId("dl-anon"), 1L);
        }
        System.out.println("SQL evidence: download records carry actor_user_id for logged-in downloads and null for anonymous ones.");
    }

    private JsonNode exchange(HttpMethod method, String path, String token, String requestId, Map<String, Object> body, int expectedStatus) throws Exception {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        if (token != null) {
            headers.setBearerAuth(token);
        }
        headers.set("X-Request-Id", requestId);
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .method(method.name(), HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body == null ? Map.of() : body)));
        headers.forEach((name, values) -> values.forEach(value -> request.header(name, value)));
        HttpResponse<String> response = HttpClient.newHttpClient().send(request.build(), HttpResponse.BodyHandlers.ofString());
        assertThat(response.statusCode()).as(path + " -> " + response.body()).isEqualTo(expectedStatus);
        return objectMapper.readTree(response.body());
    }

    private JsonNode exchangeGet(String path, String token, String requestId, int expectedStatus) throws Exception {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) {
            headers.setBearerAuth(token);
        }
        headers.set("X-Request-Id", requestId);
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).GET();
        headers.forEach((name, values) -> values.forEach(value -> request.header(name, value)));
        HttpResponse<String> response = HttpClient.newHttpClient().send(request.build(), HttpResponse.BodyHandlers.ofString());
        assertThat(response.statusCode()).as(path + " -> " + response.body()).isEqualTo(expectedStatus);
        return objectMapper.readTree(response.body());
    }

    private Map<String, Object> resourceBody(String slug) {
        Map<String, Object> body = new java.util.LinkedHashMap<>();
        body.put("type", "CLIENT_PACK");
        body.put("visibility", "PUBLIC");
        body.put("slug", slug);
        body.put("title", "Client Pack " + slug);
        body.put("summary", "PostgreSQL resource summary");
        body.put("description", "PostgreSQL resource description");
        body.put("categoryId", "cat-client");
        body.put("tags", List.of("p0"));
        body.put("adminNote", "internal note");
        body.put("reason", "resource marks evidence");
        return body;
    }

    private String requestId(String name) {
        return "req-" + FLOW_ID + "-" + name;
    }

    private static Connection openConnection() throws Exception {
        return DriverManager.getConnection(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
    }

    private static void assertSingleValue(Connection connection, String sql, Object expected) throws Exception {
        try (PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet result = statement.executeQuery()) {
            assertThat(result.next()).as(sql).isTrue();
            assertThat(result.getObject(1)).as(sql).isEqualTo(expected);
            assertThat(result.next()).as(sql + " must return one row").isFalse();
        }
    }

    private static void assertSingleValue(Connection connection, String sql, Object first, Object expected) throws Exception {
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setObject(1, first);
            try (ResultSet result = statement.executeQuery()) {
                assertThat(result.next()).as(sql).isTrue();
                assertThat(result.getObject(1)).as(sql).isEqualTo(expected);
                assertThat(result.next()).as(sql + " must return one row").isFalse();
            }
        }
    }
}
