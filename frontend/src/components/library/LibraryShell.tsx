/**
 * 资源库外壳 — 照北冥云盘「我的文件」的骨架排：左 64px 图标栏 / 顶栏面包屑 /
 * 卡片式表格 / 底部状态栏 / 右侧信息栏。
 *
 * 配色不写死 hex，全部走现成 token：
 *   外框（左栏 / 顶栏 / 底栏 / 右栏）= bg-surface-dark
 *   中间主区 = bg-surface-light
 *   深色主题这对值是 #1A1A1A / #3D3D3D，纸面主题是 #E2DCD0 / #F8F7F3，
 *   两种皮都自动满足「外框深一档、中间浅一档」，不需要第二套色表。
 *
 * 不用 shadow-1 / shadow-2 这组类：它们在编译期把深色主题的纯黑投影写死了，
 * `.paper-light` 的覆盖追不到类上，纸面上会发脏（2026-12-09 社区帖卡踩过）。
 * 层次一律靠 border-rim 撑。
 *
 * 为什么不复用 AppShell 的壳：云盘那套骨架是「整幅铺满、无站内边距」的，
 * 与公开页 max-w-7xl 的版心逻辑冲突。这里只做库自己的一段，站内顶栏仍由
 * AppShell 提供。
 */

import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  LayoutGrid, Box, Layers, Sun, Map, FileText, Image as ImageIcon,
} from 'lucide-react'
import { ROUTES } from '../../constants/routes'
import { img } from '../../constants/images'
import { cn } from '../../utils/cn'

/** 左栏入口。顺序照云盘：主目录在前，分类在后，最后是别的模块。 */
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
  /** 顶栏右侧按钮 */
  actions?: ReactNode
  /** 列表上方的「共 N 项 + 分区胶囊」 */
  bar?: ReactNode
  /** 底部状态栏左侧文字 */
  statusLeft?: string
  /** 右侧信息栏 */
  aside?: ReactNode
  children: ReactNode
}

export function LibraryShell({
  trail, actions, bar, statusLeft, aside, children,
}: LibraryShellProps) {
  const { pathname, search } = useLocation()

  return (
    <div className="flex min-h-[70vh] flex-col border border-rim bg-surface-dark md:flex-row">
      {/* 左栏：只放图标。手机上横排贴顶，桌面上竖排贴左 */}
      <aside className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-rim px-4 py-2 md:w-16 md:flex-col md:overflow-visible md:border-b-0 md:border-r md:px-0 md:py-4">
        <Link
          to={ROUTES.RESOURCES}
          className="block h-9 w-9 shrink-0 overflow-hidden rounded-[10px] border border-rim md:mb-3 md:h-10 md:w-10"
          aria-label="北冥资源库"
        >
          <img src={img('logo')} alt="" className="h-full w-full object-cover" />
        </Link>
        <nav className="flex items-center gap-1 md:flex-col">
          {RAIL.map(({ label, to, icon: Icon, match }) => {
            const active = match(pathname, search)
            return (
              <Link
                key={to}
                to={to}
                title={label}
                aria-label={label}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative grid h-10 w-10 shrink-0 place-items-center rounded-[10px] text-text-muted',
                  'transition-colors hover:bg-ink/10 hover:text-text-primary',
                  active && 'bg-indigo/10 text-indigo',
                )}
              >
                <Icon size={19} strokeWidth={1.6} />
                {active && (
                  <span className="absolute inset-x-2 -bottom-[9px] h-[3px] rounded-sm bg-indigo md:inset-x-auto md:-right-[9px] md:bottom-auto md:h-[18px] md:w-[3px]" />
                )}
              </Link>
            )
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col bg-surface-light">
        {/* 顶栏：面包屑 + 操作，属外框色，和左右栏同一档 */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-rim bg-surface-dark px-5 py-3 md:px-6">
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

        <div className="min-w-0 flex-1 px-5 pt-2 pb-4 md:px-6">{children}</div>

        <footer className="flex flex-wrap items-center gap-3 border-t border-rim bg-surface-light px-5 py-2.5 text-xs text-text-muted md:px-6">
          <span>{statusLeft}</span>
          <span className="flex-1" />
          <span>空白处拖动可框选</span>
        </footer>
      </div>

      {aside && (
        <aside className="hidden w-56 shrink-0 flex-col gap-3 border-l border-rim bg-surface-dark px-4 py-4 lg:flex">
          {aside}
        </aside>
      )}
    </div>
  )
}
