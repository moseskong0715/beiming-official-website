package cn.beiming.resource;

import cn.beiming.core.BusinessCoreServiceApplication;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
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

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * DRIVE_NODE 文件后端契约测试（{@code docs/api-reference.md} resource 的 drive 章节）。
 *
 * <p>用一台本地 {@link HttpServer} 冒充北冥云盘内部接口：它<b>真的验 HMAC 签名</b>，
 * 验不过就回 401 —— 这样同时测到「官网签得对」。容器只用于 resource 自己的 PostgreSQL。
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
class ResourceDriveIntegrationTest {
    private static final String FLOW_ID = "resource-drive-" + UUID.randomUUID();
    private static final String SECRET = "drive-internal-secret-for-resource-test-0123456789";

    static {
        System.setProperty("api.version", System.getProperty("api.version", "1.40"));
    }

    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("beiming_resource_drive")
            .withUsername("beiming")
            .withPassword("beiming");

    /** 假云盘：按路径回不同结果，并真的校验 HMAC。 */
    static final HttpServer DRIVE;
    static final AtomicLong NODE_SEQ = new AtomicLong(7000);
    static volatile boolean forceInvalidRoot = false;
    static volatile int lastLimitKbps = 1229;

    static {
        try {
            DRIVE = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            DRIVE.createContext("/", ResourceDriveIntegrationTest::handleDrive);
            DRIVE.start();
        } catch (Exception e) {
            throw new IllegalStateException("failed to start fake drive server", e);
        }
    }

    static void handleDrive(HttpExchange ex) throws java.io.IOException {
        String uri = ex.getRequestURI().getPath();
        String method = ex.getRequestMethod();
        try {
            if (!signatureOk(ex)) {
                respond(ex, 401, envelope(41000, "unauthorized", null));
                return;
            }
            handleDriveChecked(ex, uri, method);
        } catch (Exception e) {
            respond(ex, 500, envelope(50000, "drive mock error", null));
        }
    }

    static void handleDriveChecked(HttpExchange ex, String uri, String method) throws Exception {
        if (uri.equals("/api/internal/resource-library/verify") && method.equals("POST")) {
                Map<String, Object> req = readJson(ex);
                String path = String.valueOf(req.get("path"));
                boolean requireDir = !Boolean.FALSE.equals(req.get("requireDirectory"));
                if (path.equals("/rejected")) {
                    respond(ex, 403, envelope(42000, "no permission", null));
                    return;
                }
                if (forceInvalidRoot && path.equals("/lib")) {
                    respond(ex, 403, envelope(42000, "root revoked", null));
                    return;
                }
                Map<String, Object> data = new LinkedHashMap<>();
                data.put("ownerId", 12);
                data.put("ownerEmail", req.get("ownerEmail"));
                data.put("ownerRole", "USER");
                data.put("nodeId", path.equals("/lib") ? 88L : (requireDir ? 88L : 9001L));
                data.put("nodePath", path);
                data.put("kind", requireDir ? "dir" : "file");
                data.put("status", "READY");
                data.put("canBrowse", true);
                data.put("canDownload", true);
                data.put("size", requireDir ? 0 : 4096);
                data.put("sha256", null);
                respond(ex, 200, envelope(0, "success", data));
                return;
            }
            if (uri.startsWith("/api/internal/resource-library/nodes/") && uri.endsWith("/ticket")
                    && method.equals("POST")) {
                String idPart = uri.substring("/api/internal/resource-library/nodes/".length(),
                        uri.length() - "/ticket".length());
                long nodeId = Long.parseLong(idPart);
                String token = UUID.randomUUID().toString().replace("-", "") + UUID.randomUUID().toString().replace("-", "");
                Map<String, Object> data = new LinkedHashMap<>();
                data.put("token", token);
                data.put("downloadPath", "/files/dl/" + token);
                data.put("expiresAt", "2026-12-31T00:00:00Z");
                data.put("nodeId", nodeId);
                data.put("nodePath", "/lib/pkg.zip");
                data.put("size", 4096);
                data.put("sha256", "a".repeat(64));
                data.put("name", "pkg.zip");
                respond(ex, 200, envelope(0, "success", data));
                return;
            }
            if (uri.equals("/api/internal/resource-library/download-limit")) {
                if (method.equals("GET")) {
                    respond(ex, 200, envelope(0, "success", limitView()));
                    return;
                }
                if (method.equals("PUT")) {
                    Map<String, Object> req = readJson(ex);
                    lastLimitKbps = ((Number) req.get("kbps")).intValue();
                    respond(ex, 200, envelope(0, "success", limitView()));
                    return;
                }
            }
            respond(ex, 404, envelope(43000, "not found", null));
    }

