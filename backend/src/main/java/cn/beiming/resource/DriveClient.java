package cn.beiming.resource;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * 北冥云盘（{@code beiming-drive}）内部接口客户端（2026-12-21 定）。
 *
 * <p>用法见云盘 {@code docs/internal-api.md}：内部接口只认 HMAC 共享密钥，
 * 官网后端签发 {@code METHOD\nPATH\nrequestId\ntimestamp} 的签名，云盘按绑定账号的 ACL 判定。
 *
 * <p>错误映射（与 {@code docs/api-reference.md} resource 的 drive 章节一致）：
 * <ul>
 *   <li>连不上 / 5xx → {@code 502/46640}</li>
 *   <li>超时 → {@code 504/46641}</li>
 *   <li>401（签名被拒）→ {@code 502/46642}</li>
 *   <li>200 但结构缺字段 → {@code 502/46643}</li>
 *   <li>写入入口/绑定校验失败（404/403/400）→ {@code 422/43618}</li>
 *   <li>换票据时节点不可用（404/403/409）→ {@code 409/43616}</li>
 * </ul>
 */
@Component
class DriveClient {

    private final ObjectMapper objectMapper;
    private final HttpClient http;
    private final String baseUrl;
    private final byte[] secret;
    private final Duration timeout;

    DriveClient(ObjectMapper objectMapper,
                @Value("${resource.drive.base-url:http://drive-app:8140}") String baseUrl,
                @Value("${resource.drive.internal-secret:}") String secret,
                @Value("${resource.drive.timeout-ms:5000}") long timeoutMs) {
        this.objectMapper = objectMapper;
        this.baseUrl = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        this.secret = secret == null ? new byte[0] : secret.getBytes(StandardCharsets.UTF_8);
        this.timeout = Duration.ofMillis(Math.max(500, timeoutMs));
        this.http = HttpClient.newBuilder()
                .connectTimeout(this.timeout)
                .version(HttpClient.Version.HTTP_1_1)
                .build();
    }

    /** 解析库根或节点路径，返回云盘 {@code data} 节点（含 nodeId/kind/canDownload 等）。 */
    Map<String, Object> verify(String ownerEmail, String path, boolean requireDirectory) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("ownerEmail", ownerEmail);
        body.put("path", path);
        body.put("requireDirectory", requireDirectory);
        JsonNode data = call("POST", "/api/internal/resource-library/verify", body, Failure.BINDING);
        return toMap(data);
    }

    /** 为节点签发下载票据，返回云盘 {@code data}（token/downloadPath/expiresAt/...）。 */
    Map<String, Object> ticket(String ownerEmail, long nodeId) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("ownerEmail", ownerEmail);
        JsonNode data = call("POST", "/api/internal/resource-library/nodes/" + nodeId + "/ticket", body, Failure.TICKET);
        return toMap(data);
    }

    /** 读全站默认下载限速（KB/s）。 */
    Map<String, Object> getDownloadLimit() {
        JsonNode data = callAuthedAdmin("GET", "/api/v1/admin/settings/download-limit", null);
        return toMap(data);
    }

    /** 改全站默认下载限速（KB/s，0=不限）。 */
    Map<String, Object> putDownloadLimit(int kbps) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("kbps", kbps);
        JsonNode data = callAuthedAdmin("PUT", "/api/v1/admin/settings/download-limit", body);
        return toMap(data);
    }

    private enum Failure { BINDING, TICKET }

    /**
     * 调内部（HMAC）接口。返回 envelope 的 {@code data} 节点。
     * 注意 {@code path} 参与签名，必须与真实请求 URI 完全一致（不含 query）。
     */
    private JsonNode call(String method, String path, Map<String, Object> body, Failure failure) {
        if (secret.length == 0) {
            throw new ApiException(502, 46642, "drive internal secret not configured");
        }
        String requestId = "req-" + UUID.randomUUID().toString().replace("-", "");
        String timestamp = Long.toString(Instant.now().getEpochSecond());
        String signature = sign(method, path, requestId, timestamp);
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create(baseUrl + path))
                .timeout(timeout)
                .header("X-Beiming-Internal-Request-Id", requestId)
                .header("X-Beiming-Internal-Timestamp", timestamp)
                .header("X-Beiming-Internal-Signature", signature)
                .header("Content-Type", "application/json");
        if (body != null) {
            builder.method(method, HttpRequest.BodyPublishers.ofString(writeJson(body), StandardCharsets.UTF_8));
        } else {
            builder.method(method, HttpRequest.BodyPublishers.noBody());
        }
        return execute(builder.build(), failure);
    }

    /**
     * 调云盘「管理员」接口（GET/PUT download-limit）。
     *
     * <p>这组接口在云盘侧是要 {@code Authorization: Bearer} 的，官网没有云盘的登录态，
     * 所以这里同样套内部 HMAC 头 —— 云盘的 WebConfig 已把 {@code /api/internal/**} 放行，
     * 但 {@code /api/v1/admin/**} 仍需云盘管理员登录。
     * 因此官网侧改用云盘内部旁路：直接以 HMAC 调内部限速端点（见下 {@link #limitAdminBypass}）。
     */
    private JsonNode callAuthedAdmin(String method, String path, Map<String, Object> body) {
        // 云盘为官网专门开了一条内部旁路 /api/internal/resource-library/download-limit，
        // 避免官网需要持有云盘管理员账号。见 docs/internal-api.md。
        String internalPath = "/api/internal/resource-library/download-limit";
        return call(method, internalPath, body, Failure.BINDING);
    }

    private JsonNode execute(HttpRequest request, Failure failure) {
        HttpResponse<String> response;
        try {
            response = http.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        } catch (HttpTimeoutException e) {
            throw new ApiException(504, 46641, "drive timeout");
        } catch (java.io.IOException e) {
            throw new ApiException(502, 46640, "drive unavailable");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ApiException(502, 46640, "drive interrupted");
        }
        int status = response.statusCode();
        JsonNode root = parse(response.body());
        if (status == 200) {
            JsonNode data = root == null ? null : root.get("data");
            if (data == null || data.isNull()) {
                throw new ApiException(502, 46643, "drive response missing data");
            }
            return data;
        }
        // 非 200：按失败场景映射
        int driveCode = root == null || root.get("code") == null ? -1 : root.get("code").asInt(-1);
        if (status == 401) {
            throw new ApiException(502, 46642, "drive signature rejected");
        }
        if (status >= 500) {
            throw new ApiException(502, 46640, "drive unavailable");
        }
        if (status == 504) {
            throw new ApiException(504, 46641, "drive timeout");
        }
        if (failure == Failure.TICKET) {
            // 换票据时：节点不存在 / 不可用 / 无下载权 一律按「节点不可用」处理
            throw new ApiException(409, 43616, "drive node unavailable (" + status + "/" + driveCode + ")");
        }
        // 写入入口/绑定校验失败：路径不存在、无权限、是目录
        throw new ApiException(422, 43618, "drive path rejected (" + status + "/" + driveCode + ")");
    }

    private JsonNode parse(String body) {
        if (body == null || body.isBlank()) return null;
        try {
            return objectMapper.readTree(body);
        } catch (Exception e) {
            return null;
        }
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> toMap(JsonNode data) {
        return objectMapper.convertValue(data, Map.class);
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception e) {
            throw new IllegalStateException("failed to serialize drive request", e);
        }
    }

    private String sign(String method, String path, String requestId, String timestamp) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            String payload = method + "\n" + path + "\n" + requestId + "\n" + timestamp;
            return HexFormat.of().formatHex(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("HMAC sign failed", e);
        }
    }
}
