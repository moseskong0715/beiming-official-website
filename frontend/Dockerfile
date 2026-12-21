# 官网前端静态服务器镜像。
#
# 关键点：StaticFileServer 在容器里**现场编译**，不再用仓库里那个预编译的 .class。
# 以前 COPY container/StaticFileServer.class 取的是提交进仓库的字节码，改了 java 源码
# 没同步重编译就静默跑旧逻辑（2026-12-21 踩到：加了 /files/ 反代，容器里仍是老版本，
# 请求掉进 serveStatic 回 index.html，表现为「下载拿到 200 的 HTML」）。
# 换成 JDK 镜像 + 构建期 javac，源码就是唯一真源。
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY StaticFileServer.java ./
RUN javac -d /out StaticFileServer.java

FROM eclipse-temurin:21-jre-alpine
WORKDIR /usr/share/beiming-frontend
COPY dist ./
COPY --from=build /out/StaticFileServer.class ./StaticFileServer.class
EXPOSE 5173
HEALTHCHECK --interval=20s --timeout=5s --start-period=10s --retries=5 CMD ["wget", "-q", "-O", "-", "http://127.0.0.1:5173/"]
CMD ["java", "-cp", "/usr/share/beiming-frontend", "StaticFileServer"]
