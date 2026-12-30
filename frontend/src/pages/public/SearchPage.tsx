/**
 * 全站搜索页
 *
 * 地址里的 `?q=` 是唯一数据源：状态全部由它派生，输入框只持有「正在敲的内容」。
 * 把关键词存进组件 state 当真相的话，刷新或从外部链接进来就丢结果、也分享不出去。
 *
 * 数据只走一个接口 `/api/v1/search`：后端用 Lucene 建索引，中文按单双字切、
 * 同时收下全拼与首字母（打 `yq` 或 `yaoqing` 都能找到「邀请」），一次查完各类内容
 * 再按类型分组返回。以前的 `/content/items?keyword=` 与 `/community/posts?keyword=`
 * 是各自子串匹配、得挨个栏目搜，拼音也搜不到。
 *
 * 快捷入口（SHORTCUTS）是另一回事：邀请码、考试、白名单这些是**功能页**，
 * 不是文章 —— 索引里没有「页面」，写多少文章也搜不到那个页面本身。
 * 所以另给一张静态表按功能名直达，并按角色分叉：管理员去管理页，普通用户去自己的页。
 */
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Search as SearchIcon } from 'lucide-react'
import { PageLayout } from '../../components/layout/PageLayout'
import { LoadingState } from '../../components/feedback/LoadingState'
import { ErrorState } from '../../components/feedback/ErrorState'
import { InkStroke } from '../../components/common/InkStroke'
import { Seal } from '../../components/common/Seal'
import { useRequest } from '../../hooks/useRequest'
import { useCurrentUser } from '../../hooks/useCurrentUser'
import { searchSite, type SearchHit, type SiteSearchResult } from '../../api/modules/search'
import { ROUTES } from '../../constants/routes'
import { textOf } from '../../components/content/format'

interface Shortcut {
  keys: string[]
  to: string
  label: string
  desc: string
  needsLogin?: boolean
  /** 只给管理员和拥有者看 */
  adminOnly?: boolean
}

/**
 * 站内功能页的直达入口。表放在前端而不是后端：这些页面前端路由就是唯一真相，
 * 不需要为了「搜得到」再在后端造一份索引。
 */
const SHORTCUTS: Shortcut[] = [
  { keys: ['邀请', '邀请码', 'invite'], to: ROUTES.MY_INVITATIONS, label: '我的邀请码', desc: '发出过的邀请码与使用记录', needsLogin: true },
  { keys: ['邀请', '邀请码', 'invite'], to: ROUTES.ADMIN_INVITATIONS, label: '邀请码管理', desc: '生成、禁用邀请码，查看使用记录', needsLogin: true, adminOnly: true },
  { keys: ['考试', '答题', 'exam'], to: ROUTES.MY_EXAMS, label: '我的考试', desc: '考试安排与成绩', needsLogin: true },
  { keys: ['考勤', '签到', '出勤', 'attendance'], to: ROUTES.MY_ATTENDANCE, label: '我的考勤', desc: '出勤记录与积分', needsLogin: true },
  { keys: ['白名单', '进服', 'whitelist'], to: ROUTES.MY_WHITELIST, label: '服务器白名单', desc: '申请与管理进服资格', needsLogin: true },
  { keys: ['通知', '消息', 'notification'], to: ROUTES.NOTIFICATIONS, label: '通知', desc: '站内通知列表', needsLogin: true },
  { keys: ['安全', '密码', '登录', 'security'], to: ROUTES.SECURITY, label: '账号安全', desc: '密码与登录安全设置', needsLogin: true },
  { keys: ['资料', '头像', '昵称', 'profile'], to: ROUTES.PROFILE, label: '个人资料', desc: '头像、昵称与公开信息', needsLogin: true },
  { keys: ['状态', '在线', '服务区', 'status'], to: ROUTES.SERVER_STATUS, label: '服务器状态', desc: '服务区在线情况' },
  { keys: ['成员', '玩家', 'member'], to: ROUTES.MEMBERS, label: '成员', desc: '站内成员列表' },
  { keys: ['日历', '日程', 'calendar'], to: ROUTES.CALENDAR, label: '日历', desc: '活动与日程一览' },
  { keys: ['社区', '板块', '帖子', '话题'], to: ROUTES.BOARDS, label: '社区', desc: '板块、话题与帖子' },
]

/** 每个类型只取前 10 条：搜索页负责「有没有」，翻页交给各栏目自己的列表页。 */
const PAGE_SIZE = 10

/** 摘要截断长度。按字符数算，不按字节，避免中文被截半个字。 */
const SUMMARY_LIMIT = 120

/** content 类型枚举 → 中文。 */
const CONTENT_TYPE_LABELS: Record<string, string> = {
  ANNOUNCEMENT: '公告',
  ARTICLE: '文章',
  PAGE: '页面',
  PHOTO: '图片',
  MEMBER_WORK: '成员作品',
  PROGRESS: '进度',
  ACHIEVEMENT: '成就',
  MILESTONE: '里程碑',
  TOPIC_ENTRY: '专题入口',
}

