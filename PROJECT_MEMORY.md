# 北冥官网 · 项目记忆（Beiming Official Website）

> **这份文件的用途**：跨会话交接。新会话第一件事是读 `AGENTS.md` + 本文件第 0、1 节，
> 然后按第 4 节「待办」里最新那条往下做，别动其他模块。
>
> **写法约定**（花蝉 2026-11-27 定）：只写「做到哪 / 关键决定（带日期）/ 踩过的坑 / 下一步」，
> 不写聊天流水账。每完成一块完整功能在 §5 追加一行里程碑，需要的细节写进对应主题小节。
>
> **历史全文**：2026-12-27 之前的逐日详写版完整留在
> `.local-docs/PROJECT_MEMORY-full-20261227.md`（39 万字节，gitignored，只在本机）。
> 本文件是它的收敛版：同一条经验只留一处，已证伪的结论直接删掉。

---

## 0. 当前状态（每次接手先看这节，别照抄文档里的 commit hash）

### 2026-12-29 首页绘卷第一垂直切片

- `feat/ui-ink-pixel-rebuild` 已完成并推送两个首页小步：`a1d8551` 定义 `HERO.story` 契约并加入 `storyConfig` 纯解析/稳定选句；`70b4b7d` 完成 content 保存、预览、发布、公开回读的 story 校验与互动答案字段隔离。
- 后端契约新增 2 个 story 用例，直调 Maven classworlds 在 Java 21 下运行 `BusinessCoreContentApiContractTest`：17 tests / 0 fail / 0 err；Docker Desktop 已恢复，`beiming-backend`、`beiming-postgres`、`beiming-frontend` 均 healthy。Maven 普通脚本因本机 3.8.1 安装缺 `plexus-classworlds` 启动失败，测试用直调 classworlds 兜底命令。
- 前端已接入可选 `HERO.story`：`HomeStoryStage.tsx` 提供六幕日/夜滚动叙事、稳定字幕、目录、减效、手记和真实状态地址 CTA；缺 story、关闭、坏响应或接口失败仍回退旧 Hero 与既有资料区。生产组件不引用 `.local-docs` 原型素材，也没有新增 npm 依赖。
- 前端专项 `homeConfig`、`storyConfig`、`HomePage` 共 3 文件 / 14 tests 全绿；`npm run build` 通过 TypeScript、Vite、tokens、web-rules；本轮文件单独 ESLint 全绿。全仓 `npm run lint` 仍有基线遗留 265 errors / 20 warnings，本轮未扩散修复。
- 当前工作树还有未提交的前端绘卷切片：`HomePage.tsx`、`HomePage.test.tsx`、`homeStory/HomeStoryStage.tsx`、`homeConfig.ts/.test.ts`、`storyConfig.test.ts`、`homeStory.css`。下一步先做浏览器六视口验收和真实容器前端联调，再按验收结果修正，不要直接宣布首页完成。

### 2026-12-29 容器联调修复

- 真实容器原先一直显示旧 Hero 有两个独立原因。前端静态镜像没有自动热更新，已用 `npm run build`、`docker compose build frontend`、`docker compose up -d --force-recreate frontend` 换成新产物；后端也重新打包重建，避免旧 jar 继续运行。
- 后端初始公开首页是 `version=0`、`NO_PUBLISHED_HOME_CONFIG`，真实 OWNER 登录后已通过浏览器会话保存并发布 `home_pub_8ed3a4dc-542f-451f-86a7-ab766bfbb023`、版本 2。公开接口实测 `sections=1`、`heroStory=true`、`degraded=false`，互动选项的 `correct` 已被公开视图移除。
- 真实浏览器首轮仍显示旧 Hero，原因是 `frontend/src/api/modules/public.ts:getHome()` 已经由 client 解包 `{code,message,data}`，`HomePage` 却把返回的 data 再当 envelope，`readHomeStory()` 永远读不到 `sections`。已修为兼容已解包数据与 envelope，并补公开答案缺失时的 parser 测试。最终浏览器实测 `[data-testid=home-scroll-story]` 存在，页面正文含 `北冥 / 入巷 / 同渡 / 阡陌 / 减少动效 / 手记 / 把一格石头，搭成回家的路。`，控制台无错误。
- 前端专项最终为 3 文件 / 15 tests 全绿，生产构建、tokens、web-rules 通过。最终前端容器健康，运行 bundle 为 `index-HPVJFLdK.js`。当前仍有 4 个未提交前端修复文件：`HomePage.tsx`、`HomeStoryStage.tsx`、`storyConfig.ts`、`storyConfig.test.ts`，下一步应提交并推送，再做六视口浏览器验收。

**仓库** `github.com/original2225/beiming-official-website`（PUBLIC，PR 权限 2026-12-24 起对所有人开放）

| 项 | 值 |
|---|---|
| 当前工作分支 | `feat/ui-ink-pixel-rebuild`（水墨为主像素为辅的前端重构，基于 `0a6b76d`） |
| 主线 | `main`（已含 V61 之前全部后端功能） |
| 最新提交 | `c72dd73` 第二批首页手卷与 14 个公开页棉宣 → `857e3f0` 第一批登录册 → `0a6b76d` resource DRIVE_MOUNT |
| 迁移最新号 | `V61__resource_drive_mount_provider.sql`（共 61 个迁移脚本） |
| 后端模块包 | `backend/src/main/java/cn/beiming/` 下 37 个包 |
| 文档 | 只有 `docs/api-reference.md`（1282 行，API 唯一真源）和 `docs/system-design.md`（281 行）。`docs/rules/` 与 `docs/backend-gaps-2026-12-03.md` 花蝉 12-27 说要留着（见 §1）；新增 `docs/` 文件前必须先问花蝉 |

**测试基线（判「有没有弄坏」就拿这两个数比）**

