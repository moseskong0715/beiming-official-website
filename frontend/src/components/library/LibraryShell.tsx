/**
 * 资源库外壳 — 照北冥云盘「我的文件」的骨架排：左侧可收起侧栏 / 顶栏面包屑 /
 * 中间主区整幅铺满到窗口底。
 *
 * 2026-12-22 花蝉定调：资源库页面就是一个完整的云盘，要从顶栏下沿开始
 * 整幅铺满（左右贴边、没有站内版心、没有外框线、没有 SiteFooter、没有水滴侧栏）。
 * 所以这一版壳不再自己画「库的一段」，而是页面级全幅壳：AppShell 对
 * /resources、/materials 两条列表路由走 library 分支，main 让出 max-w-7xl 版心，
 * 由这里画「左侧栏 + 中间主区」。
 *
 * 配色不写死 hex，全部走现成 token：
 *   侧栏 = bg-surface-dark（纸面 rice-200 #E2DCD0 / 深色 #1A1A1A）
 *   主区 = bg-surface（纸面 rice-100 #EFEBE2 / 深色 #2D2D2D），比旧的
 *          bg-surface-light（纸面 rice-50 #F8F7F3）深一档、比侧栏浅一档
 *   卡片行 / 缩略图卡 = bg-surface-light（纸面 rice-50 / 深色 #3D3D3D）
 *   纸面主题下侧栏的颗粒 + 淡墨晕写在 index.css 的 .library-side，和官网
 *   .paper-light 顶栏的材质同一套，不写死白底。
 *
 * 不用 shadow-1 / shadow-2 这组类：它们在编译期把深色主题的纯黑投影写死了，
 * `.paper-light` 的覆盖追不到类上，纸面上会发脏（2026-12-09 社区帖卡踩过）。
 * 层次一律靠 border-rim 撑。
 *
 * 底部状态栏（「共 N 项 / 空白处拖动可框选」）已整块删除，列表为空也不显示底条。
 */

import { Fragment, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  LayoutGrid, Box, Layers, Sun, Map, FileText, Image as ImageIcon,
  ChevronLeft, ChevronRight,
} from 'lucide-react'
import { ROUTES } from '../../constants/routes'
import { img } from '../../constants/images'
import { cn } from '../../utils/cn'

/** 左栏入口。顺序照云盘：主目录在前，分类在后，素材库隔一段。 */
const RAIL: Array<{ label: string; to: string; icon: typeof LayoutGrid; match: (path: string, search: string) => boolean }> = [
  { label: '资源库', to: ROUTES.RESOURCES, icon: LayoutGrid, match: (p, s) => p === ROUTES.RESOURCES && !s.includes('type=') },
  { label: '客户端整合', to: `${ROUTES.RESOURCES}?type=CLIENT_PACK`, icon: Box, match: (p, s) => p === ROUTES.RESOURCES && s.includes('type=CLIENT_PACK') },
  { label: '资源包', to: `${ROUTES.RESOURCES}?type=RESOURCE_PACK`, icon: Layers, match: (p, s) => p === ROUTES.RESOURCES && s.includes('type=RESOURCE_PACK') },
  { label: '光影包', to: `${ROUTES.RESOURCES}?type=SHADER_PACK`, icon: Sun, match: (p, s) => p === ROUTES.RESOURCES && s.includes('type=SHADER_PACK') },
  { label: '地图存档', to: `${ROUTES.RESOURCES}?type=MAP_FILE`, icon: Map, match: (p, s) => p === ROUTES.RESOURCES && s.includes('type=MAP_FILE') },
  { label: '规则文档', to: `${ROUTES.RESOURCES}?type=RULE_DOCUMENT`, icon: FileText, match: (p, s) => p === ROUTES.RESOURCES && s.includes('type=RULE_DOCUMENT') },
  { label: '素材库', to: ROUTES.MATERIALS, icon: ImageIcon, match: (p) => p.startsWith(ROUTES.MATERIALS) },
]

interface LibraryShellProps {
  /** 面包屑，最后一项是当前页 */
  trail: string[]
  /** 顶栏右侧按钮 / 计数 */
  actions?: ReactNode
  /** 列表上方的搜索与筛选条 */
  bar?: ReactNode
  children: ReactNode
}

/** 收起态的悬停提示（fixed 浮层：侧栏 overflow-hidden 会裁掉绝对定位的气泡） */
interface RailTip {
  label: string
  top: number
  left: number
}

