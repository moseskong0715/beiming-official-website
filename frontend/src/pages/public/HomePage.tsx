/**
 * 官网首页 — 已发布绘卷使用全屏画卷与全站导航；以下是静态回退口径。
 *
 * 口径：
 *   · 首屏「北冥」几何居中（字距负右 margin 抵消偏移；朱砂小印绝对定位脱流，不参与行宽）；
 *   · 去掉全屏视差建筑大图与 bg-ink-900 压暗，改浅棉宣底 + InkWashBg 淡墨晕染；
 *     区块之间不加羽化模糊接缝（12-26 花蝉明令删除接缝 blur）；
 *   · 所有真实接口与调用参数、线路优先级、地址复制回退、状态三态分支文案、
 *     各区块空态文案全部保持原契约（HomePage.test.tsx 锁定）。
 */

import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { LoadingState } from '../../components/feedback/LoadingState'
import { PublicNav } from '../../components/layout/PublicNav'
import { WaterDropSidebar } from '../../components/layout/WaterDropSidebar'
import { AuthBook } from '../../components/auth/AuthBook'
import { EmptyState } from '../../components/feedback/EmptyState'
import { TimeDisplay } from '../../components/data-display/TimeDisplay'
import { Seal } from '../../components/common/Seal'
import { InkStroke } from '../../components/common/InkStroke'
import { InkWashBg } from '../../components/community/InkWashBg'
import { useRequest } from '../../hooks/useRequest'
import { useAuthStore } from '../../store/authStore'
import * as pub from '../../api/modules/public'
import { ROUTES } from '../../constants/routes'
import type { ServerStatusSummary, ContentSummary, GuideSummary, ResourceSummary, MemberSummary, ActivitySummary, ChangelogSummary } from '../../types/domain'
import type { PageResult } from '../../types/api'
import { useMemo } from 'react'
import { HomeStoryStage } from './homeStory/HomeStoryStage'
import { readHomeStory } from './homeStory/homeConfig'

// ═══════════════════════════════════════════════
// 纸墨区块通用小件
// ═══════════════════════════════════════════════

function SectionHeading({
  seal,
  title,
  subtitle,
  moreTo,
  moreLabel,
}: {
  seal: string
  title: string
  subtitle: string
  moreTo?: string
  moreLabel?: string
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="font-display text-caption tracking-[0.3em] text-text-muted">{subtitle}</p>
        <h2 className="mt-1 flex items-center gap-3 font-display text-h3 text-ink">
          <Seal text={seal} />
          {title}
        </h2>
      </div>
      {moreTo && moreLabel && (
        <Link
          to={moreTo}
          className="text-body text-indigo transition-colors hover:text-ink"
        >
          {moreLabel} →
        </Link>
      )}
    </div>
  )
}

/** 纸面分区容器：统一留白、不做满屏视差、不做羽化接缝 */
function PaperSection({ id, children }: { id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 py-10 first:pt-4 md:py-12">
      <div className="mx-auto w-full max-w-6xl px-6">{children}</div>
    </section>
  )
}

// ═══════════════════════════════════════════════
// Hero 首屏 —— 「北冥」几何居中
// ═══════════════════════════════════════════════