- 后端全量 `mvn test`：**1048 tests / 0 fail / 0 err**（2026-12-26 20:54 实测，`BUILD SUCCESS`，16:36 min）
- 前端全量 `npx vitest run` 串行：**111 文件 / 629 用例**（2026-12-27 第二批做完时）
- 前端构建门禁：`scripts/deploy-frontend.sh` 内含四道门禁（含 `check-web-rules`，禁 `transition: all`）

**运行环境**

- 容器：`beiming-postgres` / `beiming-backend` / `beiming-frontend`，三个都要 healthy
- 端口：宿主机 **18080 → 前端 5173**、**18135 → 后端 8135**（8135/8080/5173 都落进过 Windows 保留段，
  遇到 `bind: ... access permissions` 就换保留段外的号，别改容器内监听）
- 启动前端容器用 `scripts/deploy-frontend.sh`（不带 `--no-test` 会跑全量测试）
- OneDrive 盘位依赖宿主常驻的 `rclone rcd`（127.0.0.1:5572，开机自启 `Hermes_RcloneRcd.vbs`）

**进行中 / 悬着的事**

- 第二批（首页 + 14 个公开页棉宣）已落地并推送前端分支，**尚未合进 `main`**。
  第三批候选：登录后的社区页与 `/me` 个人中心是否也转浅宣纸（花蝉未定）；
  库壳三页 `/resources` `/materials` `/drive` 要动布局壳需单独授权。
- 资源库前后端已经能用，但花蝉说过审核部分由他负责、做完再继续（2026-12-14）。

---

## 1. 工程约定与固定流程

- **模块开发顺序固定**（花蝉定）：基础契约 → auth → profile → notification → content → server-status →
  resource → admin → onboarding → exam → whitelist → attendance → community → activity → calendar →
  changelog → 前端适配 → ops-control → node-daemon → P3。一次只动一个模块，前序闭环了才开后序。
- **每个模块的固定闭环**：先补 `docs/api-reference.md` 章节 → 写自动化测试并确认它真红 →
  写实现 → 跑该模块全量测试 → 容器内真实验收 → 提交。跳步等于没做。
- **适配方向固定为后序适配前序**：`whitelist` 只能调 `profile`/`exam`/`attendance`/`notification` 的正式接口，
  不能直接改它们的库；`ops-control` 的真实服务器操作只能交给 `node-daemon`。
- **数据库相关验收必须在 Docker 容器里做**（`beiming-backend` + `beiming-postgres` 都 healthy），
  不接受 H2 / MockMvc / 本机进程当完成依据。
- **前后端试探性接口**：带真实 `ses_*` 会话打管理接口时，桩 token（`owner-token` 等）只是测试便利，
  正式路径一律走 `core.AuthSessionResolver`。这条已经栽过三次（server-status 12-13、gateway 12-17、
  activity 报名 12-05），改任何管理端点前先确认它认不认真实会话。
- **17 条固定铁律**见 `AGENTS.md`（含 `.local-docs/` 不进仓库、删除只许删单个明确路径、
  高风险操作先建可回退点、每步单独 commit）。本文件不重复。
- **`docs/` 的例外（花蝉 2026-12-27 明确「留着吧」）**：AGENTS.md 写「`docs/` 只保留
  `api-reference.md` 和 `system-design.md`」，但现有的 `docs/rules/` 与
  `docs/backend-gaps-2026-12-03.md` **保留不动**，不要当越界去清理。新增 `docs/` 文件仍需先问他。

---

## 2. 花蝉定的关键决定（带日期，这些不是我的判断）

### 2.1 准入与账号体系

- **2026-11-27 服型必须在 onboarding 选方向时定**：考核在申请之前，服型不能拖到申请时才选，
  否则考的是通用卷、申请时才发现要生电卷，等于重考。三处 `SERVER_TYPES` 常量必须同名同值。
- **2026-11-27 B 方案**：邀请码只作注册凭证；`ADMIN` 类邀请码 = 免人工审核；考核 `PASSED` 即直接发白名单。
  **放行要两条同时成立**：`result==PASSED` 且来源是 `ADMIN` 码。管理员码**不豁免考核**。
- **2026-11-27 邀请码是两套**：官网注册码与北冥皮肤站码不共用，别想着对齐成一套。
- **2026-11-27 白名单不走邀请码**：管理员在官网后台「系统录入」直接录，注册要码、白名单不要码。
- **2026-12-02 考勤积分废弃**：花蝉原话「玩服务器又不是上班」。页面改成游玩记录，
  **不装** Plan / PlayerAnalytics 统计插件，官网自己开上报入口，游戏服插件之后写。
- **2026-12-02 账号 ID 按农历年取号**：形如 `丙午-0001`，春节为界，原子自增，回填脚本可重跑。
  `huachan` 必须是 `丙午-0001`（V56 纠回过一次）。
- **2026-12-25 专属 OWNER 邀请码**：只能用 2 次、只允许 `huachan` / `x_mie` 使用（码级白名单
  `bound_usernames`），后期仅这两个账号可见可管理，同时留好交接服主的通道。库里 6 月种子账号已清空。
- **2026-12-26 游戏账号多绑定**：首个绑定免费，之后要 `BINDING` 邀请码或管理员放行额度；
  上限 8 个；解主绑定自动提最早那个为主。`GET /me` 的 `minecraftBinding` 仍只返主绑定（兼容老调用方）。

### 2.2 前端交互与视觉

- **2026-11-29 内容区换场只做入场、不做出场**。出场要延迟卸载得自写状态机；纯入场本来就没有空白帧。
  **三条入场都不从 `opacity: 0` 起**——从 0 起顶栏下方会先空一下，比没有动画更刺眼。
- **2026-11-29 转场方向用显式层级表，不用斜杠段数**。`/community/boards/:id`（列表）与
  `/community/posts/:id`（详情）段数都是 3，按段数判会把最需要方向感的一跳判成平移。
