import type { PageResult } from './api'
import type { Status, Role } from './common'

/**
 * 考核状态。
 *
 * 不能复用通用的 Status：那套只有 DRAFT/ACTIVE/PUBLISHED 等 7 个内容状态，
 * 塞进考核状态会查不到标签、渲染成空徽标，也会把「待人工批阅」显示成「草稿」。
 */
export type ExamStatus =
  | 'DRAFT'
  | 'IN_PROGRESS'
  | 'PENDING_MANUAL_REVIEW'
  | 'NEEDS_SUPPLEMENT'
  | 'SUPPLEMENT_SUBMITTED'
  | 'AUTO_PASSED'
  | 'AUTO_FAILED'
  | 'MANUAL_PASSED'
  | 'MANUAL_FAILED'
  | 'EXPIRED'
  | 'CANCELLED'

/** 考核成绩摘要：客观题、主观题与及格线分开给，界面不自己算「过没过」。 */
export interface ExamScoreSummaryView {
  objectiveScore?: number | null
  manualScore?: number | null
  totalScore?: number | null
  objectivePassed?: boolean | null
  finalPassed?: boolean | null
  passScore?: number | null
  objectivePassScore?: number | null
  manualRequired?: boolean
  scoredAt?: string | null
}

export interface ExamQuestionView {
  questionId: string
  type?: string
  stem?: string
  options?: { optionId?: string; text?: string }[]
  score?: number
  /** 仅管理员视图返回：标准答案与正确选项 */
  referenceAnswer?: string | null
  correctOptionIds?: string[]
  reviewDirection?: string
}

export interface ExamAnswerView {
  questionId: string
  /** 简答题答案 */
  textAnswer?: string | null
  /** 选择题所选选项 */
  selectedOptionIds?: string[]
}

export interface ExamManualReviewView {
  reviewerDisplayNameSnapshot?: string
  publicComment?: string
  result?: string
  reviewedAt?: string
  manualScores?: { questionId: string; score: number }[]
}

export interface ExamSessionView {
  sessionId: string
  title?: string
  direction?: string
  /** 考试方向（REDSTONE / LATE_GAME / BUILDING / GENERAL / TRAINEE） */
  reviewDirection?: string
  status?: ExamStatus
  createdAt: string
  /** 卷子来源：IMMEDIATE = 玩家申请后自动发卷；UNIFIED = 管理员统一发卷 */
  origin?: string
  /** 两轮制的阶段：GENERAL = 通用卷；DIRECTION = 方向卷（缺省按 DIRECTION 处理） */
  stage?: string
  /** FIRST_TIME = 首次考核；RECHECK = 复查 */
  attemptType?: string
  /** 阅卷人视图才有：考生昵称快照 */
  displayNameSnapshot?: string
  result?: string
  submittedAt?: string
  reviewedAt?: string
  scoreSummary?: ExamScoreSummaryView | null
  manualReview?: ExamManualReviewView | null
  /** 考试截止时间；过期后交卷会落 EXPIRED。 */
  expiresAt?: string | null
  /** 最新一次保存草稿的时间。 */
  lastSavedAt?: string | null
  /** 管理员是否已放行这一次重考（花蝉 2026-12-04：没过的人要等人放行）。 */
  retakeAuthorized?: boolean | null
  /** 剔除考核资格的记录，只有管理员视图返回。 */
  qualificationRevocation?: {
    revokedBy?: string
    revokedByDisplayName?: string
    revokedAt?: string
    reason?: string
    revokedFromStatus?: string
  } | null
  updatedAt?: string
}

/** 阅卷详情：比列表多整张卷子、考生作答和评分标准。 */
export interface ExamSessionDetailView extends ExamSessionView {
  paper?: {
    questions?: ExamQuestionView[]
    totalScore?: number
    objectiveTotalScore?: number
    manualTotalScore?: number
  } | null
  answerSheet?: {
    answers?: ExamAnswerView[]
    submittedAt?: string | null
  } | null
}

export interface AttendanceAccountView {
  totalPoints?: number
  points?: number
  monthlyPoints?: number
  activityLevel?: string
}

export interface RankingView {
  rank?: number
  position?: number
}

/** 入服流程单步。后端 `OnboardingModule.steps()` 每条都带转跳地址，前端照着渲染即可。 */
export interface OnboardingStepView {
  key?: string
  status?: string
  title?: string
  required?: boolean
  completedAt?: string | null
  /** 锁住的真实原因（"Confirm rules first" / "Exam not passed yet"），中文由前端翻。 */
  blockReason?: string | null
  targetRoute?: string
  targetApi?: string
}