export function LibraryShell({ trail, actions, bar, children }: LibraryShellProps) {
  const { pathname, search } = useLocation()
  const [collapsed, setCollapsed] = useState(false)
  const [tip, setTip] = useState<RailTip | null>(null)

  const showTip = (el: HTMLElement, label: string) => {
    if (!collapsed) return
    const rect = el.getBoundingClientRect()
    setTip({ label, top: rect.top + rect.height / 2, left: rect.right + 10 })
  }

  return (
    <div data-library-shell className="flex min-h-0 w-full flex-1">
      {/* 左侧栏：展开 232px，收起 78px 图标条。过渡做在 width 上，不用 transform ——
          transform 不改变布局盒子，主区不会跟着让位，收起后内容会压在图标条底下。 */}
      <aside
        className={cn(
          'library-side flex shrink-0 flex-col overflow-hidden border-r border-rim px-3 py-4',
          'transition-[width] duration-200 ease-out',
          collapsed ? 'w-[78px]' : 'w-[232px]',
        )}
        data-collapsed={collapsed ? 'true' : 'false'}
        aria-label="资源库侧栏"
      >
        <div className={cn('flex items-center gap-2.5 pb-4', collapsed ? 'flex-col' : 'px-1')}>
          <Link
            to={ROUTES.RESOURCES}
            className="block h-8 w-8 shrink-0 overflow-hidden rounded-[10px] border border-rim"
            aria-label="北冥资源库"
          >
            <img src={img('logo')} alt="" className="h-full w-full object-cover" />
          </Link>
          {!collapsed && (
            <span className="min-w-0 flex-1 truncate font-display text-body font-semibold text-text-primary">
              北冥资源库
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              setTip(null)
              setCollapsed((value) => !value)
            }}
            aria-label={collapsed ? '展开侧栏' : '收起侧栏'}
            aria-expanded={!collapsed}
            title={collapsed ? '展开侧栏' : '收起侧栏'}
            className={cn(
              'grid h-7 w-7 shrink-0 place-items-center rounded-[7px] border border-transparent text-text-muted',
              'transition-colors hover:border-rim hover:bg-ink/10 hover:text-text-primary',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo',
            )}
          >
            {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
        </div>

        <nav className="flex flex-col gap-1" aria-label="资源库导航">
          {RAIL.map(({ label, to, icon: Icon, match }) => {
            const active = match(pathname, search)
            return (
              <Fragment key={to}>
                {label === '素材库' && <div className="my-2 h-px bg-rim" aria-hidden />}
                <Link
                  to={to}
                  aria-label={label}
                  aria-current={active ? 'page' : undefined}
                  onMouseEnter={(event) => showTip(event.currentTarget, label)}
                  onMouseLeave={() => setTip(null)}
                  onFocus={(event) => showTip(event.currentTarget, label)}
                  onBlur={() => setTip(null)}
                  className={cn(
                    'relative flex items-center gap-2.5 rounded-[10px] py-2.5 text-sm transition-colors',
                    collapsed ? 'justify-center px-0' : 'px-3',
                    active
                      ? 'bg-indigo/10 font-medium text-indigo'
                      : 'text-text-secondary hover:bg-ink/10 hover:text-text-primary',
                  )}
                >
                  <Icon size={18} strokeWidth={1.7} className="shrink-0" />
                  {!collapsed && <span className="truncate">{label}</span>}
                </Link>
              </Fragment>
            )
          })}
        </nav>
      </aside>

      {/* 中间主区：比侧栏浅一档的 bg-surface，整列铺到窗口底、内容自己内滚 */}
      <div data-library-content className="flex min-w-0 flex-1 flex-col overflow-y-auto bg-surface">
        {/* 顶栏：面包屑 + 操作，主区同色，靠底边一道淡墨线分隔 */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-rim px-5 py-3 md:px-6">
          <nav aria-label="当前位置" className="flex min-w-0 items-center gap-2 text-sm">
            {trail.map((crumb, index) => {
              const last = index === trail.length - 1
              return (
                <span key={`${crumb}-${index}`} className="flex items-center gap-2">
                  {index > 0 && <span className="text-text-muted/50">/</span>}
                  <span className={last ? 'font-medium text-text-primary' : 'text-text-muted'}>
                    {crumb}
                  </span>
                </span>
              )
            })}
          </nav>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>

        {bar && <div className="px-5 pt-3 md:px-6">{bar}</div>}

        <div className="min-w-0 flex-1 px-5 pt-2 pb-6 md:px-6">{children}</div>
      </div>

      {collapsed && tip && (
        <div
          role="tooltip"
          className="pointer-events-none fixed z-[60] whitespace-nowrap rounded-md border border-rim bg-surface-elevated px-2.5 py-1 text-xs text-text-primary"
          style={{ top: tip.top, left: tip.left, transform: 'translateY(-50%)' }}
        >
          {tip.label}
        </div>
      )}
    </div>
  )
}