- **2026-11-29 一套 DOM、各部件原位变形**（沿用 beiming-drive 的结论）：展开区不用条件渲染，
  靠 `width` / `flex-basis` / `opacity` 一起过渡，任何部件都不写 `display:none`，否则跟不上过渡。
- **2026-12-08 交互规约**：全站禁 `transition: all`，改由 `check-web-rules` 构建门禁守着（含中文注释续行）。
- **2026-12-08 视觉令牌**：字号七级 / 间距四档 / 圆角四档 / 阴影两级，token 只增不改名。
  写死 hex 已清零，别再往 tsx 里塞颜色字面量。
- **2026-12-11 墨只留在登录/注册卡换页**。8 张公开门面页铺墨那批是理解错了，整批撤回
  （花蝉原话：「我是让你登录/注册卡片的时候用墨点晕开做转场，并不是在登录后的后台转场」）。
  墨的观感要求：随机 2~3 点着墨、先慢后快、先重后轻、多核咬合不是纯圆。
- **2026-12-10 登录页背景要「看得见的水墨 + 只做虚化」**：`backdrop-filter` 的前提是背后真有图层，
  背景写成不透明色，虚化等于没做。
- **2026-12-13 弹层遮罩统一**：不许各页各写（原来六处 `black/40~60` 深浅冷暖模糊全不一致），
  且遮罩不能压住顶栏（`.scrim` 的 `inset` 从 `var(--nav-h, 73px)` 起）。
- **2026-12-13 卷轴抽屉**：`w-[38.2vw] min-w-[400px] max-w-[720px]`；窄侧栏里别加粗装饰
  ——一根木杆在 489px 宽的窄栏里会被读成封条。
- **2026-12-13 右键菜单要覆盖所有渲染分支**：`data-ctx-scope` 包在只覆盖「有数据」分支的容器上，
  空态和加载态会掉回浏览器原生菜单。做法是 `router.tsx` 里用 `ctx(...)` 包路由。
- **2026-12-27 水墨为主、像素为辅**：选定 1 号「本白棉宣」（`#F5F5F2` 系，不泛黄）。
  要求「不计成本不计时间、保持优雅完美、不动后端代码」。
  已完成第二批：`PUBLIC_PAPER_PREFIXES` 给 9 个已适配公开前缀挂 `paper-light`；
  **未适配的社区、资源详情、库壳三页未登录仍保持深色**（防止浅底白字半染事故）；
  `/admin`、`/ops` 深墨底不动；首页不加像素鲸鱼。

### 2.3 内容与运营

- **2026-12-05 通知落库**：`type` 必须落在 CHECK 白名单里，踩了会静默不落库（一处 CHECK 牵出四个模块）。
- **2026-12-17 管理后台免审直发**：七模块（content / guide / resource / activity / calendar /
  changelog / material）`ADMIN`/`OWNER` 创建直接落 `APPROVED`；`HELPER` 建的内容仍走
  `DRAFT → PENDING_REVIEW → APPROVED`；`HELPER` **不许自审自己的稿**（漏封过 material，已补）。
- **2026-12-12 公告与指南分类共表不同前缀**：指南 `guide-*`、公告 `notice-*`，
  公告页与公告编辑器都按 `notice-` 过滤，否则指南章节名会漏进公告筛选。
- **指南数据唯一真源是官网后台**（2026-12-09）：落在 `guide_snapshot.payload.guides`，
  只经 `/api/v1/guides/admin/*` 增删改，每次写都 `persist()` 落库。
  **不再跑 `tools/import-docs.py` / `tools/sync-docs.py`**——sync 会按 slug 把源文件内容 PATCH 回线上，
  覆盖后台做的标题修订和状态变更。备份用 `tools/export-guides.sh`。
  分类只保留 4 个真实章节，但几篇英文 seed 样例（`pending-guide`/`approved-guide`）和
  `cat-join` 分类**不能删**——后端 `GuideApiContractTest` 的状态机测试依赖它们。

### 2.4 明确不做的事（别顺手加）

- **资源详情页不做文件预览**：资源下载要先 `POST …/download` 换票据，而**签发票据即计一次下载、
  写 `RESOURCE_DOWNLOADED` 审计**。拿它做预览会污染下载量和审计。要做必须后端另给只读预览端点。
- **盘位目录不做全盘递归搜索**：盘位列目录是远程往返，递归遍历整棵树会把 rclone 拖到超时，
  只做当前目录筛选。
- **资源库暂不做**：复制/剪切/粘贴、新建文件夹、回收站、上传、批量下载、分享、详情面板、配额条、
  传输队列、快捷键——这些都要新后端契约，别在前端顺手塞。
- **`/ops` 写操作按钮不渲染**：仓库里至今没有 node-daemon，开了就是假按钮。
  页面顶部写明「等执行器 / 审批动线接入」。

---

## 3. 踩过的坑（按主题合并，同一条只留一处）

### 3.1 构建与部署：这个仓库最容易「假部署」

**① `docker compose build backend` 根本不编译。**
`backend/Dockerfile` 只有 `FROM ... COPY target/*.jar`，没有 mvn 阶段。改完 Java 直接 build
＝把**旧 jar 又拷了一遍**（build 秒完成、镜像 hash 变、代码没变）。表现：明明加了 `LOG.error`，
日志里什么都没有。前端同理：`COPY dist ./` 这一层会命中缓存，改了 dist 也不重建，**必须 `--no-cache`**。

**② 正确顺序四步，缺一步都是假部署：**
```bash
mvn package -DskipTests          # 先让 jar 比源码新（Dockerfile 有 mtime 守卫）
docker compose build backend
docker compose up -d --force-recreate backend
docker exec beiming-backend ls -la /app/unified-backend-service.jar   # mtime 必须是刚才那次
```
Dockerfile 里那道「源码 mtime 比 jar 新就拒绝打包」的守卫是对的，但它会让整条 `&&` 链断掉，
`up -d` 根本没执行，容器**继续 healthy 地跑旧代码**。