export interface OnboardingProgressView {
  currentStep?: string
  status?: string
  /** 未登记时为 null —— 判「能不能保存方向」就靠它，别再靠 status 猜。 */
  applicationId?: string | null
  steps?: OnboardingStepView[]
  reviewDirection?: string | null
  /** 已选服型。onboarding 接口不返回它，从申请记录里带出来时才用（老接口可能没有）。 */
  serverType?: string | null
  rules?: { ruleContentId?: string; ruleVersion?: string; ruleTitle?: string; guideRoute?: string }
  nextAction?: { step?: string; label?: string; targetRoute?: string; targetApi?: string }
  blockedReason?: string | null
  /** 确认资料这一步要展示的快照：显示名 + 绑定的游戏内身份。 */
  displayNameSnapshot?: string | null
  minecraftBindingSnapshot?: {
    minecraftId?: string | null
    minecraftUuid?: string | null
    verifiedAt?: string | null
    source?: string | null
  } | null
}

export interface NextActionView {
  description?: string
  action?: string
}

export interface ProfileView {
  memberId?: string
  displayName?: string
  /** 站内地址 /api/v1/profile/avatars/<文件名>；未设置时为 null */
  avatarUrl?: string | null
  bio?: string | null
  groupName?: string
  /** 生电准入方向：REDSTONE / BUILDING / LATE_GAME / GENERAL / TRAINEE */
  reviewDirection?: string | null
  /** 整合包服标签，最多 3 个 */
  modpackTags?: string[]
  /** 2026-12-09：是否在官网在线（5 分钟内有请求）。游戏在线不看这个，看游玩记录的 playingNow。 */
  onlineNow?: boolean
  milestones?: unknown[]
}

export type WhitelistStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'UNDER_REVIEW'
  | 'NEEDS_SUPPLEMENT'
  | 'SUPPLEMENT_SUBMITTED'
  | 'APPROVAL_BLOCKED'
  | 'APPROVED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'REMOVED'
  | 'REAPPLYING'
  | 'ARCHIVED'

export interface WhitelistMaterialView {
  materialId?: string
  type?: 'TEXT' | 'LINK' | 'IMAGE' | 'OTHER' | string
  title?: string
  content?: string
}

/** 要求补材料时管理员留下的说明。 */
export interface WhitelistSupplementView {
  publicComment?: string
  dueAt?: string | null
  requestedAt?: string
  submittedAt?: string | null
  materials?: WhitelistMaterialView[]
}

export interface WhitelistApplicationView {
  applicationId: string
  status?: WhitelistStatus
  result?: string
  createdAt: string
  updatedAt?: string
  /** 管理员视图才有的字段：申请人与审批人快照、审批时间 */
  displayNameSnapshot?: string
  userId?: string
  minecraftBindingSnapshot?: { minecraftId?: string } | null
  serverType?: 'SURVIVAL' | 'MODPACK' | string
  qqGroupNickname?: string | null
  reviewDirection?: string
  attemptType?: string
  /** 关联的考核会话；有它才能拉出这次申请的考核成绩 */
  examSessionId?: string | null
  materials?: WhitelistMaterialView[]
  scoreSummary?: ExamScoreSummaryView | null
  reviewerUserId?: string | null
  reviewerDisplayNameSnapshot?: string | null
  /** 审核意见：驳回理由、要求补材料的说明都落在这里 */
  reviewComment?: string | null
  supplementRequest?: WhitelistSupplementView | null
  submittedAt?: string | null
  reviewedAt?: string | null
  approvedAt?: string | null
  rejectedAt?: string | null
  withdrawnAt?: string | null
  /** 3 周观察期（后端按时间派生，不落库）：审核通过后自动开始，到期人工判定转正/淘汰 */
  probation?: WhitelistProbationView | null
  /** 仅管理员详情接口返回 */
  internalNote?: string | null
}

/** 观察期视图：stage 是后端用「现在 vs 起点」算出来的，前端不要再自己算时间 */
export interface WhitelistProbationView {
  /** NOT_STARTED 未开始 / ON_PROBATION 观察中 / DUE 已到期待判定 / PASSED 已转正 / FAILED 已淘汰 */
  stage: 'NOT_STARTED' | 'ON_PROBATION' | 'DUE' | 'PASSED' | 'FAILED' | string
  startedAt?: string | null
  dueAt?: string | null
  /** 观察中还剩几天（向上取整），仅 ON_PROBATION 有 */
  daysLeft?: number | null
  /** 已到期几天，仅 DUE 有 */
  daysOverdue?: number | null
  result?: 'PASSED' | 'FAILED' | null
  decidedAt?: string | null
  decidedBy?: string | null
  comment?: string | null
}