/** 分组标题。后端 scope 是英文，展示用中文。 */
const SCOPE_LABELS: Record<string, string> = {
  content: '站内内容',
  guide: '指南文档',
  post: '社区帖子',
  activity: '活动',
  changelog: '更新日志',
}

/** 无结果时给的可浏览栏目。只放确实存在且公开的路由，不拼不存在的目标。 */
const COLUMN_LINKS: Array<{ label: string; to: string }> = [
  { label: '公告', to: ROUTES.ANNOUNCEMENTS },
  { label: '指南', to: ROUTES.GUIDES },
  { label: '资源', to: ROUTES.RESOURCES },
  { label: '更新日志', to: ROUTES.CHANGELOG },
  { label: '活动', to: ROUTES.ACTIVITIES },
  { label: '素材库', to: ROUTES.MATERIALS },
  { label: '社区', to: ROUTES.BOARDS },
]

function clip(value: string): string {
  const text = value.replace(/\s+/g, ' ').trim()
  return text.length > SUMMARY_LIMIT ? `${text.slice(0, SUMMARY_LIMIT)}…` : text
}

export function SearchPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const q = (searchParams.get('q') ?? '').trim()
  const currentUser = useCurrentUser()

  /**
   * 输入框草稿。URL 变了（后退、外链、页内跳转）就得跟上，
   * 用「渲染期间派生 state」而不是 effect：首帧就是新值，也不会触发 set-state-in-effect。
   */
  const [draft, setDraft] = useState(q)
  const [draftOf, setDraftOf] = useState(q)
  if (draftOf !== q) {
    setDraftOf(q)
    setDraft(q)
  }

  const result = useRequest<SiteSearchResult>()
  const { run: runSearch } = result

  useEffect(() => {
    // 没关键词就不发请求：既省一次往返，也避免把「空搜索」显示成「无结果」。
    if (!q) return
    runSearch(() => searchSite(q, PAGE_SIZE))
  }, [q, runSearch])

  function submit() {
    const term = draft.trim()
    if (!term) {
      navigate(ROUTES.SEARCH)
      return
    }
    navigate(`${ROUTES.SEARCH}?q=${encodeURIComponent(term)}`, { replace: term === q })
  }

  /** 快捷入口不依赖接口，关键词一到就能算出来。 */
  const shortcuts = useMemo(() => {
    const term = q.toLowerCase()
    if (!term) return []
    const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'OWNER'
    return SHORTCUTS.filter((item) => {
      if (item.adminOnly && !isAdmin) return false
      return item.keys.some((key) => key.toLowerCase().includes(term) || term.includes(key.toLowerCase()))
    })
  }, [q, currentUser?.role])

  const total = result.data?.total ?? 0
  const groups = result.data?.groups ?? []
  const suggestions = result.data?.suggestions ?? []

  /** 首帧还没开始请求时 loading 为 false，用「有词但还没有数据」补上，避免闪一下空态。 */
  const initialLoading = result.loading || (q !== '' && !result.data && !result.error)
  const noResults = !!q && !result.loading && !result.error && !!result.data && total === 0 && shortcuts.length === 0

  const retry = () => runSearch(() => searchSite(q, PAGE_SIZE))

  return (
    <PageLayout variant="public">
      <div className="mx-auto max-w-3xl">
        <header className="mb-6">
          <p className="font-display text-[11px] tracking-[0.4em] text-text-muted">SEARCH</p>
          <h1 className="mt-2 flex items-center gap-2 font-display text-h3 text-indigo">
            <Seal text="索" />
            全站搜索
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-text-secondary">
            检索范围包括站内公告与文章、指南文档、社区帖子。支持中文、拼音全拼与首字母缩写，
            也可按分类名与标签检索。资源库与素材库体量较大，建议从对应栏目浏览。
          </p>
          <InkStroke className="mt-5" />
        </header>

        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
          className="mb-6 flex items-stretch gap-2"
        >
          <div className="relative flex-1">
            <SearchIcon
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              aria-label="搜索关键词"
              placeholder="输入关键词后按回车"
              className="cotton-input h-11 w-full pl-9 pr-3 text-body"
            />
          </div>
          <button type="submit" className="btn-ink h-11 shrink-0 px-5 text-sm">
            搜索
          </button>
        </form>

        {/* 未输入：给可浏览栏目，不伪造「热门搜索」这类数据。 */}
        {!q && (
          <div className="cotton-panel p-6">
            <h2 className="font-display text-base text-text-primary">输入关键词开始搜索</h2>
            <p className="mt-2 text-sm leading-relaxed text-text-secondary">
               请输入关键词后按回车或点击「搜索」。若未命中，可尝试缩短关键词、换用同义词，或按下方栏目浏览。
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {COLUMN_LINKS.map((item) => (
                <Link key={item.to} to={item.to} className="chip-ink">
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        )}

        {q && initialLoading && <LoadingState text={`正在检索「${q}」`} />}

        {q && !initialLoading && result.error && <ErrorState message="搜索暂时不可用" onRetry={retry} />}

        {/* 快捷入口独立于搜索结果：搜「邀请」时内容可能是 0，但这里应该能到页面 */}
        {q && shortcuts.length > 0 && (
          <section aria-labelledby="search-shortcut-heading" className="mb-8">
            <div className="mb-3 flex items-baseline justify-between gap-2 border-b border-rim pb-2">
              <h2 id="search-shortcut-heading" className="font-display text-base text-text-primary">
                站内入口
              </h2>
              <span className="text-xs text-text-muted">按功能名直达</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {shortcuts.map((item) => (
                <Link
                  key={`${item.to}-${item.label}`}
                  to={item.to}
                  className="group cotton-panel cotton-panel-hover flex flex-col gap-0.5 px-4 py-3
                    hover:border-indigo focus:outline-none focus-visible:ring-1 focus-visible:ring-ochre/60"
                >
                  <span className="flex items-center gap-2 font-display text-sm text-text-primary transition-colors group-hover:text-indigo">
                    {item.label}
                    {item.needsLogin && <span className="text-[11px] text-text-muted">需登录</span>}
                  </span>
                  <span className="text-xs text-text-muted">{item.desc}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* 分组结果：后端按 content / post 分发，前端按 scope 渲染 */}
        {q && !initialLoading && !result.error && groups.length > 0 && (
          <div className="space-y-8">
            {groups.map((group) => (
              <section key={group.scope} aria-labelledby={`search-${group.scope}-heading`}>
                <div className="mb-3 flex items-baseline justify-between gap-2 border-b border-rim pb-2">
                  <h2 id={`search-${group.scope}-heading`} className="font-display text-base text-text-primary">
                    {SCOPE_LABELS[group.scope] ?? group.scope}
                  </h2>
                  <span className="text-xs text-jade">共 {group.items.length} 条</span>
                </div>
                <ol className="space-y-3">
                  {group.items.map((item) => (
                    <li key={item.id}>{renderHit(item)}</li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        )}

        {/* 无结果：请求成功、没有命中、快捷入口也没有 */}
        {noResults && (
          <div className="cotton-panel p-6">
            <h2 className="font-display text-base text-text-primary">没有找到与「{q}」相关的内容</h2>
            <p className="mt-2 text-sm leading-relaxed text-text-secondary">
              未检索到包含该关键词的公开内容。可尝试缩短关键词、改用同义词，或通过下方栏目直接浏览。
              站内功能页面（如邀请码、考勤、白名单申请）请在登录后从个人中心进入。
            </p>
            {suggestions.length > 0 && (
              <div className="mt-4">
                <p className="text-xs text-text-muted">猜你想搜</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {suggestions.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => navigate(`${ROUTES.SEARCH}?q=${encodeURIComponent(term)}`)}
                      className="chip-ink"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="mt-5">
              <p className="text-xs text-text-muted">按栏目浏览</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {COLUMN_LINKS.map((item) => (
                  <Link key={item.to} to={item.to} className="chip-ink">
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </PageLayout>
  )
}

/** 一条结果。URL 由后端给，前端不猜 —— 内容和帖子的详情页路由不是一套。 */
function renderHit(item: SearchHit) {
  const title = textOf(item.title)
  const summary = textOf(item.summary)
  const url = textOf(item.url)
  const kind = textOf(item.kind)
  const type = textOf(item.type)

  if (!url) return null

  return (
    <Link
      to={url}
      className="group cotton-panel cotton-panel-hover block p-4 focus:outline-none
        focus-visible:ring-1 focus-visible:ring-ochre/60"
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        {kind === 'content' && type && (
          <span className="shrink-0 text-xs text-ochre">{CONTENT_TYPE_LABELS[type] ?? type}</span>
        )}
        {kind === 'guide' && item.categoryName && (
          <span className="shrink-0 text-xs text-ochre">{textOf(item.categoryName)}</span>
        )}
        {kind === 'post' && item.boardName && (
          <span className="shrink-0 text-xs text-ochre">{item.boardName}</span>
        )}
        <h3 className="font-display text-base text-text-primary transition-colors group-hover:text-indigo">
          {title || '无标题'}
        </h3>
      </div>
      {summary && <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">{clip(summary)}</p>}
      {kind === 'post' && item.tags && item.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {item.tags.slice(0, 4).map((tag) => (
            <span key={tag} className="text-[11px] text-text-muted">
              #{tag}
            </span>
          ))}
        </div>
      )}
    </Link>
  )
}