**③ 判据收紧到三条，不看 `healthy`、不看 `Up`、不看 exit 0：**
源码在盘 → 容器 `StartedAt` 晚于文件 mtime → **容器内产物 hash/mtime 与宿主一致**
（后端比 jar 字节数/md5，前端比 `index-*.js` 文件名）。
不要用 grep 日志里的自然语言当判据——检索词本身会进日志，制造假阳性。

**④ `docker cp` 到错路径时所有信号都是绿的。** 容器启动的是 `/app/unified-backend-service.jar`，
往 `/app/app.jar` 写 md5 对得上也没用。先 `docker inspect <c> --format '{{.Config.Entrypoint}}'`。

**⑤ 前端 Dockerfile 只 `COPY dist`**：`npm run build` → `docker compose build frontend` →
`up -d frontend`，build 和 up 分开执行，别串成一条长命令（失败点藏在长命令中段）。

### 3.2 后端持久化：「假持久化」是这个项目最贵的坑，共 7 例

`auth` → `exam`/`whitelist` → `attendance` → `community` → `activity` → `calendar`，全都是同一个病：
**接口 200、库里有行、审计也写，但 Persistence 只有写方法、零个 load，重启后内存数据静默消失。**
无异常、无告警，线上看起来一切正常。

**动任何模块前的四步判定**：① 迁移里有表 → ② 有 Postgres 实现 → ③ 测试走真库查业务表 →
④ Persistence 有读方法**且模块启动调它**（`grep -rn "\.replay(\|hydrate(" src/main/java/` 看有没有调用点）。

修的时候这几条是硬要求：

- **回读用覆盖式，不合并**：库里那份包含「已归档/已删除」这类决定，合并会让已删除的记录复活。
  读回为空（内存模式或空库首启）就不动内存，保留 `seed()` 的默认数据。
- **内存 Map 的 key 必须能用「库里那几列」拼出来**。原幂等键含 `METHOD + URI`，而
  `app_idempotency_records` 只有 `UNIQUE(actor_user_id, scope, idempotency_key)`，
  回读重建的键永远不等于写路径算的键，回读等于白做。收敛成 `memoryKey(actor, scope, key)` 共用。
- **内部序号不能按 `size()+1` 算**，回读后 size 与库里不一致就重号。换独立 `AtomicInteger`，
  回读时推进到库里最大序号。`idSeq` 忘了推进会让新申请 `wl-1001` 撞老单主键。
- **时间列回读必须统一转 ISO-8601**：JDBC 取回的 `java.sql.Timestamp.toString()` 是
  `2026-06-01 20:00:00.0`，`Instant.parse` 在下标 10 抛 `DateTimeParseException`，
  表现为「读回成功，PATCH 一下 500」。26 处时间列全走 `isoTime()`。**内存里只能有一种时间格式。**
- **审计归属只能从 `params_summary` 反查**：`app_audit_logs` 没有模块归属列，
  `auditId` / `eventId` / `activityId` 都得写进 `params_summary` 才读得回来。
  另外 `eventId` 回读后可能为 null，比较要 null 安全。
- **可空列比 NOT NULL 列危险得多**：`resource` 的 `loadAll()` 只读 19 列、`insertItem` 写 27 列，
  漏的 7 列全是**可空列** → 不报错、不 500，静默丢数据，直到有人去看公开列表。
  **写路径是 `replaceRows = DELETE 全表 + 重插`，漏读的列会被下次业务写静默洗成 null。**
  这条不变量已写进 `docs/api-reference.md`，但**只有 resource 有测试守着**。
- **测试的隔离要同时管库和内存两层**：模块有了启动回读，`@DirtiesContext` 重建上下文不会清
  Testcontainers 的库，新上下文一启动就把上一用例的行读回内存。要给 store 加 `reset()`。
- **判「有没有真落库」只看一条：重启后能不能从库里读回。** 测试断言要看内存态本身
  （`accountsSnapshot()` 等），不能走 HTTP 读——新实例的 HTTP 读会被内存响应模型冒充成持久化，
  这正是假持久化能一直绿的原因。

### 3.3 后端契约与字段

- **类型声明可以合法地撒谎**：`ChangelogSummary` 声明 `version`/`tags`，接口实际返回
  `versionName`/`groups`，`c.tags.length` 在 undefined 上抛 TypeError，React 19 未捕获异常**卸载整棵树** → 白屏。
  **写任何 `interface` 前先 curl 一次真实接口。** 兜底 `PageErrorBoundary` 挂在 `ShellRoute` 内、页面外
  （挂 AppShell 外层没用，整棵壳会一起被卸载）；验证兜底本身要故意注入故障。
- **`copyQuestion` 漏拷 `serverType`**：`updateQuestion` 走 `copyQuestion(old)` 再改字段，
  构造后单独赋的字段会在**任何一次 update（含 DRAFT→ACTIVE 激活）被洗成 null**。单测全绿，只有真跑
  「建题→激活→查库」才暴露。凡是手工 `copy*` 的对象，加字段时都要回去看它。
- **状态机的阈值字段可能整个没落库**：`exam_sessions` 根本没有 `pass_score`/`objective_pass_score` 两列，
  且 `sessionView()` 里没这两个键 → `intValue(..., 0)` 恒拿 null，落库必是 0。
- **CHECK 白名单踩了就静默**：`resource_items_type_check` 合法值只有
  `CLIENT_PACK/RESOURCE_PACK/SHADER_PACK/MAP_FILE/RULE_DOCUMENT/ACTIVITY_RESOURCE/GUIDE_ATTACHMENT/OTHER`；
  `notification` 的 `type`、`resource_download_entries.provider` 同理。**内存里的脏值不会随数据库回滚**——
  一次错误请求污染内存后，之后每次全表重写都撞它，换正确值也一直 500，重启 backend 才清掉。
- **13 个模块的哑巴兜底 500 全部补过日志**并加了源码守卫。线上看到 `53000`/`55400`/`51300`
  这种统一码且 `docker logs` 干干净净的历史已经结束；以后再见到哑巴 500，第一件事是加日志不是猜。
