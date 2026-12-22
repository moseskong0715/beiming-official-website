/**
 * 资源库左侧栏 — 照北冥云盘 `AppShell.vue` 的 `.side` 做：展开 232 / 收起 78。
 *
 * 2026-12-22 花蝉：「之前做的北冥云盘的交互都没了」「左侧栏字体做扁了」。
 * 这两句是一件事的两半：上一版把云盘那套「一套 DOM、按宽度原位变形」的写法丢了，
 * 折成 Tailwind 的十几个类，字号压到 14px、行盒写死 40px，看起来就是「扁」。
 * 这一版按云盘的实测值重排：
 *
 *   品牌行  17.5px / 700 / letter-spacing -0.1px / 下方留 20px（云盘 `.side-brand`）
 *   导航项  15px、padding 11px 12px、展开态左内边距 22px、圆角 8、项间 gap 4
 *   收起条  78px、内边距 8px、图标 42px 高居中
 *
 * 收起/展开用**宽高过渡**而不是 transform：transform 不改布局盒，主区不会让位，
 * 收起后内容会压在图标条底下（云盘 `.side` 的注释里就写着这条）。
 *
 * 收起态用 fixed 浮层补文字：侧栏自己是 overflow-hidden，绝对定位的气泡伸出去就被裁。
 */

import { Fragment, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  LayoutGrid, Box, Layers, Sun, Map, FileText, Image as ImageIcon,
  ChevronLeft, ChevronRight,
} from 'lucide-react'
import { ROUTES } from '../../constants/routes'
import { img } from '../../constants/images'
import { cn } from '../../utils/cn'

/** 左栏入口。顺序照云盘：主目录在前，分类在后，素材库隔一段。 */
const RAIL: Array<{
  label: string
  to: string
  icon: typeof LayoutGrid
  match: (path: string, search: string) => boolean
}> = [
  { label: '资源库', to: ROUTES.RESOURCES, icon: LayoutGrid, match: (p, s) => p === ROUTES.RESOURCES && !s.includes('type=') },
  { label: '客户端整合', to: `${ROUTES.RESOURCES}?type=CLIENT_PACK`, icon: Box, match: (p, s) => p === ROUTES.RESOURCES && s.includes('type=CLIENT_PACK') },
  { label: '资源包', to: `${ROUTES.RESOURCES}?type=RESOURCE_PACK`, icon: Layers, match: (p, s) => p === ROUTES.RESOURCES && s.includes('type=RESOURCE_PACK') },
  { label: '光影包', to: `${ROUTES.RESOURCES}?type=SHADER_PACK`, icon: Sun, match: (p, s) => p === ROUTES.RESOURCES && s.includes('type=SHADER_PACK') },
  { label: '地图存档', to: `${ROUTES.RESOURCES}?type=MAP_FILE`, icon: Map, match: (p, s) => p === ROUTES.RESOURCES && s.includes('type=MAP_FILE') },
  { label: '规则文档', to: `${ROUTES.RESOURCES}?type=RULE_DOCUMENT`, icon: FileText, match: (p, s) => p === ROUTES.RESOURCES && s.includes('type=RULE_DOCUMENT') },
  { label: '素材库', to: ROUTES.MATERIALS, icon: ImageIcon, match: (p) => p.startsWith(ROUTES.MATERIALS) },
]

interface Tip {
  label: string
  top: number
  left: number
}

interface LibrarySideProps {
  collapsed: boolean
  onToggle: () => void
}