function HeroSection({ data }: { data: ServerStatusSummary | null }) {
  const [copied, setCopied] = useState(false)

  const lines = data?.lines ?? []
  /**
   * 首屏入口地址的选取顺序（2026-12-13 原契约不变）：
   *   1. 后台标了 `primary` 的那条；2. 当前在线的第一条；3. 列表第一条。
   */
  const primaryLine = lines.find((l) => l.primary)
  const address = (primaryLine ?? lines.find((l) => l.online) ?? lines[0])?.address ?? ''
  const online = data?.online ?? false

  const copyAddress = async () => {
    if (!address) return
    try {
      await navigator.clipboard.writeText(address)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      window.prompt('复制服务器地址', address)
    }
  }

  // 状态副行文案分支与线上完全一致（测试锁定）
  const statusLine = online
    ? `在线 · ${data?.playerCount ?? 0}/${data?.maxPlayers ?? 0} 人 · ${data?.version ?? ''}`
    : data?.statusKnown
      ? '当前离线'
      : data?.degradeReasons?.includes('NO_REACHABLE_TARGET')
        ? '无法确认状态 · 探测未连通'
        : '地址已公布 · 实时状态待采集'

  return (
    <section className="relative flex min-h-[92vh] flex-col items-center justify-center px-6 pb-16 pt-28 text-center">
      {/* 标题身后一团极淡的静态墨晕，让黑字落在纸上更沉稳（纯装饰，无模糊接缝） */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[26rem] w-[38rem] max-w-[92vw] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background: 'radial-gradient(closest-side, rgba(31,42,48,0.055), rgba(46,90,107,0.03) 55%, transparent 100%)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center">
        <p className="font-display text-caption tracking-[0.5em] text-text-secondary">北 冥 群 组 服</p>

        {/* 主标：flex + 字间 gap 只在两字之间留白（字外零余量），任何字号下几何中心严格居中；小朱砂印 absolute 脱流 */}
        <div className="relative mt-6 inline-block">
          <h1 className="flex items-center justify-center gap-[0.16em] font-calligraphy text-[5.5rem] leading-none text-ink sm:text-[7.5rem] md:text-[9rem]">
            <span>北</span>
            <span>冥</span>
          </h1>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-8 bottom-2 flex h-8 w-8 items-center justify-center rounded-sm bg-cinnabar font-display text-xs text-rice-50 shadow-sm sm:-right-11 sm:h-9 sm:w-9"
            style={{ transform: 'rotate(-5deg)' }}
          >
            印
          </span>
        </div>

        <p className="mt-6 font-display text-h4 font-medium tracking-[0.2em] text-text-secondary sm:text-h3">
          山水之间，自有江湖
        </p>

        <InkStroke className="mx-auto mt-8 w-40" />

        {/* 双 CTA 同高同内距一实一虚：有地址时主行动为复制进服地址，无地址时去状态页 */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          {address ? (
            <button
              type="button"
              onClick={copyAddress}
              className="btn-ink inline-flex h-12 min-w-[12rem] items-center justify-center px-6 text-body"
            >
              {copied ? '地址已复制' : '复制地址，加入服务器'}
            </button>
          ) : (
            <Link
              to={ROUTES.SERVER_STATUS}
              className="btn-ink inline-flex h-12 min-w-[12rem] items-center justify-center px-6 text-body"
            >
              查看服务器状态
            </Link>
          )}
          <Link
            to={ROUTES.GUIDES}
            className="btn-ink-ghost inline-flex h-12 min-w-[10rem] items-center justify-center rounded-md px-6 text-body"
          >
            新手入门
          </Link>
        </div>

        {/* 地址与实时状态小纸签：主纸棉宣，安静收在 CTA 下方，不与按钮抢焦点 */}
        {address && (
          <div className="cotton-panel mt-8 flex w-full max-w-md items-center gap-3 px-4 py-3 text-left">
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 ${online ? 'bg-indigo' : data?.statusKnown ? 'bg-cinnabar' : 'bg-ochre'}`}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-mono text-body text-ink">{address}</p>
              <p className="mt-0.5 text-xs text-text-muted">{statusLine}</p>
            </div>
            <button
              type="button"
              onClick={copyAddress}
              className="shrink-0 rounded-sm border border-rim px-2.5 py-1 text-xs text-text-secondary transition-colors hover:border-indigo hover:text-indigo"
            >
              {copied ? '已复制' : '复制地址'}
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

// ═══════════════════════════════════════════════
// 服务器状态 —— 纸卡 + 像素方格容量点缀
// ═══════════════════════════════════════════════

function StatusBlock({ data }: { data: ServerStatusSummary | null }) {

  // 像素为辅：20 格小方格按比例点亮，表示在线占比（文字给精确人数，不用方格冒充人数）
  const ratio = data?.online && data.maxPlayers > 0
    ? Math.min(1, Math.max(0, data.playerCount / data.maxPlayers))
    : 0
  const litCells = Math.round(ratio * 20)

  return (
    <PaperSection id="status">
      <SectionHeading
        seal="态"
        title="服务器状态"
        subtitle="SERVER STATUS"
        moreTo={ROUTES.SERVER_STATUS}
        moreLabel="状态详情"
      />
      <div className="cotton-panel p-6 sm:p-8">
        {!data && <LoadingState />}
        {data && (
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className={`inline-block h-3 w-3 ${data.online ? 'bg-jade' : data.statusKnown ? 'bg-cinnabar' : 'bg-ochre'}`}
                />
                <span className="font-display text-h3 text-ink">
                  {data.online ? '在线' : data.statusKnown ? '离线' : '暂无数据'}
                </span>
              </div>
              {data.online && (
                <>
                  <div className="border-l border-rim pl-6">
                    <p className="font-display text-h3 text-indigo">{data.playerCount}</p>
                    <p className="mt-1 text-caption text-text-muted">当前玩家（上限 {data.maxPlayers}）</p>
                  </div>
                  <div className="border-l border-rim pl-6">
                    <p className="font-display text-h4 text-text-primary">{data.version || '—'}</p>
                    <p className="mt-1 text-caption text-text-muted">游戏版本</p>
                  </div>
                </>
              )}
            </div>

            {/* 像素容量格：小面积几何注脚 */}
            {data.online && data.maxPlayers > 0 && (
              <div className="flex flex-col items-start gap-2 md:items-end">
                <div className="flex flex-wrap gap-1" aria-hidden="true">
                  {Array.from({ length: 20 }).map((_, i) => (
                    <span key={i} className={`pixel-cell ${i < litCells ? 'pixel-cell--on' : ''}`} />
                  ))}
                </div>
                <span className="text-xs text-text-muted">在线负载占比</span>
              </div>
            )}
          </div>
        )}
        {data?.online && data.motd && (
          <p className="mt-6 border-t border-rim pt-4 text-body text-text-secondary">「{data.motd}」</p>
        )}
      </div>
    </PaperSection>
  )
}

// ═══════════════════════════════════════════════
// 公告
// ═══════════════════════════════════════════════

function AnnounceBlock() {
  const { data, loading, run } = useRequest<PageResult<ContentSummary>>()

  useEffect(() => { run(() => pub.getContentItems({ pageSize: 4 })) }, [run])

  return (
    <PaperSection id="announce">
      <SectionHeading
        seal="文"
        title="公告"
        subtitle="ANNOUNCEMENTS"
        moreTo={ROUTES.ANNOUNCEMENTS}
        moreLabel="全部公告"
      />
      {loading && <LoadingState />}
      {!loading && !data?.items.length && <EmptyState text="暂无公告" />}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {data?.items.map((item) => (
          <Link
            key={item.contentId}
            to={`/announcements/${item.contentId}`}
            className="cotton-panel cotton-panel-hover group block p-4 sm:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="pixel-fangsheng" aria-hidden="true" />
              {item.publishedAt && (
                <span className="text-xs text-text-muted"><TimeDisplay iso={item.publishedAt} /></span>
              )}
            </div>
            <h3 className="mt-3 line-clamp-2 font-display text-h4 text-ink transition-colors group-hover:text-indigo">
              {item.title}
            </h3>
          </Link>
        ))}
      </div>
    </PaperSection>
  )
}

// ═══════════════════════════════════════════════
// 指南 + 资源
// ═══════════════════════════════════════════════

function GuidesResourcesBlock() {
  const { data: guides, loading: gLoading, run: gRun } = useRequest<PageResult<GuideSummary>>()
  const { data: resources, loading: rLoading, run: rRun } = useRequest<PageResult<ResourceSummary>>()

  useEffect(() => { gRun(() => pub.getGuides({ pageSize: 4 })) }, [gRun])
  useEffect(() => { rRun(() => pub.getResources({ pageSize: 4 })) }, [rRun])

  return (
    <PaperSection id="guides">
      <div className="grid grid-cols-1 gap-12 md:grid-cols-2">
        {/* 指南 */}
        <div>
          <SectionHeading seal="指" title="指南中心" subtitle="GUIDES" moreTo={ROUTES.GUIDES} moreLabel="指南目录" />
          {gLoading && <LoadingState />}
          {!gLoading && !guides?.items?.length && <EmptyState text="暂无指南" />}
          <div className="flex flex-col gap-2">
            {guides?.items.map((g) => (
              <Link
                key={g.guideId}
                to={`/guides/${g.guideId}`}
                className="group rounded-r-md border-l-2 border-indigo/25 bg-cotton-100/60 py-3 pl-4 pr-3 transition-colors hover:border-indigo hover:bg-cotton-100"
              >
                <span className="block text-body text-ink transition-colors group-hover:text-indigo">{g.title}</span>
                {g.category && <span className="mt-1 block text-caption text-text-muted">{g.category}</span>}
              </Link>
            ))}
          </div>
        </div>

        {/* 资源。id 必须留：未登录首页顶栏有「资源」这个 #resources 锚点 */}
        <div id="resources" className="scroll-mt-24">
          <SectionHeading seal="物" title="资源下载" subtitle="RESOURCES" moreTo={ROUTES.RESOURCES} moreLabel="进入资源库" />
          {rLoading && <LoadingState />}
          {!rLoading && !resources?.items?.length && <EmptyState text="暂无资源" />}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {resources?.items.map((r) => (
              <Link
                key={r.resourceId}
                to={`/resources/${r.resourceId}`}
                className="cotton-panel cotton-panel-hover group block p-4 text-center"
              >
                <p className="font-display text-body text-ink transition-colors group-hover:text-indigo">{r.title}</p>
                <p className="mt-1 text-caption text-text-muted">{r.category}</p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </PaperSection>
  )
}

// ═══════════════════════════════════════════════
// 成员展示
// ═══════════════════════════════════════════════

function MembersBlock() {
  const { data, loading, run } = useRequest<PageResult<MemberSummary>>()

  useEffect(() => { run(() => pub.getMembers({ pageSize: 8 })) }, [run])

  return (
    <PaperSection id="members">
      <SectionHeading seal="友" title="社区成员" subtitle="COMMUNITY MEMBERS" moreTo={ROUTES.MEMBERS} moreLabel="成员名录" />
      {loading && <LoadingState />}
      {!loading && !data?.items.length && <EmptyState text="暂无成员" />}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
        {data?.items.map((m) => (
          <Link
            key={m.memberId}
            to={`${ROUTES.MEMBERS}/${m.memberId}`}
            className="cotton-panel cotton-panel-hover flex flex-col items-center p-4 text-center"
          >
            <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border border-rim bg-surface-light">
              {m.avatarUrl ? (
                <img src={m.avatarUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
              ) : (
                <span className="font-display text-h4 text-indigo">{m.displayName[0]}</span>
              )}
            </div>
            <p className="mt-3 w-full truncate font-display text-caption text-ink">{m.displayName}</p>
            {m.minecraftName && <p className="w-full truncate text-xs text-indigo">{m.minecraftName}</p>}
          </Link>
        ))}
      </div>
    </PaperSection>
  )
}

// ═══════════════════════════════════════════════
// 活动 + 更新
// ═══════════════════════════════════════════════

function ActivityChangelogBlock() {
  const { data: activities, loading: aLoading, run: aRun } = useRequest<PageResult<ActivitySummary>>()
  const { data: changelogs, loading: cLoading, run: cRun } = useRequest<PageResult<ChangelogSummary>>()

  useEffect(() => { aRun(() => pub.getActivities({ pageSize: 3 })) }, [aRun])
  useEffect(() => { cRun(() => pub.getChangelogReleases({ pageSize: 3 })) }, [cRun])

  return (
    <PaperSection>
      <div className="cotton-sheet p-6 sm:p-8">
        <div className="grid grid-cols-1 gap-12 md:grid-cols-2">
          <div>
            <SectionHeading seal="聚" title="近期活动" subtitle="EVENTS" moreTo={ROUTES.ACTIVITIES} moreLabel="活动列表" />
            {aLoading && <LoadingState />}
            {!aLoading && !activities?.items?.length && <EmptyState text="暂无活动" />}
            <ul className="space-y-2">
              {activities?.items.map((a) => (
                <li key={a.activityId}>
                  <Link
                    to={`/activities/${a.activityId}`}
                    className="flex items-center justify-between gap-3 rounded-r-md border-l-2 border-indigo/25 py-2.5 pl-4 pr-3 transition-colors hover:border-indigo hover:bg-cotton-100"
                  >
                    <span className="truncate text-body text-text-secondary transition-colors hover:text-indigo">{a.title}</span>
                    {a.registrationOpen && <span className="shrink-0 text-caption text-jade">报名中</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <SectionHeading seal="版" title="版本更新" subtitle="CHANGELOG" moreTo={ROUTES.CHANGELOG} moreLabel="更新日志" />
            {cLoading && <LoadingState />}
            {!cLoading && !changelogs?.items?.length && <EmptyState text="暂无更新" />}
            <ul className="space-y-2">
              {changelogs?.items.map((c) => (
                <li key={c.releaseId}>
                  <Link
                    to={`/changelog/${c.releaseId}`}
                    className="flex items-center gap-3 rounded-r-md border-l-2 border-ochre/35 py-2.5 pl-4 pr-3 transition-colors hover:border-ochre hover:bg-cotton-100"
                  >
                    <span className="shrink-0 font-display text-body text-ochre">{c.versionName}</span>
                    <span className="truncate text-body text-text-secondary">{c.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-rim pt-6 text-center">
          <Link to={ROUTES.CALENDAR} className="font-display text-body text-indigo transition-colors hover:text-ochre">
            查看完整日程 →
          </Link>
        </div>
      </div>
    </PaperSection>
  )
}

// ═══════════════════════════════════════════════
// 页脚
// ═══════════════════════════════════════════════

function FooterBlock() {
  return (
    <footer className="relative z-10 border-t border-rim bg-cotton-200/50 py-12 text-center">
      <p className="mb-2 font-calligraphy text-h3 text-indigo">北冥</p>
      <p className="text-caption tracking-[0.2em] text-text-muted">BEIMING SERVER</p>
      <div className="mt-4 flex flex-wrap justify-center gap-6 text-caption text-text-secondary">
        <Link to={ROUTES.GUIDES} className="transition-colors hover:text-indigo">指南</Link>
        <Link to={ROUTES.BOARDS} className="transition-colors hover:text-indigo">社区</Link>
        <Link to={ROUTES.CHANGELOG} className="transition-colors hover:text-indigo">更新日志</Link>
      </div>
      <p className="mt-6 text-xs text-text-muted">© 2026 Beiming Server</p>
    </footer>
  )
}

// ═══════════════════════════════════════════════
// 首页
// ═══════════════════════════════════════════════

export function HomePage() {
  // 登录 / 注册是同一本活页册子的两页（花蝉 2026-11-28 定的）
  const [authOpen, setAuthOpen] = useState(false)
  const [authPage, setAuthPage] = useState<'login' | 'register'>('login')
  const openLogin = () => { setAuthPage('login'); setAuthOpen(true) }
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const { data: homeData, run: loadHome } = useRequest<unknown>()
  const { data: serverData, run: loadServer } = useRequest<ServerStatusSummary>()
  const [copiedAddress, setCopiedAddress] = useState(false)
  const copyTimer = useRef<number | undefined>(undefined)
  const [resolved, setResolved] = useState(false)

  useEffect(() => {
    let alive = true
    void loadHome(() => pub.getHome()).then(() => { if (alive) setResolved(true) })
    loadServer(() => pub.getServerOverview())
    return () => { alive = false; window.clearTimeout(copyTimer.current) }
  }, [loadHome, loadServer])

  const story = useMemo(() => {
    if (!homeData || typeof homeData !== 'object') return null
    const envelope = homeData as { data?: unknown }
    return readHomeStory(envelope.data ?? homeData)
  }, [homeData])
  const lines = serverData?.lines.filter((item) => item.address?.trim()) ?? []
  const address = (lines.find((item) => item.primary) ?? lines.find((item) => item.online) ?? lines[0])?.address
  const copyStoryAddress = async () => {
    if (!address) return
    try {
      await navigator.clipboard.writeText(address)
      setCopiedAddress(true)
      window.clearTimeout(copyTimer.current)
      copyTimer.current = window.setTimeout(() => setCopiedAddress(false), 1800)
    } catch {
      window.prompt('复制服务器地址', address)
    }
  }

  if (story) return (
    <div className="paper-light bm-home">
      <a href="#main-content" className="skip-link">跳到主内容</a>
      <PublicNav />
      <main id="main-content" tabIndex={-1}>
        <HomeStoryStage story={story} server={serverData} address={address} copied={copiedAddress} onCopyAddress={copyStoryAddress} />
      </main>
    </div>
  )

  return (
    <div className="paper-light relative min-h-screen bg-[#F1F0EB] text-text-primary">
      {/* 淡墨宣纸底（z-0，fixed），内容与顶栏在 z-10 之上 */}
      <InkWashBg />

      {/* 首页不走 AppShell，跳过链接单独挂一份 */}
      <a href="#main-content" className="skip-link">跳到主内容</a>

      {isAuthenticated ? (
        <>
          <PublicNav sticky />
          <WaterDropSidebar />
        </>
      ) : (
        <nav className="fixed inset-x-0 top-0 z-50 flex h-16 items-center justify-between border-b border-ink/10 bg-cotton-100/85 px-6 backdrop-blur-md">
          <Link to={ROUTES.HOME} className="flex items-center gap-2 font-display text-h4 text-ink">
            <span aria-hidden="true" className="pixel-seal-dot" />
            北冥
          </Link>
          <div className="flex flex-wrap items-center gap-4 text-caption font-body text-text-secondary sm:gap-6">
            <div className="hidden items-center gap-6 md:flex">
              <a href="#status" className="transition-colors hover:text-indigo">状态</a>
              <a href="#announce" className="transition-colors hover:text-indigo">公告</a>
              <a href="#guides" className="transition-colors hover:text-indigo">指南</a>
              <a href="#resources" className="transition-colors hover:text-indigo">资源</a>
              <a href="#members" className="transition-colors hover:text-indigo">成员</a>
            </div>
            <button
              type="button"
              onClick={openLogin}
              className="rounded-md border border-indigo/45 px-3.5 py-1.5 font-medium text-indigo transition-colors hover:bg-indigo hover:text-rice-50"
            >
              登录
            </button>
          </div>
        </nav>
      )}

      <AuthBook
        open={authOpen}
        page={authPage}
        onClose={() => setAuthOpen(false)}
        onSwitchToPage={setAuthPage}
      />

      <main id="main-content" tabIndex={-1} className="relative z-10">
        <HeroSection data={serverData} />
        {resolved && <>
        <div className="mx-auto max-w-6xl px-6">
          <div className="h-px w-full bg-[color:var(--guide-rule)]" />
        </div>
        <StatusBlock data={serverData} />
        <AnnounceBlock />
        <GuidesResourcesBlock />
        <MembersBlock />
        <ActivityChangelogBlock />
        </>}
      </main>
      {resolved && <FooterBlock />}
    </div>
  )
}
