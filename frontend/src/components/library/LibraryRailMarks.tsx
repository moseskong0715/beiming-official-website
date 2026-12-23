/**
 * 资源库抽屉里的「下载记录 / 收藏」两段 —— 照北冥云盘 `SideRail.vue` 的
 * `.rail-section` 做：默认折叠、右侧一个计数徽章、点标题展开。
 *
 * 为什么抽成单独一件：`LibraryRail` 已经有 300+ 行（收起/展开的过渡逻辑很密），
 * 两段都是「拉一次接口 + 列表 + 计数」，塞进去会把它拖成一坨。这里只管这两段。
 *
 * 硬口径（2026-12-23 定，见 docs/api-reference.md）：
 *   · 未登录不请求接口，只显示「登录后可查看」——不给 401 制造噪声；
 *   · 收藏列表只含当前仍公开可见的资源，因此「收藏了却不在列表里」是正常现象；
 *   · 接口失败就静默降级成空态，不弹错、不阻塞抽屉其它部分。
 */

import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Clock3, Star } from 'lucide-react'
import { ROUTES } from '../../constants/routes'
import { useCurrentUser } from '../../hooks/useCurrentUser'
import { cn } from '../../utils/cn'
import {
  getMyDownloads,
  getMyFavorites,
  type MyDownloadRecord,
  type MyFavorite,
} from '../../api/modules/resourceMarks'

/** 「3 分钟前 / 昨天」——抽屉里地方窄，写相对时间比写完整日期省一行。 */
function relativeTime(iso: string | null): string {
  if (!iso) return ''
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return ''
  const diff = Date.now() - then
  const minute = 60_000
  const hour = 60 * minute
  const day = 24 * hour
  if (diff < minute) return '刚刚'
  if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`
  if (diff < day) return `${Math.floor(diff / hour)} 小时前`
  if (diff < 30 * day) return `${Math.floor(diff / day)} 天前`
  return new Date(iso).toLocaleDateString('zh-CN')
}

interface SectionProps {
  title: string
  icon: typeof Star
  count: number
  empty: string
  hint?: string
  children: React.ReactNode
}

function RailSection({ title, icon: Icon, count, empty, hint, children }: SectionProps) {
  const [open, setOpen] = useState(false)
  return (
    <section className="border-t border-rim first:border-t-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className={cn(
          'flex w-full items-center gap-2 rounded-[8px] px-1.5 py-2 text-left',
          'text-[12.5px] font-medium text-text-secondary transition-colors hover:text-text-primary',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo',
        )}
      >
        <ChevronRight
          size={13}
          strokeWidth={2}
          className={cn('shrink-0 text-text-muted transition-transform duration-200', open && 'rotate-90')}
          aria-hidden
        />
        <Icon size={14} strokeWidth={1.8} className="shrink-0 text-text-muted" aria-hidden />
        <span className="min-w-0 flex-1 truncate">{title}</span>
        {count > 0 && (
          <span className="shrink-0 rounded-full bg-ink/10 px-1.5 py-0.5 text-[10.5px] tabular-nums text-text-muted">
            {count}
          </span>
        )}
      </button>
      {open && (
        <div className="pb-2 pl-3.5 pr-1">
          {count === 0 ? (
            <p className="py-1.5 text-[11.5px] leading-relaxed text-text-muted">{empty}</p>
          ) : (
            <ul className="flex flex-col gap-0.5">{children}</ul>
          )}
          {hint && count > 0 && (
            <p className="mt-1 text-[10.5px] leading-relaxed text-text-muted/80">{hint}</p>
          )}
        </div>
      )}
    </section>
  )
}

export function LibraryRailMarks({ active = true }: { active?: boolean }) {
  const user = useCurrentUser()
  const [downloads, setDownloads] = useState<MyDownloadRecord[]>([])
  const [downloadsTotal, setDownloadsTotal] = useState(0)
  const [favorites, setFavorites] = useState<MyFavorite[]>([])
  const [favoritesTotal, setFavoritesTotal] = useState(0)
  const [loaded, setLoaded] = useState(false)

  const load = useCallback(() => {
    if (!active) return
    if (!user) {
      setDownloads([])
      setDownloadsTotal(0)
      setFavorites([])
      setFavoritesTotal(0)
      setLoaded(true)
      return
    }
    let alive = true
    // 两段各自独立降级：收藏接口挂了不该把下载记录一起清空。
    getMyDownloads(10)
      .then((page) => {
        if (!alive) return
        setDownloads(page.items ?? [])
        setDownloadsTotal(page.total ?? 0)
      })
      .catch(() => { if (alive) { setDownloads([]); setDownloadsTotal(0) } })
      .finally(() => { if (alive) setLoaded(true) })
    getMyFavorites(10)
      .then((page) => {
        if (!alive) return
        setFavorites(page.items ?? [])
        setFavoritesTotal(page.total ?? 0)
      })
      .catch(() => { if (alive) { setFavorites([]); setFavoritesTotal(0) } })
    return () => { alive = false }
  }, [user, active])

  useEffect(() => load(), [load])

  if (!user) {
    return (
      <div className="border-t border-rim px-1.5 py-2.5">
        <p className="text-[11.5px] leading-relaxed text-text-muted">
          登录后可查看下载记录与收藏。
        </p>
      </div>
    )
  }

  return (
    <div className="mt-1" aria-label="我的下载记录与收藏">
      <RailSection
        title="下载记录"
        icon={Clock3}
        count={loaded ? downloadsTotal : 0}
        empty="还没有下载过文件"
      >
        {downloads.map((record) => (
          <li key={record.ticketId}>
            {record.resourceSlug ? (
              <Link
                to={ROUTES.RESOURCE_DETAIL.replace(':id', record.resourceId)}
                className="block truncate rounded-[7px] px-1.5 py-1 text-[11.5px] text-text-secondary transition-colors hover:bg-ink/10 hover:text-text-primary"
                title={record.resourceTitle ?? record.resourceId}
              >
                {record.resourceTitle ?? record.resourceId}
              </Link>
            ) : (
              // 资源已删除：历史记录留着，但点不进去了。
              <span className="block truncate px-1.5 py-1 text-[11.5px] text-text-muted" title="资源已不存在">
                {record.resourceId}
              </span>
            )}
            <div className="px-1.5 pb-0.5 text-[10px] text-text-muted">
              {record.versionName ?? record.versionId} · {relativeTime(record.createdAt)}
              {record.result !== 'SUCCESS' && (
                <span className="ml-1 text-ochre">{record.result === 'DEGRADED' ? '降级' : '失败'}</span>
              )}
            </div>
          </li>
        ))}
      </RailSection>

      <RailSection
        title="我的收藏"
        icon={Star}
        count={loaded ? favoritesTotal : 0}
        empty="还没有收藏文件"
        hint={favoritesTotal > 0 ? '只列出当前仍公开的资源' : undefined}
      >
        {favorites.map((item) => (
          <li key={item.resourceId}>
            <Link
              to={ROUTES.RESOURCE_DETAIL.replace(':id', item.resourceId)}
              className="block truncate rounded-[7px] px-1.5 py-1 text-[11.5px] text-text-secondary transition-colors hover:bg-ink/10 hover:text-text-primary"
              title={item.title}
            >
              {item.title}
            </Link>
            <div className="px-1.5 pb-0.5 text-[10px] text-text-muted">
              收藏于 {relativeTime(item.favoritedAt)}
            </div>
          </li>
        ))}
      </RailSection>
    </div>
  )
}