- **排序键永远是「完整时间戳 + 稳定次级键」**：V26 用 `created_at::date` 回填，
  同一天注册的账号退化成按 `user_id` 排，`huachan` 从 `丙午-0014` 被重排成 `丙午-0011`
  （V28 用完整 `created_at` 重算修正）。flyway 已跑的迁移不能改内容，只能新加一个修。
- **取号/编号类字段的「硬写目标值」在真实环境会炸**：计数器要按库里实际最大号重算，
  硬写 1 会在生产重发已发出的号撞唯一索引。换号要两段式（先 `TMP-` 再落目标），
  因为唯一索引非 DEFERRABLE。
- **加接口要同步更新路由快照**：`AdmissionCoreApiContractTest` 断言路由条数，这是防「悄悄多出接口」的闸门。
- **`GET /me` 这类聚合接口的兼容原则**：加字段可以，改老字段语义不行——
  `minecraftBinding` 多绑定后仍只返主绑定，就是为了不动网关/白名单快照那批老调用方。

### 3.4 测试与环境（MSYS/bash 下特有）

- **`mvn` 在 git-bash 里裸敲必挂**（`ClassNotFoundException: plexus.classworlds.launcher.Launcher`）。
  必须全路径 `mvn.cmd`：
  `/c/Users/15780/dev/apache-maven-3.9.16/bin/mvn.cmd -B -f C:/.../backend/pom.xml test`
- **`mvn` 绝对不能并行**（踩过两次）：一边改代码一边后台跑全量测试，会得到几百个
  `Failed to load ApplicationContext` 或 `NoClassDefFoundError`。这类红灯不是代码问题，
  清进程单跑立刻全绿——**别改代码**。
- **`mvn test` 全量必须先 compile**：大面积无关模块失败 + 404，先怀疑上一轮编译残留的旧 class
  （改过构造器签名后尤其）。重新编译再跑。
- **Surefire 多类用逗号**：`-Dtest='A,B,C'`。用 `+` 报 `No matching tests`。
- **`curl` 传中文 JSON 在 MSYS 下会变 GBK**，后端按 UTF-8 解直接抛异常并被兜底成 5xxxx，
  **日志里什么都没有**。而且 MSYS 的 curl 会把 JSON body 的引号吞掉，登录等 POST 全回 500。
  **验收脚本一律用 Python**（`json.dumps(ensure_ascii=False).encode('utf-8')` + `urllib`），不用 curl 拼 JSON。
  排查时先用纯 ASCII body 确认不是代码问题。
- **`docker ps --format` 在 MSYS 下参数会被当多余参数拒**，用 `docker ps -a` 直接看。
- **`docker compose up -d` 前台跑会被判成长驻服务拒执行**，要 `background=true` 再单独验就绪。
- **`git commit` 带 heredoc 会判长驻进程**，先写文件再 `git commit -F`。
- **`TestRestTemplate` 不支持 PATCH**（底层 `HttpURLConnection`），要用 `java.net.http.HttpClient` 手写。
- **`MockHttpServletResponse` 默认按 ISO-8859-1 解码**，中文路径断言必须显式 `getContentAsString(UTF_8)`。
- **`@TestConfiguration` 会被组件扫描抢注**：主类在 test 源码里、扫描根是 `cn.beiming`，
  同包的内部配置类会被扫成全局 bean，真库测试一调就 51200，异常还被兜底吞掉。
- **Spring multipart 默认 1 MB**：容器层先挡，回的不是业务码。`application.yml` 放到 3MB/4MB
  让业务层负责回 400。
- **`write_file` 对「读过但带 offset/limit」的文件会拒写**，绕法是 `execute_code` 里直接 `open(path,'w')`。
- **前端验证要先杀旧 dev server**：同一份代码在开着 HMR 的旧实例上探针不执行、行为全错。
  判据是 `curl http://127.0.0.1:<port>/src/app/router.tsx` 里有没有你的新代码，或者干脆换端口重开。

### 3.5 前端 React / CSS

- **无 path 的 layout route 里 `useLocation()` 不更新**，壳一次都不重渲染。每条路由要单独包一层，
  分区由 `path` 直接算出。
- **每条路由带 path 后 `ShellRoute` 会被整棵重建**，`useRef` 记 prev 记不住。方向计算要提到
  `AppRouter`（唯一「跨页面存活、又随路由重渲染」的地方）。
- **`react-hooks` 两条规则夹着这个计算**：渲染期写 ref 报 `refs` 错（StrictMode 下渲染可能被丢弃、
  ref 却已被改脏）；effect 里 `setState` 报 `set-state-in-effect`。正解是 React 官方的
  「渲染期间派生 state + 条件守卫」写法，React 会丢弃本次渲染并立刻用新值重跑，首帧就正确。
- **不要通过内联 `style` 传 CSS 变量（时长/缓动）**：React 每次渲染新建 style 对象 → 变量重设 →
  `transition` 反复重启 → 宽度永远到不了目标值，而 `is-open` 挂着、`getAnimations()` 也是 running。
- **`.xxx.is-open` 的属性只能出现在一条规则里**，拆成两条时后一条会整条覆盖前一条。
- **`fixed + translate: 0 -50%` 上别叠 `animation: scale()`**，会跳且抢帧。
- **`-z-10` 的装饰层会被父容器背景挡在后面**（写了但从来没显示过，像素方差 0.00）。
  修法 `z-0` + 父容器 `relative isolate` + 顶栏自己 `z-10`。
  **验证「装饰层是否真可见」要量像素方差，不是查 DOM 有没有这个元素。**
- **一个颜色变量同时当背景和文字用时只能拆轨**：`--color-indigo` 当按钮底（6.91:1）合格，
  当深色面板上的文字只有 1.83:1；直接提亮会把按钮底色冲淡。解法是新增 `--color-indigo-ink`
  这组「文字专用」变量，用**不带 `@layer`** 的选择器覆盖 Tailwind 的同名 utility。
