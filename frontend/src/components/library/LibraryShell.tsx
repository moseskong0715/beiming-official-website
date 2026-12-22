/**
 * 资源库外壳 — 照北冥云盘「我的文件」的骨架排：左侧可收起侧栏 / 顶栏面包屑 /
 * 中间主区整幅铺满到窗口底 / 右侧可拉开的抽屉。
 *
 * 2026-12-22 花蝉定调：资源库页面就是一个完整的云盘，要从顶栏下沿开始
 * 整幅铺满（左右贴边、没有站内版心、没有外框线、没有 SiteFooter、没有水滴侧栏）。
 *
 * 之后花蝉又指出两处：「左侧栏字体做扁了」——上一版把云盘的排版值换成 Tailwind
 * 默认的 14px / 40px 行盒；「之前的北冥云盘交互都没了」——折叠偏好没存、
 * 空白处不能点、右抽屉整个消失了。这一版把这两头补回来：
 *
 *   左侧栏  LibrarySide：232↔78，一套 DOM 按宽度原位变形，字号回到云盘那套
 *           17.5 / 15，收起态 fixed 浮层提示，点空白也能收/展。
 *   右侧栏  LibraryRail：62↔268，头像 + 身份 + 站内捷径 + 圆形放大镜长成胶囊。
 *   折叠态  两侧都写 localStorage（云盘 `drive_side_collapsed` 的同款理由：
 *           这是「我这台机器习惯怎么用」，刷新一次会变回去就很烦）。
 *
 * 配色不写死 hex，全部走现成 token：
 *   侧栏 = bg-surface-dark（纸面 rice-200 #E2DCD0 / 深色 #1A1A1A）
 *   主区 = bg-surface（纸面 rice-100 #EFEBE2 / 深色 #2D2D2D），比旧的
 *          bg-surface-light（纸面 rice-50 #F8F7F3）深一档、比侧栏浅一档
 *   卡片行 / 缩略图卡 = bg-surface-light（纸面 rice-50 / 深色 #3D3D3D）
 *   纸面主题下侧栏的颗粒 + 淡墨晕写在 index.css 的 .library-side。
 *
 * 不用 shadow-1 / shadow-2 这组类：它们在编译期把深色主题的纯黑投影写死了，
 * `.paper-light` 的覆盖追不到类上，纸面上会发脏（2026-12-09 社区帖卡踩过）。
 * 层次一律靠 border-rim 撑。
 *
 * 底部状态栏（「共 N 项 / 空白处拖动可框选」）已整块删除，列表为空也不显示底条。
 */

import { useState, type ReactNode } from 'react'
import { LibrarySide } from './LibrarySide'
import { LibraryRail } from './LibraryRail'
import { readFlag, writeFlag } from '../../utils/persistedFlag'

/** 两侧折叠偏好的存储键。前缀照云盘 `drive_*` 的写法，避免和站点其它本地键撞。 */
const SIDE_KEY = 'library_side_collapsed'
const RAIL_KEY = 'library_rail_open'

interface LibraryShellProps {
  /** 面包屑，最后一项是当前页 */
  trail: string[]
  /** 顶栏右侧按钮 / 计数 */
  actions?: ReactNode
  /** 列表上方的搜索与筛选条 */
  bar?: ReactNode
  children: ReactNode
}

export function LibraryShell({ trail, actions, bar, children }: LibraryShellProps) {
  const [collapsed, setCollapsed] = useState(() => readFlag(SIDE_KEY, false))
  const [railOpen, setRailOpen] = useState(() => readFlag(RAIL_KEY, false))

  const toggleSide = () => {
    setCollapsed((value) => {
      writeFlag(SIDE_KEY, !value)
      return !value
    })
  }
  const openRail = () => {
    setRailOpen(true)
    writeFlag(RAIL_KEY, true)
  }
  const closeRail = () => {
    setRailOpen(false)
    writeFlag(RAIL_KEY, false)
  }

  return (
    <div data-library-shell className="relative flex min-h-0 w-full flex-1">
      <LibrarySide collapsed={collapsed} onToggle={toggleSide} />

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

      <LibraryRail open={railOpen} onOpen={openRail} onClose={closeRail} />
    </div>
  )
}
