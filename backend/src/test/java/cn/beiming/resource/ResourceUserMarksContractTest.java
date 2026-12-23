package cn.beiming.resource;

import cn.beiming.core.BusinessCoreServiceApplication;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 资源库「我的下载记录 / 我的收藏」契约测试。
 *
 * <p>契约见 docs/api-reference.md「resource 模块接口」→「我的下载记录与收藏（2026-12-23 定）」。
 * 四条端点：GET /me/downloads、GET /me/favorites、POST/DELETE /{resourceId}/favorite。
 */
@SpringBootTest(classes = BusinessCoreServiceApplication.class, properties = {"server.port=8130", "beiming.business-core.test-control-headers.enabled=true"})
@AutoConfigureMockMvc
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_EACH_TEST_METHOD)
class ResourceUserMarksContractTest {
    @Autowired
    MockMvc mvc;

    @Autowired
    ObjectMapper objectMapper;

    private JsonNode perform(MockHttpServletRequestBuilder builder, int expectedStatus) throws Exception {
        MvcResult result = mvc.perform(builder.accept(MediaType.APPLICATION_JSON))
                .andExpect(status().is(expectedStatus))
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString());
    }

    private JsonNode perform(MockHttpServletRequestBuilder builder, int expectedStatus, int code) throws Exception {
        JsonNode json = perform(builder, expectedStatus);
        assertThat(json.at("/code").asInt()).isEqualTo(code);
        assertThat(json.at("/requestId").asText()).isNotBlank();
        return json;
    }

    private JsonNode performBody(MockHttpServletRequestBuilder builder, Object body, int expectedStatus) throws Exception {
        return perform(builder.contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body)), expectedStatus);
    }

    private JsonNode performBody(MockHttpServletRequestBuilder builder, Object body, int expectedStatus, int code) throws Exception {
        JsonNode json = performBody(builder, body, expectedStatus);
        assertThat(json.at("/code").asInt()).isEqualTo(code);
        assertThat(json.at("/requestId").asText()).isNotBlank();
        return json;
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }

    @Test
    @DisplayName("资源详情回传 favoritedByMe：游客不带该字段，登录后随收藏状态变化")
    void publicDetailReturnsFavoritedByMeForLoggedInViewerOnly() throws Exception {
        // 游客：不带 Authorization → 不回该字段（不写死 false，前端才知道「未登录」）。
        JsonNode guest = perform(get("/api/v1/resources/res-public-client"), 200);
        assertThat(guest.at("/data").has("favoritedByMe")).isFalse();

        // 登录但没收藏 → false。
        JsonNode before = perform(get("/api/v1/resources/res-public-client")
                .header("Authorization", bearer("user-token")), 200);
        assertThat(before.at("/data/favoritedByMe").asBoolean()).isFalse();

        // 收藏后 → true；刷新（重新请求）仍然是 true —— 这就是「按钮不会骗人」的判据。
        performBody(post("/api/v1/resources/res-public-client/favorite")
                .header("Authorization", bearer("user-token")), java.util.Map.of(), 200);
        JsonNode after = perform(get("/api/v1/resources/res-public-client")
                .header("Authorization", bearer("user-token")), 200);
        assertThat(after.at("/data/favoritedByMe").asBoolean()).isTrue();

        // 别人的收藏不影响我。
        JsonNode other = perform(get("/api/v1/resources/res-public-client")
                .header("Authorization", bearer("member-token")), 200);
        assertThat(other.at("/data/favoritedByMe").asBoolean()).isFalse();

        // by-slug 同口径。
        JsonNode bySlug = perform(get("/api/v1/resources/by-slug/public-client")
                .header("Authorization", bearer("user-token")), 200);
        assertThat(bySlug.at("/data/favoritedByMe").asBoolean()).isTrue();

        // 取消收藏 → false。
        perform(delete("/api/v1/resources/res-public-client/favorite")
                .header("Authorization", bearer("user-token")), 200);
        JsonNode unfav = perform(get("/api/v1/resources/res-public-client")
                .header("Authorization", bearer("user-token")), 200);
        assertThat(unfav.at("/data/favoritedByMe").asBoolean()).isFalse();

        // token 失效时按游客处理：不回该字段，而不是 401（本来能看的详情不能因 token 过期就看不了）。
        JsonNode expired = perform(get("/api/v1/resources/res-public-client")
                .header("Authorization", bearer("disabled-token")), 200);
        assertThat(expired.at("/data").has("favoritedByMe")).isFalse();
    }

    @Test
    @DisplayName("GET /me/downloads：只列当前登录用户自己的下载记录，字段齐全，不含内部字段")
    void myDownloadsListsOnlyOwnRecords() throws Exception {
        perform(get("/api/v1/resources/me/downloads"), 401, 41000);

        // 只有需要登录的资源才会解析出 actorUserId —— 公开资源即使带 token 也按匿名记
        // （download() 对 PUBLIC 不解析用户），匿名下载同样不进任何人的列表。
        JsonNode userTicket = performBody(post("/api/v1/resources/res-auth-doc/versions/ver-auth-doc-1/download")
                .header("Authorization", bearer("user-token")), java.util.Map.of(), 200);
        String ticketId = userTicket.at("/data/ticketId").asText();
        performBody(post("/api/v1/resources/res-public-client/versions/ver-client-1/download"), java.util.Map.of(), 200);

        JsonNode mine = perform(get("/api/v1/resources/me/downloads").header("Authorization", bearer("user-token")), 200);
        assertThat(mine.at("/data/total").asInt()).isEqualTo(1);
        JsonNode row = mine.at("/data/items/0");
        assertThat(row.at("/ticketId").asText()).isEqualTo(ticketId);
        assertThat(row.at("/resourceId").asText()).isEqualTo("res-auth-doc");
        assertThat(row.at("/resourceTitle").asText()).isEqualTo("Auth Doc");
        assertThat(row.at("/resourceSlug").asText()).isEqualTo("auth-doc");
        assertThat(row.at("/versionId").asText()).isEqualTo("ver-auth-doc-1");
        assertThat(row.at("/versionName").asText()).isEqualTo("auth-doc-v1");
        assertThat(row.at("/provider").asText()).isEqualTo("EXTERNAL_URL");
        assertThat(row.at("/result").asText()).isEqualTo("SUCCESS");
        assertThat(row.at("/createdAt").asText()).isNotBlank();
        assertThat(row.has("downloadEntryId")).isTrue();
        assertThat(mine.at("/data").toString()).doesNotContain("actorUserId", "anonymous", "requestId");

        // 另一个登录用户看不到别人的记录。
        JsonNode other = perform(get("/api/v1/resources/me/downloads").header("Authorization", bearer("member-token")), 200);
        assertThat(other.at("/data/total").asInt()).isZero();

        perform(get("/api/v1/resources/me/downloads").header("Authorization", bearer("user-token")).param("pageSize", "101"), 400, 40002);
        perform(get("/api/v1/resources/me/downloads").header("Authorization", bearer("user-token")).param("page", "0"), 400, 40002);
    }

    @Test
    @DisplayName("/me/favorites 与 POST/DELETE favorite：登录校验、公开性校验、幂等、下线隐藏与审计")
    void favoritesLifecycle() throws Exception {
        perform(post("/api/v1/resources/res-public-client/favorite"), 401, 41000);
        perform(get("/api/v1/resources/me/favorites"), 401, 41000);
        perform(delete("/api/v1/resources/res-public-client/favorite"), 401, 41000);

        JsonNode favorited = performBody(post("/api/v1/resources/res-public-client/favorite")
                .header("Authorization", bearer("user-token")), java.util.Map.of(), 200);
        assertThat(favorited.at("/data/resourceId").asText()).isEqualTo("res-public-client");
        assertThat(favorited.at("/data/favorited").asBoolean()).isTrue();
        String favoritedAt = favorited.at("/data/favoritedAt").asText();
        assertThat(favoritedAt).isNotBlank();

        // 重复收藏幂等：favoritedAt 保持首次收藏时间，不刷新。
        JsonNode again = performBody(post("/api/v1/resources/res-public-client/favorite")
                .header("Authorization", bearer("user-token")), java.util.Map.of(), 200);
        assertThat(again.at("/data/favorited").asBoolean()).isTrue();
        assertThat(again.at("/data/favoritedAt").asText()).isEqualTo(favoritedAt);

        JsonNode list = perform(get("/api/v1/resources/me/favorites").header("Authorization", bearer("user-token")), 200);
        assertThat(list.at("/data/total").asInt()).isEqualTo(1);
        JsonNode item = list.at("/data/items/0");
        assertThat(item.at("/resourceId").asText()).isEqualTo("res-public-client");
        assertThat(item.at("/favoritedAt").asText()).isEqualTo(favoritedAt);
        assertThat(item.has("downloads")).isTrue();
        assertThat(item.has("latestVersion")).isTrue();
        assertThat(list.at("/data").toString()).doesNotContain("actorUserId", "requestId");

        // 别的用户看不到这条收藏。
        JsonNode other = perform(get("/api/v1/resources/me/favorites").header("Authorization", bearer("member-token")), 200);
        assertThat(other.at("/data/total").asInt()).isZero();

        // 不可公开的资源不能收藏。
        performBody(post("/api/v1/resources/res-draft/favorite").header("Authorization", bearer("user-token")), java.util.Map.of(), 404, 43600);
        performBody(post("/api/v1/resources/res-admin/favorite").header("Authorization", bearer("user-token")), java.util.Map.of(), 404, 43600);
        performBody(post("/api/v1/resources/res-missing/favorite").header("Authorization", bearer("user-token")), java.util.Map.of(), 404, 43600);
        perform(get("/api/v1/resources/me/favorites").header("Authorization", bearer("user-token")).param("pageSize", "101"), 400, 40002);

        // 资源下线后不出现在收藏列表里（避免点进去 404）；重新发布后又回来（收藏没被删）。
        performBody(patch("/api/v1/resources/admin/items/res-public-client/offline")
                .header("Authorization", bearer("admin-token")), java.util.Map.of("reason", "offline"), 200);
        JsonNode afterOffline = perform(get("/api/v1/resources/me/favorites").header("Authorization", bearer("user-token")), 200);
        assertThat(afterOffline.at("/data/total").asInt()).isZero();
        performBody(patch("/api/v1/resources/admin/items/res-public-client/publish")
                .header("Authorization", bearer("admin-token")), java.util.Map.of("reason", "publish"), 200);
        JsonNode afterPublish = perform(get("/api/v1/resources/me/favorites").header("Authorization", bearer("user-token")), 200);
        assertThat(afterPublish.at("/data/total").asInt()).isEqualTo(1);

        JsonNode unfav = perform(delete("/api/v1/resources/res-public-client/favorite")
                .header("Authorization", bearer("user-token")), 200);
        assertThat(unfav.at("/data/favorited").asBoolean()).isFalse();
        // 重复取消幂等。
        perform(delete("/api/v1/resources/res-public-client/favorite")
                .header("Authorization", bearer("user-token")), 200);
        JsonNode afterUnfav = perform(get("/api/v1/resources/me/favorites").header("Authorization", bearer("user-token")), 200);
        assertThat(afterUnfav.at("/data/total").asInt()).isZero();

        // 收藏写审计。
        JsonNode audits = perform(get("/api/v1/resources/admin/items/res-public-client/audit-logs")
                .param("action", "RESOURCE_FAVORITED")
                .header("Authorization", bearer("admin-token")), 200);
        assertThat(audits.at("/data/total").asInt()).isGreaterThanOrEqualTo(1);
        assertThat(audits.at("/data/items/0/actorUserId").asText()).isEqualTo("user");
    }
}