    static Map<String, Object> limitView() {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("kbps", lastLimitKbps);
        data.put("source", "db");
        data.put("envDefault", 1229);
        data.put("updatedAt", "2026-12-21T00:00:00Z");
        return data;
    }

    static boolean signatureOk(HttpExchange ex) throws Exception {
        String requestId = ex.getRequestHeaders().getFirst("X-Beiming-Internal-Request-Id");
        String timestamp = ex.getRequestHeaders().getFirst("X-Beiming-Internal-Timestamp");
        String signature = ex.getRequestHeaders().getFirst("X-Beiming-Internal-Signature");
        if (requestId == null || timestamp == null || signature == null) return false;
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        String payload = ex.getRequestMethod().toUpperCase() + "\n" + ex.getRequestURI().getPath()
                + "\n" + requestId + "\n" + timestamp;
        String expected = HexFormat.of().formatHex(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
        return MessageDigest.isEqual(expected.getBytes(StandardCharsets.US_ASCII),
                signature.getBytes(StandardCharsets.US_ASCII));
    }

    @SuppressWarnings("unchecked")
    static Map<String, Object> readJson(HttpExchange ex) throws Exception {
        byte[] bytes = ex.getRequestBody().readAllBytes();
        if (bytes.length == 0) return new LinkedHashMap<>();
        return new ObjectMapper().readValue(bytes, Map.class);
    }

    static Map<String, Object> envelope(int code, String message, Object data) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("code", code);
        m.put("message", message);
        m.put("data", data);
        return m;
    }