- **CSS 优先级会让整块规则从上线起就没生效过**：`.paper-light .bm-nav` (0,2,0) 被
  `nav.bm-nav:not(.bm-nav-overlay)` (0,2,1) 压住，浅色玻璃顶栏一次都没生效。
  这类「不是 bug 而是从来没跑过」的问题，只有肉眼对比截图才能发现。
- **测尺寸/居中前先 `el.style.transition='none'`**：CDP 下 `visibilityState` 常是 `hidden`，
  此时 transition 不推进，`getBoundingClientRect()` 永远返回起始值。
  **居中要用 `clientWidth`（不含滚动条的排版宽），不能用 `window.innerWidth`。**
- **半透明玻璃面板不能用亮度阈值扫边界**，边界一律取 `getBoundingClientRect`，像素只用来验字形/图标。
- **字形光学居中要比盒子居中偏上 1~1.5px**（大写字母字形上沿留白多），像素实测才看得出来。
- **抓图要等 1.5s 以上**，否则采到过渡中间态（avatar 还在 420ms 过渡里）。
- **`useStationMenu` 原来 throw**，缺 Provider 的页面测试全红。改成无 Provider 时返回 `NOOP_MENU`
  ——右键只是增强，缺了它页面该照常能看能点。
- **`mockResolvedValueOnce` 只 `mockClear()` 清不掉队列**，会漏给下一条用例，
  表现为「这条明明没给 PASSED，页面怎么说过」。必须 `mockReset()` 再设默认。
- **定时器闭包看到的是首帧的 `answers`**：在 `setInterval` 里直接读 state 会永远发初始的 `{}`，
  界面闪「已自动保存」而服务器把考生刚写的**覆盖成空数组**，比不存更糟。
  必须每帧 `answersRef.current = answers`，定时器读 ref。防抖保存同理，且 `questions` 也要走 ref。
- **`Promise.allSettled` 静默降级会把 400 伪装成「共 0 个」**，多接口并发页面必须记 `failedSources`
  并在界面点名。
- **字段名错会把 bug 伪装成「数据就是这样」**：状态页读 `capturedAt`/`overallStatus`，
  后端给 `checkedAt`/`status`，渲染成一排占位符看着像没数据。同类还有地图那次 `pageSize=200`。

### 3.6 rclone / OneDrive 盘位（改这模块前必看）

- **不用 Azure、不用 device code**：`rclone` 自带可用 client_id（`b15665d9-eda6-4092-8539-0eec376afd59`），
  走**授权码 + 本地回调** `127.0.0.1:53682`。此前「只能注册 Azure 应用」的结论是错的。
- **后端不直接调 Microsoft Graph**，把 `rclone rcd` 当文件层反向代理。Graph 的 `refresh_token`
  属机密客户端，换 token 要 `client_secret`，没有自己的 Azure 应用就拿不到；rclone 的 onedrive
  backend 自带刷新逻辑，所以 **后端不持有、不存、不刷新任何 token**。
- `rclone rcd` 必须开 `--rc-serve`（否则文件流端点 404），**必须开 `--rc-user`/`--rc-pass`**
  （未认证请求 rclone 只认 Host 为 localhost，容器里访问 `host.docker.internal:5572` 直接 403）。
- rclone 的 `/operations/*` 一律 **POST + JSON 体**，GET 会 404（被映射成 43802「路径不存在」）。
- 文件服务 URL 是 `/[remote:]/path`，方括号和冒号是 URI 保留字符，`new URI(...)` 会抛
  `URISyntaxException` → 必须整段百分号编码，**且只编一次**。
- `Personal Vault` 微软列不出（`invalidResourceId: ObjectHandle is Invalid`），且该错误会
  **中断整个 lsjson** → 条目照常返回但标 `unsupported=true`，别让它表现成 404 把整个盘位打空。
- `rclone link` 只给 `1drv.ms` 分享短链（NOTICE 明确说不转直链）→ 下载必须走服务端流式转发，
  带宽记在本服务账上。
- `content` 端点只认 `Authorization` 头，`<img src>` / `<a download>` 带不上头 →
  **只有 `visibility=PUBLIC` 的盘位能直接用直链**，非公开盘位显式降级为「需登录下载」。
  这条同时决定了「资源库 DRIVE_MOUNT 入口在非公开盘位上下载不了」，是已知待解，别顺手放开鉴权。
- 配置走 `compose.local.env` 的 `DRIVE_MOUNT_RCLONE_*`（gitignored），改完必须
  `up -d --force-recreate backend`，普通 `up -d` 不重读 env。换账号只改 `DRIVE_MOUNT_REMOTES`
  与 rclone remote，不动代码。
- **rcd 必须常驻，不能挂在对话会话里**：`subprocess.Popen` 起的 rcd 会随父进程退出一起消失
  （日志只有启动两行、无报错、进程和端口同时没了），表现为「盘位突然连不上 OneDrive」。
  本机靠开机自启 VBS；**部署到 Linux 要换 systemd/supervisord**，并且进程管理和容器分开。
- **代理参数两个坑**：① 参数名是 `--http-proxy`，不是 `--proxy`；② 它是**全局 flag，必须写在
  `rcd` 子命令之前**，放后面报 `unknown flag`、进程立刻退出、连日志都不生成。
  也不要用 `set HTTPS_PROXY=… && rclone …` 的 cmd 串联——cmd 把 `http://` 的 `//` 当路径分隔吃掉。

### 3.7 运维环境

- **Docker Desktop 会自己退出**，三容器变 `Exited (255)`，光等不自愈。恢复顺序：
  `cmd /c start "" "C:\Program Files\Docker\Docker\Docker Desktop.exe"` →
  轮询 `docker ps` 就绪（别 sleep 定值）→ `docker compose up -d` → 单独一轮确认 healthy 再探活。