export interface AdminTodoView {
  todoId: string
  title: string
  /** 后端给的是 todo 分类（SECURITY / HEALTH / REVIEW / FOLLOW_UP），不是内容状态枚举 */
  type?: string
  /** 后端给的是处理状态（当前全是 READ_ONLY），同样不是内容状态枚举 */
  status?: string
  severity?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | string
  sourceModule?: string
  sourceType?: string
  sourceId?: string
  summary?: string
  /** 后端建议的跳转地址，可能是前端并不存在的路由（如 /admin/alerting），用前要判可达 */
  targetRoute?: string
  targetApi?: string
  readOnly?: boolean
  updatedAt?: string
  createdAt: string
}

export interface AdminContentView {
  contentId: string
  title: string
  status?: Status
  category?: string
  updatedAt?: string
  createdAt: string
}

export interface AdminUserView {
  /** 后端 userSummary 返的是 id；前端原先按 userId 读，取到的永远是 undefined */
  id: string
  /** 对外账号 ID（干支编号，如 丙午-0007）。给管理员看的是这个，不是内部 uuid。 */
  publicId?: string
  username: string
  displayName?: string
  /** 后端返的是 roles 数组（一个账号可能挂多个角色），不是单个 role */
  roles?: Role[]
  status?: Status
  createdAt?: string
  lastLoginAt?: string
}

/** 后台指标单项（`GET /admin/metrics/summary` 的 `items[]`）。 */
export interface AdminMetricView {
  metricKey: string
  label: string
  sourceModule?: string
  /** null = 源模块降级、当前聚合值不可用；不能当 0 展示。 */
  value: number | null
  unit?: string
  trend?: unknown
  targetRoute?: string
  degraded?: boolean
  updatedAt?: string
}

/** `GET /admin/metrics/summary` 的完整响应体。 */
export interface MetricsSummaryView {
  items: AdminMetricView[]
}

/** 后台模块索引单项（`GET /admin/overview` 的 `modules[]`）。 */
export interface AdminModuleSummary {
  moduleKey: string
  name: string
  description?: string
  status: string
  implemented?: boolean
  enabled?: boolean
  badgeCount?: number
  frontendRoute?: string
}

/** 模块能力项：后台「这个模块能干什么」的最小单元。readOnly 为 true 时前端只能展示，不能当按钮用。 */
export interface AdminModuleCapability {
  key: string
  type?: string
  label?: string
  targetRoute?: string
  targetApi?: string
  requiredRoles?: string[]
  requiredPermissions?: string[]
  riskLevel?: string
  available?: boolean
  readOnly?: boolean
}

/**
 * 模块健康快照。
 *
 * 这里的 `storageMode` / `productionGaps` / `degraded` 后端是老实给的，页面必须原样显示 ——
 * 藏起来会让「后台一切正常」变成一句假话。
 */
export interface AdminModuleHealth {
  port?: number
  status?: string
  service?: string
  authMode?: string
  degraded?: boolean
  latencyMs?: number
  storageMode?: string
  degradeReason?: string | null
  lastCheckedAt?: string
  productionGaps?: string[]
}

export interface AdminModuleDetailView extends AdminModuleSummary {
  requiredRoles?: string[]
  requiredPermissions?: string[]
  targetApiBase?: string
  sortOrder?: number
  capabilities?: AdminModuleCapability[]
  health?: AdminModuleHealth
  updatedAt?: string
}

/** `GET /admin/settings` 的单个设置项。`valueType` 决定输入控件（INTEGER / BOOLEAN / STRING）。 */
export interface AdminSettingView {
  key: string
  scope?: string
  valueType?: string
  value?: unknown
  description?: string
  sensitive?: boolean
  highImpact?: boolean
  updatedBy?: string
  updatedAt?: string
}

/**
 * 后台布局。`hiddenModules` 里出现 `AUTH` 或 `ADMIN` 会被判为高影响，
 * 只有 `OWNER` 能提交 —— `ADMIN` 提交会拿到 `403/42001`，页面必须把这个说清楚。
 */
export interface AdminLayoutView {
  dashboardCards?: string[]
  navigationModuleOrder?: string[]
  hiddenModules?: string[]
  quickActions?: Array<{ key: string; targetRoute?: string }>
}