    static void respond(HttpExchange ex, int status, Map<String, Object> body) throws java.io.IOException {
        byte[] bytes = new ObjectMapper().writeValueAsBytes(body);
        ex.getResponseHeaders().set("Content-Type", "application/json");
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream out = ex.getResponseBody()) {
            out.write(bytes);
        }
    }

    @AfterAll
    static void stopDrive() {
        DRIVE.stop(0);
    }

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.datasource.driver-class-name", POSTGRES::getDriverClassName);
        registry.add("resource.drive.base-url", () -> "http://127.0.0.1:" + DRIVE.getAddress().getPort());
        registry.add("resource.drive.internal-secret", () -> SECRET);
    }

    @LocalServerPort
    int port;

    @Autowired
    ObjectMapper objectMapper;

    @Autowired
    ResourceStore store;

    @Autowired
    ResourcePersistence persistence;

    // ---------- 绑定 ----------

    @Test
    void bindingRequiresOwnerAndVerifyThenInvalidatingProof() throws Exception {
        // 未绑定时 GET 返回 configured=false
        JsonNode before = exchangeGet("/api/v1/resources/admin/drive-binding", "helper-token", "drive-binding-get", 200);
        assertThat(before.at("/data/configured").asBoolean()).isFalse();

        // helper 不能 PUT（仅 OWNER）
        exchangeExpect(HttpMethod.PUT, "/api/v1/resources/admin/drive-binding", "helper-token",
                "drive-binding-put-helper", Map.of("ownerEmail", "lib@beiming.local", "rootPath", "/lib",
                        "reason", "helper attempt"), 403);

        // OWNER 正常绑定
        JsonNode bound = exchangeExpect(HttpMethod.PUT, "/api/v1/resources/admin/drive-binding", "owner-token",
                "drive-binding-put-owner", Map.of("ownerEmail", "lib@beiming.local", "rootPath", "/lib",
                        "reason", "bind library root"), 200);
        assertThat(bound.at("/data/configured").asBoolean()).isTrue();
        assertThat(bound.at("/data/rootNodeId").asLong()).isEqualTo(88L);
        assertThat(bound.at("/data/status").asText()).isEqualTo("ACTIVE");
        assertThat(bound.at("/data/ownerEmail").asText()).isEqualTo("lib@beiming.local");

        // 绑定落库：从库里读回
        DriveBinding persisted = persistence.loadDriveBinding();
        assertThat(persisted).isNotNull();
        assertThat(persisted.ownerEmail()).isEqualTo("lib@beiming.local");
        assertThat(persisted.rootPath()).isEqualTo("/lib");

        // 换成一个云盘会拒绝的根：旧绑定必须原样保留
        exchangeExpect(HttpMethod.PUT, "/api/v1/resources/admin/drive-binding", "owner-token",
                "drive-binding-put-bad", Map.of("ownerEmail", "lib@beiming.local", "rootPath", "/rejected",
                        "reason", "bad root"), 422);
        DriveBinding stillOld = persistence.loadDriveBinding();
        assertThat(stillOld.rootPath()).as("验证失败时旧绑定不得被覆盖").isEqualTo("/lib");
        assertThat(stillOld.status()).isEqualTo("ACTIVE");

        // 重新验证：云盘拒绝根 → 置 INVALID 返回 409/43617
        forceInvalidRoot = true;
        try {
            exchangeExpect(HttpMethod.POST, "/api/v1/resources/admin/drive-binding/verify", "admin-token",
                    "drive-binding-verify-invalid", Map.of("reason", "reverify"), 409);
        } finally {
            forceInvalidRoot = false;
        }
        assertThat(persistence.loadDriveBinding().status()).isEqualTo("INVALID");

        // 恢复正常再验证一次：回到 ACTIVE
        JsonNode ok = exchangeExpect(HttpMethod.POST, "/api/v1/resources/admin/drive-binding/verify", "admin-token",
                "drive-binding-verify-ok", Map.of("reason", "reverify ok"), 200);
        assertThat(ok.at("/data/status").asText()).isEqualTo("ACTIVE");
        System.out.println("SQL evidence: drive binding persisted and preserved across failed updates.");
    }

    // ---------- DRIVE_NODE 版本 + 下载 + 列集 ----------

    @Test
    void driveNodeVersionCreateDownloadAndReloadColumnCoverage() throws Exception {
        // 前置：确保绑定是 ACTIVE
        exchangeExpect(HttpMethod.PUT, "/api/v1/resources/admin/drive-binding", "owner-token",
                "drive-vc-bind", Map.of("ownerEmail", "lib@beiming.local", "rootPath", "/lib", "reason", "ensure"), 200);

        String slug = uniqueSlug("drive-node");
        String resourceId = exchangeExpect(HttpMethod.POST, "/api/v1/resources/admin/items", "admin-token",
                "drive-vc-create", resourceBody(slug, "/lib/pkg.zip"), 201).at("/data/resourceId").asText();

        // 建 DRIVE_NODE 版本（带 path）：会调 /verify 解析 nodeId
        JsonNode version = exchangeExpect(HttpMethod.POST,
                "/api/v1/resources/admin/items/" + resourceId + "/versions", "admin-token",
                "drive-vc-version", driveVersionBody("drive-v-1", "/lib/pkg.zip"), 201);
        assertThat(version.at("/data/downloadEntry/provider").asText()).isEqualTo("DRIVE_NODE");
        assertThat(version.at("/data/downloadEntry/driveNodePath").asText()).isEqualTo("/lib/pkg.zip");
        assertThat(version.at("/data/downloadEntry/driveNodeId").asLong()).isEqualTo(9001L);

        // 发布
        exchangeExpect(HttpMethod.PATCH, "/api/v1/resources/admin/items/" + resourceId + "/publish", "admin-token",
                "drive-vc-publish", Map.of("reason", "publish drive node"), 200);

        // 公开列表里能看到，且 downloadAvailable
        JsonNode list = exchangeGet("/api/v1/resources?pageSize=100", null, "drive-vc-list", 200);
        boolean listed = false;
        for (JsonNode item : list.at("/data/items")) {
            if (slug.equals(item.path("slug").asText())) {
                listed = true;
                assertThat(item.path("downloadAvailable").asBoolean()).isTrue();
            }
        }
        assertThat(listed).as("DRIVE_NODE 资源发布后应出现在公开列表").isTrue();

        // 匿名下载：拿到 /files/dl/{token}
        String versionId = version.at("/data/versionId").asText();
        String entryId = version.at("/data/downloadEntry/downloadEntryId").asText();
        JsonNode ticket = exchangeExpect(HttpMethod.POST,
                "/api/v1/resources/" + resourceId + "/versions/" + versionId + "/download", null,
                "drive-vc-download", Map.of("downloadEntryId", entryId), 200);
        assertThat(ticket.at("/data/provider").asText()).isEqualTo("DRIVE_NODE");
        assertThat(ticket.at("/data/downloadUrl").asText()).startsWith("/files/dl/");
        assertThat(ticket.at("/data/degraded").asBoolean()).isFalse();

        // 列集回归：触发一次全表重写（再建一条资源），再从库读回，DRIVE_NODE 两列必须还在
        String decoy = uniqueSlug("drive-decoy");
        exchangeExpect(HttpMethod.POST, "/api/v1/resources/admin/items", "admin-token", "drive-vc-decoy",
                resourceBody(decoy, null), 201);
        ResourcePersistence.ResourceSnapshot snapshot = persistence.loadAll();
        Map<String, Object> reloadedVersion = snapshot.versionsByResourceId().get(resourceId).stream()
                .filter(v -> versionId.equals(v.get("versionId"))).findFirst().orElseThrow();
        @SuppressWarnings("unchecked")
        Map<String, Object> entry = (Map<String, Object>) reloadedVersion.get("downloadEntry");
        assertThat(entry.get("driveNodePath")).as("drive_node_path 必须读回").isEqualTo("/lib/pkg.zip");
        assertThat(String.valueOf(entry.get("driveNodeId"))).as("drive_node_id 必须读回").isEqualTo("9001");
        System.out.println("SQL evidence: DRIVE_NODE entry path/nodeId survived full-table rewrite for " + resourceId);
    }

    /** 未配置绑定就建 DRIVE_NODE 版本 → 409/43617。 */
    @Test
    void driveNodeVersionRequiresBinding() throws Exception {
        // 先清掉绑定（用一次成功绑定再验证不存在的情况：直接删库行）
        try (java.sql.Connection c = java.sql.DriverManager.getConnection(
                POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword())) {
            c.createStatement().execute("DELETE FROM resource_drive_bindings");
        }
        store.bootstrap();

        String slug = uniqueSlug("drive-nobind");
        String resourceId = exchangeExpect(HttpMethod.POST, "/api/v1/resources/admin/items", "admin-token",
                "drive-nb-create", resourceBody(slug, null), 201).at("/data/resourceId").asText();
        exchangeExpect(HttpMethod.POST, "/api/v1/resources/admin/items/" + resourceId + "/versions", "admin-token",
                "drive-nb-version", driveVersionBody("drive-nb-v1", "/lib/pkg.zip"), 409);
        System.out.println("SQL evidence: DRIVE_NODE version rejected (409/43617) when binding absent.");
    }

    // ---------- 限速 ----------

    @Test
    void driveDownloadLimitProxy() throws Exception {
        JsonNode get = exchangeGet("/api/v1/resources/admin/drive-download-limit", "helper-token", "drive-limit-get", 200);
        assertThat(get.at("/data/kbps").asInt()).isPositive();

        JsonNode put = exchangeExpect(HttpMethod.PUT, "/api/v1/resources/admin/drive-download-limit", "admin-token",
                "drive-limit-put", Map.of("kbps", 64, "reason", "set limit"), 200);
        assertThat(put.at("/data/kbps").asInt()).isEqualTo(64);
        assertThat(lastLimitKbps).as("应当把 kbps 透传给云盘").isEqualTo(64);

        exchangeExpect(HttpMethod.PUT, "/api/v1/resources/admin/drive-download-limit", "admin-token",
                "drive-limit-bad", Map.of("kbps", -1, "reason", "bad"), 400);
        // 复位
        exchangeExpect(HttpMethod.PUT, "/api/v1/resources/admin/drive-download-limit", "admin-token",
                "drive-limit-reset", Map.of("kbps", 1229, "reason", "reset"), 200);
    }

    // ---------- 工具 ----------

    private JsonNode exchangeExpect(HttpMethod method, String path, String token, String requestId,
                                    Map<String, Object> body, int expectedStatus) throws Exception {
        HttpResponse<String> response = send(method, path, token, requestId, body);
        assertThat(response.statusCode()).as(path + " -> " + response.body()).isEqualTo(expectedStatus);
        return objectMapper.readTree(response.body());
    }

    private JsonNode exchangeGet(String path, String token, String requestId, int expectedStatus) throws Exception {
        HttpResponse<String> response = send(HttpMethod.GET, path, token, requestId, null);
        assertThat(response.statusCode()).as(path + " -> " + response.body()).isEqualTo(expectedStatus);
        return objectMapper.readTree(response.body());
    }

    private HttpResponse<String> send(HttpMethod method, String path, String token, String requestId,
                                      Map<String, Object> body) throws Exception {
        HttpHeaders headers = new HttpHeaders();
        if (token != null) headers.setBearerAuth(token);
        headers.set("X-Request-Id", requestId);
        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path));
        if (body != null) {
            headers.setContentType(MediaType.APPLICATION_JSON);
            request.method(method.name(), HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)));
        } else {
            request.method(method.name(), HttpRequest.BodyPublishers.noBody());
        }
        headers.forEach((name, values) -> values.forEach(value -> request.header(name, value)));
        return HttpClient.newHttpClient().send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private Map<String, Object> resourceBody(String slug, String unused) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("type", "CLIENT_PACK");
        body.put("visibility", "PUBLIC");
        body.put("slug", slug);
        body.put("title", "Drive Pack " + slug);
        body.put("summary", "drive evidence summary");
        body.put("description", "drive evidence description");
        body.put("coverUrl", "/assets/resources/" + slug + ".png");
        body.put("categoryId", "cat-client");
        body.put("tags", List.of("p0", "drive"));
        body.put("maintainerMemberId", "member-active");
        body.put("visibleFrom", "2026-01-01T00:00:00Z");
        body.put("reason", "drive evidence");
        return body;
    }

    private Map<String, Object> driveVersionBody(String versionName, String driveNodePath) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("versionName", versionName);
        body.put("title", "Version " + versionName);
        body.put("changelog", "drive changelog");
        body.put("minecraftVersions", List.of("1.20.1"));
        body.put("loader", "Fabric");
        body.put("fileSizeBytes", 4096);
        body.put("checksumSha256", "a".repeat(64));
        Map<String, Object> entry = new LinkedHashMap<>();
        entry.put("provider", "DRIVE_NODE");
        entry.put("displayName", "北冥云盘");
        entry.put("driveNodePath", driveNodePath);
        entry.put("status", "ACTIVE");
        body.put("downloadEntry", entry);
        body.put("reason", "drive version evidence");
        return body;
    }

    private String uniqueSlug(String prefix) {
        return prefix + "-" + UUID.randomUUID().toString().replace("-", "").substring(0, 8);
    }
}
