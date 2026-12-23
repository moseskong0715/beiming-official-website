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
  /** 桌面折叠态：232 展开 ↔ 78 图标条 */
  collapsed: boolean
  onToggle: () => void
  /** 窄屏抽屉是否拉出。桌面不看这个（侧栏常驻）。 */
  mobileOpen: boolean
  /** 窄屏点导航项后收起 */
  onNavigate: () => void
}

export function LibrarySide({ collapsed, onToggle, mobileOpen, onNavigate }: LibrarySideProps) {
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
        onClick={onNavigate}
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
      // 窄屏是浮层抽屉（盖在正文上），给 dialog 语义；桌面是常驻列，不是对话框。
      // mobileOpen 只在窄屏会被置真，所以用它当开关就够了，不用再查断点。
      role={mobileOpen ? 'dialog' : undefined}
      aria-modal={mobileOpen ? true : undefined}
      className={cn(
        'library-side flex shrink-0 flex-col overflow-hidden border-r border-rim',
        // 桌面：宽度过渡（232 ↔ 78），不用 transform——transform 不改布局盒，主区不让位。
        'lg:static lg:translate-x-0 lg:transition-[width,padding] lg:duration-300 lg:ease-[cubic-bezier(.32,.72,.28,1)]',
        collapsed ? 'lg:w-[78px] lg:px-2 lg:pt-[18px] lg:pb-4' : 'lg:w-[232px] lg:px-3.5 lg:pt-[18px] lg:pb-4',
        // 窄屏：覆盖式抽屉，宽度固定 232（不跟桌面 collapsed 走），靠位移进出。
        // 判据是实测的：375 宽下 232 常驻会让正文只剩 143px，表格 303px 横溢。
        // 这里用 transform 是对的——它本来就不该影响正文宽度。
        'max-lg:absolute max-lg:top-0 max-lg:bottom-0 max-lg:left-0 max-lg:z-40',
        'max-lg:w-[232px] max-lg:px-3.5 max-lg:pt-[18px] max-lg:pb-4 max-lg:transition-transform max-lg:duration-300 max-lg:ease-[cubic-bezier(.32,.72,.28,1)]',
        mobileOpen ? 'max-lg:translate-x-0' : 'max-lg:-translate-x-full',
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
          {/* 左内距与导航项一致（pl-[22px]）：品牌 logo 的左沿落在和导航图标同一条竖线上。
              之前是 px-1.5（6px），logo 在 x20、导航图标在 x36，差 16px，肉眼能看出错位
              （2026-12-23 视觉评审点名「左基线不齐」）。 */}
          <div className="flex items-center gap-2.5 pl-[22px] pr-1 pb-4">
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
              aria-expanded={!collapsed}
              title="收起侧栏"
              className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[7px] border border-transparent text-text-muted transition-colors duration-150 hover:border-rim hover:bg-ink/10 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
            >
              <ChevronLeft size={15} />
            </button>
          </div>

          {/* 品牌行与导航之间一道淡墨线：两者都是 15px 级的信息块，
              只靠留白会黏成一块（视觉评审：「品牌行和导航没有分隔」）。 */}
          <div className="mb-3 h-px bg-rim" aria-hidden />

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