export interface AdminSettingsView {
  items: AdminSettingView[]
  layout?: AdminLayoutView
  modules?: AdminModuleSummary[]
}

/** `PATCH /admin/settings` 的请求体：`reason` 与 `idempotencyKey` 都必填。 */
export interface AdminSettingsPatch {
  reason: string
  idempotencyKey: string
  items?: Array<{ key: string; value: unknown }>
  layout?: Partial<AdminLayoutView>
}

/** `GET /admin/audit-logs` 的单条审计。`result` 是 SUCCESS / FAILED，`riskLevel` 是 LOW…CRITICAL。 */
export interface AdminAuditLogView {
  id: string
  sourceModule?: string
  sourceAuditId?: string
  requestId?: string
  actorUserId?: string
  actorDisplayName?: string
  actorRole?: string
  targetType?: string
  targetId?: string
  action?: string
  riskLevel?: string
  result?: string
  reasonSummary?: string
  failureReason?: string | null
  targetRoute?: string
  indexedAt?: string
  createdAt?: string
}

export type AdminAuditLogPage = PageResult<AdminAuditLogView>

/** `GET /admin/modules` 只返回 `{ items }`，没有 page/total —— 别当成分页接口补空字段。 */
export interface AdminModuleListResponse {
  items: AdminModuleSummary[]
}

/** `GET /admin/overview` 响应（docs/api-reference.md「admin 模块接口」）。 */
export interface AdminOverviewView {
  modules?: AdminModuleSummary[]
  todoSummary?: { total?: number; critical?: number; high?: number; recent?: unknown[] }
  metrics?: AdminMetricView[]
  recentAudits?: unknown[]
  degradedModules?: unknown[]
  notImplementedModules?: unknown[]
  externalExecutorStatus?: string
  platformDependencies?: unknown[]
  generatedAt?: string
}

export interface BoardView {
  boardId: string
  name: string
  description?: string
  postCount?: number
}

export interface BoardDetailView {
  name?: string
}

export interface PostDetailView {
  title: string
  authorName: string
  createdAt: string
  body?: string
  content?: string
}

export interface CommentView {
  commentId: string
  authorName: string
  createdAt: string
  body: string
}

export interface ActivityDetailView {
  title: string
  status: Status
  startTime: string
  endTime: string
  registrationOpen: boolean
  description?: string
}

export interface ContentDetailView {
  title: string
  publishedAt?: string
  body?: string
  content?: string
}

/** 指南目录项（后端 `toc[]`）。 */
export interface GuideTocItem {
  title: string
  anchor: string
  level?: number
  sortOrder?: number
}

/** 指令参考项（后端 `commandEntries[]`）。 */
export interface GuideCommandEntry {
  command: string
  usage?: string
  permissionHint?: string
}

export interface GuideDetailView {
  guideId?: string
  title: string
  slug?: string
  updatedAt: string
  body?: string
  content?: string
  summary?: string
  category?: string
  type?: string
  tags?: string[]
  pinned?: boolean
  audience?: string
  visibility?: string
  verifiedAt?: string
  expiresAt?: string
  maintainerName?: string
  currentVersion?: number
  degraded?: boolean
  degradeReasons?: string[]
  toc: GuideTocItem[]
  commandEntries: GuideCommandEntry[]
}

/** 公开资源版本。`downloadEntryId` 是下载票据接口的必填字段。 */
export interface ResourceVersionView {
  versionId: string
  versionName: string
  title?: string
  changelog?: string
  minecraftVersions?: string[]
  loader?: string
  fileSizeBytes?: number
  releasedAt?: string
  downloadEntryId?: string
  downloadAvailable?: boolean
}

export interface ResourceDetailView {
  resourceId: string
  /** 被下载过多少次（后端从 resource_download_records 聚合）。0 或缺省都按没有数据展示。 */
  downloads?: number
  title: string
  slug?: string
  type?: string
  category: string
  categoryId?: string
  version: string
  summary?: string
  description?: string
  visibility?: string
  tags?: string[]
  coverUrl?: string
  downloadAvailable?: boolean
  degraded?: boolean
  degradeReasons?: string[]
  maintainerName?: string
  publishedAt?: string
  updatedAt?: string
  /** 当前登录用户是否已收藏。只有登录时后端才回；游客是 undefined，不能兜成 false。 */
  favoritedByMe?: boolean
  versions: ResourceVersionView[]
}

export type ExamSessionPage = PageResult<ExamSessionView>
export type WhitelistApplicationPage = PageResult<WhitelistApplicationView>
export type AdminTodoPage = PageResult<AdminTodoView>
export type AdminContentPage = PageResult<AdminContentView>
export type AdminUserPage = PageResult<AdminUserView>