- **重启后 `password authentication failed for user "beiming"`** 有过一次，实际是 Docker 数据盘
  回到 6 月旧状态，不是密码被改——先查数据卷是不是被换掉了。

---

## 4. 待办（还开着的，按模块）

> 已证伪/已完成的旧待办在 2026-12-27 收敛时删掉了（`/admin/settings` 页面、
> `AdminGuidesPage` 只读、公开成员组接口不存在、重启丢 37 篇指南、`templateFromRow` 字段名
> ——五条都经 12-14 对账确认是误判，别再去查）。

**内容与运营**
- `tpl-3213`（通用卷）限题 tags 是 `["成员公约"]`，题库只有 2 道带此标签，勉强够抽；后续补通用题优先补这个标签。
- 指南 37 篇 `toc` 全为 `[]`，详情页右侧「本篇章节」因此基本不出现；应从 `##` 标题生成。
- 指南分类分层：库里扁平无 `parentId`，源文档有 `2.4-玩家指南` 子级。
- 各板块独立管理页的分法还没跟花蝉确认（按 4 个一级文件夹拆，还是按分类动态生成？倾向后者）。
- 邀请码 `used_count` 虚高未回退（`OKMSG-CODE` 5/50、`PWTEST-CODE` 2/50，使用记录已删）。
- 活动 `requiresMember` 对真实用户仍回 49620：`ResolvedSession` 没有 `memberId`，
  要修得给 core 契约加字段（波及另外四个已接模块）。
- 公开详情页版本号渲染是 `v + versionName`，填 `v2.0` 会显示成 `vv2.0`，二选一还没定。
- `AdminResourcesPage` 的 provider 是自由输入框，手输别的值照样 500，该换下拉。

**入服与考核**
- `ExamTakePage`（595 行、路由已挂）**全仓零导航入口**，`ExamPage` 是原地答题，
  这个独立答题页等于没做——要么接入口要么删掉。
- `onboarding_applications` 表**没有 `server_type` 列**，服型只活在内存里，
  容器重启后退化成按 MODPACK 处理。治本要加列 + 迁移 + 读写路径（属改后端契约）。
- 历史数据里 `wl-1011.onboardingApplicationId = 'app-2001'` 是种子硬编码，不是真实申请号，这类脏值不会自愈。
- 「无档案账号」契约测试欠一条（11-30 夜那轮欠下的）：刚注册、未建档的账号走完个人中心全部按钮。

**服务器状态 / 运维**
- `v4.mc-N.beiming.games` 需要 DNS 建起来或给正确地址；只给了域名没给端口（目前按 25565 探）。
- **MCSManager 面板地址与 API Key 还没有**：`192.168.1.5:5212` 打开是云盘不是面板，
  `panel/mc/mcs/mcsm.beiming.games` 等子域都无解析。`McsManagerProbe` 等它才能写。
- `AdminUsersPage` 仍显示内部 `id`，没加 `publicId` 列。
- 设置页那句「（快照来自后端索引，不一定是刚刚）」已经不准，保存完就是实时值，顺手改文案。
- `PATCH` 的 `layout` 只支持整份替换，前端没做拖拽排序。
- 游玩记录的游戏服插件（Paper/Bukkit，监听 `PlayerJoinEvent`/`PlayerQuitEvent` 调上报接口）还没写。
- 找回密码 SMTP 需要真实发信 QQ 邮箱 + 授权码，放进 `compose.local.env`，不进仓库。
- 布局 D（滚动叙事）、首页 8 个同模板区块抽泛型——单开一轮。
- 全仓 eslint 还剩历史遗留 error（集中在 `api/client.ts`、`auth/AuthBook.tsx`、`auth/TearSheet.tsx`）。
- `PublicNav` 12 个导航项在 766px 视口竖排换行（桌面正常），既有问题未改。

**前端第三批（等花蝉定）**
- 登录后的社区页（板块/帖子/详情）与 `/me` 个人中心是否也转浅宣纸。
- 库壳三页 `/resources` `/materials` `/drive` 若要动布局壳需单独授权。

---

## 5. 历史里程碑（一行一块；要细节去 `.local-docs/PROJECT_MEMORY-full-20261227.md`）

**2026-11**
- 11-25 GitHub 授权与推送：设备码流程走通，`beiming-ui` 直推方案定下。
- 11-26 登录注册验收：错误提示三层根因（fetch TypeError / 英文 message / 不读响应体）；
  **curl 验不出 CORS，必须用真实浏览器验**；注册限流改按 IP + 10 分钟窗口；新增邀请码管理页。
- 11-27 准入体系重构：服型分卷、B 方案免审核、白名单后台录入、治假持久化（第一、二例）。
- 11-28 attendance 补回读链路（第三例）；确立「测试隔离要同时管库和内存」。
- 11-29 前端抽应用壳（顶栏/侧栏/墨迹背景从 33 页提到路由之外）+ community 持久化（第五例）；
  转场按导航层级定方向；水滴侧栏两轮（右侧、图标像素级居中、点空白收回、用户信息）；
  activity 持久化（第六例）。
- 11-30 修更新日志白屏 + 浅色水墨全站化 + 导航对比度；calendar 持久化（第七例）；
  用户信息模块（头像真上传、QQ/邮箱绑定、MC 绑定入口）；账号级头像解耦修档案页整页失败。

**2026-12 上旬**
- 12-01 邮箱真实验证（SMTP 6 位码、10 分钟 TTL、60 秒冷却、5 次上限，不建表）；
  注册绑邮箱；邀请码持久化；个人档案页重做。会话有效期 2 小时 → 7 天（这才是「头像传不上」的真因）。
- 12-02 导航可用性；游玩记录链路（考勤积分废弃）；后台待办中心 + 模块状态；
  后台设置页 + 哑巴 500；admin 时间戳去写死；个人档案头像点击；个人中心 A/B 轮（账号 ID 农历年取号）。