export function LibrarySide({ collapsed, onToggle }: LibrarySideProps) {
  const { pathname, search } = useLocation()
  const [tip, setTip] = useState<Tip | null>(null)

  const showTip = (el: HTMLElement, label: string) => {
    if (!collapsed) return
    const rect = el.getBoundingClientRect()
    setTip({ label, top: rect.top + rect.height / 2, left: rect.right + 10 })
  }

  /** 导航项两种形态共用一份渲染，避免「收起态」和「展开态」各写一遍走偏。 */
  const item = (entry: (typeof RAIL)[number], mini: boolean) => {
    const { label, to, icon: Icon, match } = entry
    const active = match(pathname, search)
    return (
      <Link
        key={to}
        to={to}
        aria-label={label}
        aria-current={active ? 'page' : undefined}
        onMouseEnter={(event) => showTip(event.currentTarget, label)}
        onMouseLeave={() => setTip(null)}
        onFocus={(event) => showTip(event.currentTarget, label)}
        onBlur={() => setTip(null)}
        className={cn(
          'group/nav flex items-center rounded-[8px] transition-[background-color,color] duration-150',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo',
          mini
            ? 'h-[42px] w-full justify-center'
            : 'gap-2.5 py-[11px] pl-[22px] pr-3 text-[15px] leading-[22px]',
          active
            ? 'bg-indigo/10 font-semibold text-indigo'
            : 'text-text-secondary hover:bg-ink/10 hover:text-text-primary',
        )}
      >
        <Icon
          size={mini ? 20 : 18}
          strokeWidth={1.85}
          className="shrink-0 transition-transform duration-150 group-hover/nav:scale-[1.06]"
        />
        {!mini && <span className="truncate">{label}</span>}
      </Link>
    )
  }

  return (
    <aside
      data-library-side
      data-collapsed={collapsed ? 'true' : 'false'}
      aria-label="资源库侧栏"
      className={cn(
        'library-side flex shrink-0 flex-col overflow-hidden border-r border-rim',
        'transition-[width,padding] duration-300 ease-[cubic-bezier(.32,.72,.28,1)]',
        collapsed ? 'w-[78px] px-2 pt-[18px] pb-4' : 'w-[232px] px-3.5 pt-[18px] pb-4',
      )}
    >
      {collapsed ? (
        <div className="flex h-full min-h-0 flex-col items-stretch gap-3.5">
          <button
            type="button"
            onClick={onToggle}
            aria-label="展开侧栏"
            title="展开侧栏"
            className="mini-brand mx-auto h-[34px] w-[34px] shrink-0 overflow-hidden rounded-full transition-transform duration-200 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
          >
            <img src={img('logo')} alt="" className="h-full w-full rounded-full object-cover" />
          </button>

          <nav className="flex w-full flex-col gap-1" aria-label="资源库导航">
            {RAIL.map((entry) => (
              <Fragment key={entry.to}>
                {entry.label === '素材库' && <div className="my-1.5 h-px bg-rim" aria-hidden />}
                {item(entry, true)}
              </Fragment>
            ))}
          </nav>

          <div
            className="min-h-6 flex-1 cursor-pointer rounded-[10px] transition-colors duration-200 hover:bg-ink/10"
            title="展开侧栏"
            onClick={onToggle}
          />

          <button
            type="button"
            onClick={onToggle}
            aria-label="展开侧栏"
            className="mx-auto grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[7px] border border-transparent text-text-muted transition-colors duration-150 hover:border-rim hover:bg-ink/10 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      ) : (
        <div className="flex h-full min-h-0 flex-col">
          <div className="flex items-center gap-2.5 px-1.5 pb-5">
            <Link
              to={ROUTES.RESOURCES}
              className="block h-[30px] w-[30px] shrink-0 overflow-hidden rounded-full"
              aria-label="北冥资源库"
            >
              <img src={img('logo')} alt="" className="h-full w-full object-cover" />
            </Link>
            <span className="min-w-0 flex-1 truncate font-display text-[17.5px] font-bold tracking-[-0.1px] text-text-primary">
              北冥资源库
            </span>
            <button
              type="button"
              onClick={onToggle}
              aria-label="收起侧栏"
              aria-expanded
              title="收起侧栏"
              className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[7px] border border-transparent text-text-muted transition-colors duration-150 hover:border-rim hover:bg-ink/10 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
            >
              <ChevronLeft size={15} />
            </button>
          </div>

          <nav className="flex flex-col gap-1" aria-label="资源库导航">
            {RAIL.map((entry) => (
              <Fragment key={entry.to}>
                {entry.label === '素材库' && <div className="my-2 h-px bg-rim" aria-hidden />}
                {item(entry, false)}
              </Fragment>
            ))}
          </nav>

          {/* 展开态的空白也是可点的：点一下就收起。没有这块时收起只能靠顶上那个小箭头，
              空白处点了没反应显得呆（云盘 `.side-gap` 的理由）。 */}
          <div
            className="min-h-6 flex-1 cursor-pointer rounded-[10px] transition-colors duration-200 hover:bg-ink/10"
            title="收起侧栏"
            onClick={onToggle}
          />
        </div>
      )}

      {collapsed && tip && (
        <div
          role="tooltip"
          className="pointer-events-none fixed z-[60] whitespace-nowrap rounded-md border border-rim bg-surface-elevated px-2.5 py-1 text-xs text-text-primary"
          style={{ top: tip.top, left: tip.left, transform: 'translateY(-50%)' }}
        >
          {tip.label}
        </div>
      )}
    </aside>
  )
}