/**
 * 邀请码状态。后端只有这四种，没有 USED：
 * 用尽（EXHAUSTED）、过期（EXPIRED）、被停用（DISABLED）各自独立。
 */
export type InvitationStatus = 'ACTIVE' | 'DISABLED' | 'EXPIRED' | 'EXHAUSTED'

/** 一张邀请码的使用记录。publicId 是注册者对外 ID，不含用户名或邮箱。 */
export interface InvitationUsageView {
  publicId: string
  registeredAt: string
  /** 注册者当前状态（后端透传，可能为空）。 */
  status?: string | null
}

/**
 * 用户侧邀请码（`GET /auth/me/invitations`）。
 *
 * `code` 是明文，但**早期发放的码可能为 null**，此时只有 codePrefix；
 * 界面不能把前缀拼成完整码，也不能用「已隐藏」冒充可复制。
 */
export interface InvitationView {
  id: string
  code: string | null
  codePrefix: string
  type: string
  status: InvitationStatus
  maxUses: number
  usedCount: number
  /** 后端算好的剩余次数；缺失时前端按 maxUses - usedCount 兜底。 */
  remainingUses?: number
  createdAt: string
  expiresAt: string | null
  disabledAt?: string | null
  /** 列表接口附带的最近使用记录；展开时仍以 usage-records 接口为准。 */
  usedBy?: InvitationUsageView[]
}

export type InvitationPage = PageResult<InvitationView>
export type InvitationUsageRecordPage = PageResult<InvitationUsageView>

/**
 * 社区后台举报（`GET /community/admin/reports`，reportView(admin=true)）。
 *
 * 这是后端 Map 拼出来的响应，不是 DTO：视图里**没有**被举报帖子的标题与作者，
 * 只有 `targetType` / `targetId`，标题要再调 `/admin/posts/{postId}` 才有。
 */
export interface CommunityReportView {
  reportId: string
  /** POST / COMMENT。 */
  targetType: string
  targetId: string
  /** SPAM | HARASSMENT | INAPPROPRIATE | COPYRIGHT | IMPERSONATION | GAME_VIOLATION | OTHER */
  reasonType: string
  description?: string
  evidenceLinks?: string[]
  /** OPEN | UNDER_REVIEW | RESOLVED | DISMISSED | ESCALATED | ARCHIVED */
  status: string
  reporter?: CommunityAuthorSnapshot | null
  /** 处理人 userId（后端只存 id，不存显示名）。 */
  assigneeUserId?: string | null
  linkedPenaltyId?: string | null
  /** 处理完成 / 忽略时写入的说明；后端没有单独的「处置方式」字段。 */
  resolution?: string | null
  notificationStatus?: string | null
  createdAt?: string
  updatedAt?: string
  resolvedAt?: string | null
}

/** 社区响应里的作者快照（`author(...)`）。 */
export interface CommunityAuthorSnapshot {
  userId?: string
  memberId?: string
  displayNameSnapshot?: string
  avatarUrlSnapshot?: string | null
  memberGroupSnapshot?: string
}

export type CommunityReportPage = PageResult<CommunityReportView>

/** `GET /community/admin/posts/{postId}` 里举报处理台要用的字段。 */
export interface CommunityAdminPostView {
  postId: string
  title?: string
  summary?: string
  body?: string
  status?: string
  author?: CommunityAuthorSnapshot | null
  createdAt?: string
  offlineAt?: string | null
}

/** 通知投递流水的一条（后端 adminMessageMap 的形状）。 */
export interface AdminNotificationView {
  notificationId: string
  title?: string
  body?: string
  type?: string
  channels?: string[]
  sourceModule?: string
  sourceId?: string
  riskLevel?: string
  actionUrl?: string
  recipientTotal?: number
  deliveredTotal?: number
  failedTotal?: number
  createdBy?: string
  createdAt?: string
  expiresAt?: string
}

export interface AdminNotificationPage {
  items: AdminNotificationView[]
  total: number
  page?: number
  pageSize?: number
}

/** 后台板块视图（后端 boardView 的形状）。 */
export interface AdminBoardView {
  boardId: string
  slug: string
  name: string
  description?: string
  visibility?: string
  status?: string
  allowedPostTypes?: string[]
  tags?: string[]
  sortOrder?: number
  postCount?: number
  latestPostId?: string | null
  latestPostTitle?: string | null
  latestPostAt?: string | null
}