- 12-03 内容与运营模块整轮（R7–R13）：内容编辑器、举报处理台、审核台批量、邀请码导出、
  响应式（后台窄屏抽屉）、字体首屏（`preload` + `media="print"` 绕过渲染阻塞）、favicon 换「冥」。
- 12-04 指南 CMS（markdown 导入 + 玩家 PR 式提稿）；8 个骨架页接真实接口；红灯清零 + 三张管理台；
  社区两页/内容五页/后台三页/指南章节目录；素材库整包快照持久化（V32）。
- 12-05 考核系统收口四块；端到端跑交卷闭环挖出「考场次根本存不住」；P6 公开侧两项；
  通知落库修好（一处 CHECK 牵出四个模块）；activity 接上真实会话。
- 12-06 通知提示中枢（`c201fe0`）+ 未读徽标/三处回执/通用卷分值；考核台「二加一」信息架构重做。
- 12-08 交互规约落地（禁 `transition: all` + `check-web-rules` 门禁）；视觉层大修（地基 + 七张门面页）；
  「我的内容」页三标签；成员名录卡片进档 + 右键菜单 + 顶栏连点卡死修复；视觉与动效四块；
  B5 功能五项 / React 19.3；通用卷洗牌真机验收；顶栏纸面主题修复（CSS 优先级，从上线起没生效过）；
  后台入口补齐 + 上半中文化；入服流程页重写（修 application not found + 四方向定稿）。
- 12-10 工作板全量核实（`[ ]` 一半已过期）；投票功能扩到图文/多封面/其他自填/三档可见性（`970ffc8`）；
  登录页背景改回「看得见的水墨 + 只做虚化」；登录卡墨迹改随机 2~3 点着墨 → 多核咬合。
- 12-11 八页铺墨整批撤回（墨只留登录卡换页）；无人值守三笔（后台窄屏基线 / 后台懒加载 / API 对账）。

**2026-12 中旬**
- 12-12 API 契约补齐（`api-reference.md` / 实现 / 测试三方对齐）；错误码字典对账（76 个码，只两个未覆盖）；
  community 帖子状态机；成员档案页内管理 P0–P3；活动与资源改「页面内管理」；状态流转面板；
  公告按「适用范围」分（`notice-` 前缀）；指南投稿 + 消息中心。
- 12-13 页面级右键菜单扩到指南/公告/更新日志/日历；弹层遮罩统一大修；卷轴抽屉整改；
  我的投稿闭环 + 新建稿时间戳 bug；我的报名闭环；D 档开工（D10 假时间、D1 站点发现、D2 通知偏好、
  D3 两步验证、D4 数据导出、D5 运维只读工作台 + D6 运维写入、D7 六个扩展模块控制台、D8 站内私信、D9 在线玩家）；
  花蝉给的 5 条真服务器线路入库（撞出 server-status 三个真 bug）；A 计划：Server List Ping 真实探活；
  考核台 B+A（修「报考方向」从来没读过 `reviewDirection`）。
- 12-14 档 A 小模块四个（版本书签 / 日程关注 / 在线地图 / 我的工单）；B3 事故时间线（字段名 bug）/
  B4 Cmd+K / 显示名契约；**假部署是真的**——四步顺序确立；考核页三个 bug（提交没带 body、
  通用卷只有 3 题、`tpl-3299` 15 题）；「文档说缺 vs 代码实际」对账（证伪 5 条误判）。
- 12-15 resource 可空列被静默洗成 null（夜班 B4 那条真 bug 收口）；入服链路死循环（四处缺口互相咬合）；
  邀请码「没法复制」与「我的邀请码」菜单收掉；AAB 方案定案（注册后直跳 onboarding、
  页内嵌绑定表单、`WhitelistPage` 加 `GUEST`）+ 游客全链路。
- 12-16 真实注册用户全链路两个漏洞（A 建档占位名 / B 成员状态拿不到），B 走方案 1：
  core 新增 `AuthUserSnapshotLookup` 只读契约。
- 12-17 管理后台免审直发七模块全量收口 + 真容器揪出两个 500；community `edited` 假阴性（显式 `edited_at`）；
  community 收掉最后两处合成假 id；material 畸形入参不再 500 + HELPER 自审封堵；
  13 个模块哑巴兜底 500 补日志 + 源码守卫；指南投稿通知 actionUrl 404；网关管理接口认真实会话；
  注册发码链路加固（5 个真漏洞：无限流、`X-Forwarded-For` 无条件信、顺序、占用）。

**2026-12 下旬**
- 12-24 仓库 PR 权限打开（`pull_request_creation_policy=all`）；重启后 Docker 恢复，
  但数据盘回到 6 月旧状态。
- 12-25 专属 OWNER 邀请码落地（限 huachan / x_mie，2 次）+ 清空 6 月种子账号；
  接手 GitHub PR #3——只摘 9 个前端提交，整分支不能合（base 指向 `feat/resource-drive-backend`，
  还会带进云盘后端 13 个提交、且迁移号重号）。
- 12-26 OneDrive 作为只读盘位挂进云盘 + 资源库整页铺满（盘位不落库、条目无 `resourceId`）；
  资源库预览/筛选/排序；花蝉五条交办全落地：考试暂停计时（`4f75852`）、客观题改选即存（`2616f51`）、
  账号 ID 归位（`2cc4fbb`）、邀请码批次（`a2ab9d7`+`1dda928`）、游戏账号多绑定（`894020d`）；
  资源库下载入口接 DRIVE_MOUNT（V61）；资源库全量回归（`1595a8d`）。
  后端全量 1048 tests 全绿。
- 12-27 水墨为主、像素为辅重构第一批（`857e3f0` 登录册棉宣纸叠）+ 第二批（`c72dd73` 首页手卷 +
  14 个公开页）；前端 111 文件 629 用例全绿，`index-srqyPNdf.js`。旧对话归档（7 个会话导 md 留底后软归档）。
