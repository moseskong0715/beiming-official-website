import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.List;
import java.util.Map;

public class StaticFileServer {
  private static final Path ROOT = Path.of("/usr/share/beiming-frontend").toAbsolutePath().normalize();
  private static final HttpClient CLIENT = HttpClient.newBuilder()
      .connectTimeout(Duration.ofSeconds(5))
      .version(HttpClient.Version.HTTP_1_1)
      .build();

  /** 官网后端。 */
  private static final String BACKEND = "http://backend:8135";
  /** 北冥云盘：只用于 /files/dl/{token}（2026-12-21 资源文件后端接入）。 */
  private static final String DRIVE = "http://drive-app:8140";

  /**
   * 下载响应必须原样透传的头。
   * Range 分段靠这几个头判断能不能续传、总长多少、文件名是什么；
   * 少一个浏览器就把 206 当成坏包重下整份。
   */
  private static final List<String> PASSTHROUGH_RESPONSE_HEADERS = List.of(
      "content-type", "content-length", "content-disposition", "content-range",
      "accept-ranges", "etag", "last-modified");

  public static void main(String[] args) throws IOException {
    HttpServer server = HttpServer.create(new InetSocketAddress("0.0.0.0", 5173), 0);
    server.createContext("/", StaticFileServer::handle);
    server.start();
  }

  private static void handle(HttpExchange exchange) throws IOException {
    String path = exchange.getRequestURI().getPath();
    if (path.startsWith("/api/")) {
      proxy(exchange, BACKEND, false);
      return;
    }
    // 云盘票据是 /files/dl/{token}；浏览器只认官网域名，这里反代过去。
    if (path.startsWith("/files/")) {
      proxy(exchange, DRIVE, true);
      return;
    }
    serveStatic(exchange);
  }

  private static void proxy(HttpExchange exchange, String upstream, boolean streaming) throws IOException {
    byte[] requestBody = exchange.getRequestBody().readAllBytes();
    try {
      HttpRequest.Builder builder = HttpRequest.newBuilder()
          .uri(URI.create(upstream + exchange.getRequestURI()))
          // 下载不限 15 秒：大文件在限速下本来就要几分钟，超时会把响应拦腰截断。
          .timeout(streaming ? Duration.ofHours(2) : Duration.ofSeconds(15))
          .method(exchange.getRequestMethod(), requestBody.length == 0
              ? HttpRequest.BodyPublishers.noBody()
              : HttpRequest.BodyPublishers.ofByteArray(requestBody));
      String contentType = exchange.getRequestHeaders().getFirst("Content-Type");
      if (contentType != null) {
        builder.header("Content-Type", contentType);
      }
      String authorization = exchange.getRequestHeaders().getFirst("Authorization");
      if (authorization != null) {
        builder.header("Authorization", authorization);
      }
      // Range 必须原样带给云盘，否则续传/拖进度条会变成整份重下。
      String range = exchange.getRequestHeaders().getFirst("Range");
      if (range != null) {
        builder.header("Range", range);
      }
      // 2026-12-17：把连接对端地址追加进 X-Forwarded-For。以前一个头都不带，后端
      // remoteAddr 永远是反代容器 IP，全站共用同一个注册/发码限流桶（第 6 次就 44101）。
      // 追加在末尾（不覆盖客户端自带的值）：后端只取最后一个且只信任私有网段对端。
      String peer = exchange.getRemoteAddress() == null ? null
          : exchange.getRemoteAddress().getAddress().getHostAddress();
      if (peer != null && !peer.isBlank()) {
        String existing = exchange.getRequestHeaders().getFirst("X-Forwarded-For");
        builder.header("X-Forwarded-For", existing == null || existing.isBlank() ? peer : existing + ", " + peer);
      }
      HttpRequest request = builder.build();
      if (!streaming) {
        HttpResponse<byte[]> response = CLIENT.send(request, HttpResponse.BodyHandlers.ofByteArray());
        response.headers().firstValue("content-type").ifPresent(value -> exchange.getResponseHeaders().set("Content-Type", value));
        send(exchange, response.statusCode(), response.body());
        return;
      }
      HttpResponse<java.io.InputStream> response = CLIENT.send(request, HttpResponse.BodyHandlers.ofInputStream());
      for (Map.Entry<String, List<String>> header : response.headers().map().entrySet()) {
        String name = header.getKey().toLowerCase();
        if (PASSTHROUGH_RESPONSE_HEADERS.contains(name) && !header.getValue().isEmpty()) {
          exchange.getResponseHeaders().set(name, header.getValue().get(0));
        }
      }
      long declared = response.headers().firstValueAsLong("Content-Length").orElse(-1L);
      exchange.sendResponseHeaders(response.statusCode(), declared >= 0 ? declared : 0);
      try (java.io.InputStream in = response.body(); OutputStream out = exchange.getResponseBody()) {
        byte[] buffer = new byte[256 * 1024];
        int read;
        while ((read = in.read(buffer)) > 0) {
          out.write(buffer, 0, read);
          out.flush();
        }
      }
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      send(exchange, 502, "backend proxy interrupted".getBytes());
    } catch (Exception e) {
      send(exchange, 502, "backend proxy failed".getBytes());
    }
  }

  private static void serveStatic(HttpExchange exchange) throws IOException {
    String requestPath = exchange.getRequestURI().getPath();
    Path file = ROOT.resolve(requestPath.substring(1)).normalize();
    if (!file.startsWith(ROOT) || !Files.exists(file) || Files.isDirectory(file)) {
      file = ROOT.resolve("index.html");
    }
    exchange.getResponseHeaders().set("Content-Type", contentType(file));
    send(exchange, 200, Files.readAllBytes(file));
  }

  private static String contentType(Path file) {
    String name = file.getFileName().toString();
    if (name.endsWith(".html")) return "text/html; charset=utf-8";
    if (name.endsWith(".js")) return "application/javascript; charset=utf-8";
    if (name.endsWith(".css")) return "text/css; charset=utf-8";
    if (name.endsWith(".png")) return "image/png";
    if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
    if (name.endsWith(".webp")) return "image/webp";
    if (name.endsWith(".woff")) return "font/woff";
    return "application/octet-stream";
  }

  private static void send(HttpExchange exchange, int status, byte[] body) throws IOException {
    exchange.sendResponseHeaders(status, body.length);
    try (OutputStream output = exchange.getResponseBody()) {
      output.write(body);
    }
  }
}
