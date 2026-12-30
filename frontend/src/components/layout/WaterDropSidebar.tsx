/**
 * 水滴侧边栏 —— 登录后才出现，收起只显示图标，点空白处像拉抽屉一样拉出/送回。
 *
 * 2026-11-29 第二轮修改（花蝉逐条点出问题后重做）：
 * 1. **移到右侧**（原来在左），纵向长度略短于整页 —— 不再 top:50% + translate，
 *    改成 top/bottom 各留 44px 的自适应高度。
 * 2. 修三个真偏差（都用 getBoundingClientRect 量过，不是眼看）：
 *    - 头像左右 9/7 不对称 → 容器宽 64、border 1、padding 8，可用宽只剩 46，
 *      头像却写 48 → 溢出。现在头像 44，精确居中。
 *    - 首字母 H 的盒子 leftGap 是 **-4**（溢出容器）→ 原因是 `width:100%` 的 span
 *      在带 gap 的 flex 容器里被挤。改成绝对定位铺满 + grid 居中。
 *    - 图标左 10 / 右 18 偏左 4px → 收起态 item 的 padding 让图标靠左、
 *      右侧给 label 留空。收起态改成 justify-content:center、padding:0。
 * 3. **点面板外的空白也收回**（原来只能点面板内的弹性热区）。
 * 4. 点头像有反应：展开态弹出用户信息浮层（用户名 / 角色 / 快捷入口）。
 * 5. 菜单从 6 项加到 10 项，按「每天看 → 偶尔查 → 我的」排。
 *
 * ⚠ 别改回内联 style 传 CSS 变量、也别把 .is-open 拆成两条规则 —— 两者都会让
 *   宽度过渡永远到不了目标值（详见本文件 git 历史与 PROJECT_MEMORY 的坑记录）。
 */

import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Settings, Server, Megaphone, BookOpen, Package, Users, Search, User,
  Calendar, CalendarDays, RefreshCw, MessagesSquare, Image, Bell, ChevronRight,
} from 'lucide-react'
import { ROUTES } from '../../constants/routes'
import { useAuthStore } from '../../store/authStore'
import { useNotifyStore } from '../../notify/notifyStore'
import { cn } from '../../utils/cn'

/**
 * 菜单项：**顺序按顶栏 NAV_GROUPS 的二级项对齐**（2026-12-02 花蝉：右侧栏的项目按钮要和顶部功能对齐）。
 *
 * 之前这 11 项是另一套顺序（状态/公告/活动/指南/资源/素材/社区/成员/更新/通知/设置），
 * 还漏了「日历」—— 顶栏有的入口侧栏找不到，两边点起来是两套地图。
 * 现在按 入服 → 社区 → 内容 → 资源 → 我的 五段排，逐项对上顶栏，不折叠、不加组标题
 * （花蝉：初版那种平铺就很好，没必要改成折叠）。
 * 头像单独在最上面，不在这里；放大镜固定在底部。
 */
const MENU = [
  // 入服
  { label: '服务器状态', to: ROUTES.SERVER_STATUS, icon: Server, hint: '在线人数与延迟' },
  { label: '新手指南', to: ROUTES.GUIDES, icon: BookOpen, hint: '玩法与规则' },
  // 社区
  { label: '社区板块', to: ROUTES.BOARDS, icon: MessagesSquare, hint: '讨论与提问' },
  { label: '成员名录', to: ROUTES.MEMBERS, icon: Users, hint: '成员名单' },
  // 内容
  { label: '公告', to: ROUTES.ANNOUNCEMENTS, icon: Megaphone, hint: '最新通知' },
  { label: '更新日志', to: ROUTES.CHANGELOG, icon: RefreshCw, hint: '版本与改动' },
  { label: '活动', to: ROUTES.ACTIVITIES, icon: CalendarDays, hint: '报名与日程' },
  { label: '日历', to: ROUTES.CALENDAR, icon: Calendar, hint: '活动日历' },
  // 资源
  { label: '资源下载', to: ROUTES.RESOURCES, icon: Package, hint: '整合包与材质' },
  { label: '素材库', to: ROUTES.MATERIALS, icon: Image, hint: '精选图片素材' },
  // 我的
  { label: '通知', to: ROUTES.NOTIFICATIONS, icon: Bell, hint: '站内消息' },
  { label: '个人档案', to: ROUTES.PROFILE, icon: Settings, hint: '账号与偏好' },
]

/** 展开/收起时长（ms）。所有部件共用同一时长，否则中途露缝。 */
const DUR = 420
/** peek 态悬停离开后多久自动缩回（花蝉定的 3 秒）。 */
const HIDE_DELAY = 3000
/** peek 态持续停留多久自动展开成完整态（花蝉定的 3 秒）。 */
const DWELL_DELAY = 3000
/** open 态无操作多久退回 peek（花蝉定的 5 秒）。 */
const IDLE_DELAY = 5000

/** 三态：hidden 只有小三角 → peek 悬停预览（64px）→ open 详细拉出（240px）。 */
type DropMode = 'hidden' | 'peek' | 'open'

export function WaterDropSidebar({ chapters }: { chapters?: React.ReactNode } = {}) {
  const [mode, setMode] = useState<DropMode>('hidden')
  const [searching, setSearching] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [glinting, setGlinting] = useState(false)
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const handleRef = useRef<HTMLButtonElement>(null)
  const hideTimer = useRef<number | null>(null)
  /** peek 停留计时：到点自动展开成 open。 */
  const dwellTimer = useRef<number | null>(null)
  /** open 空闲计时：到点退回 peek。 */
  const idleTimer = useRef<number | null>(null)
  const searchingRef = useRef(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuthStore()
  /** 未读数来自公共 store（轮询与通知页都会写），侧栏只负责显示 */
  const unread = useNotifyStore((state) => state.unread)

  const open = mode === 'open'

  const modeRef = useRef<DropMode>('hidden')
  useEffect(() => { modeRef.current = mode }, [mode])

  useEffect(() => { searchingRef.current = searching }, [searching])

  /** 取消待执行的自动缩回。指针一回到面板/小三角就调它。 */
  const clearHide = () => {
    if (hideTimer.current !== null) {
      window.clearTimeout(hideTimer.current)
      hideTimer.current = null
    }
  }

  /** 取消待执行的自动展开。鼠标离开面板时调它。 */
  const clearDwell = () => {
    if (dwellTimer.current !== null) {
      window.clearTimeout(dwellTimer.current)
      dwellTimer.current = null
    }
  }

  /**
   * 安排 3 秒后缩回。只在 peek 态生效 —— open 是用户主动拉出来的，
   * 必须由他点空白关掉，不能用计时器偷偷收走；搜索框展开时也不收。
   */
  const scheduleHide = () => {
    clearHide()
    hideTimer.current = window.setTimeout(() => {
      hideTimer.current = null
      if (searchingRef.current) return
      setMode((current) => (current === 'open' ? current : 'hidden'))
    }, HIDE_DELAY)
  }

  /**
   * 指针/鼠标进入把手：hidden → peek，并开始计「停留 3 秒自动展开」。
   *
   * ⚠️ 已经坐在倒计时里就直接返回。真实鼠标在右边缘会连续派发 pointerover /
   * pointerenter，每来一次就 clearDwell() 重设的话 3 秒永远走不完 —— 用户悬停
   * 多久都停在 peek（2026-12-01 花蝉报「悬停 3s 后不会进入详细界面」就是这）。
   * 之前用合成单次事件测所以看不出来。
   */
  const reveal = () => {
    clearHide()
    setMode((current) => (current === 'hidden' ? 'peek' : current))
    if (dwellTimer.current !== null) return
    dwellTimer.current = window.setTimeout(() => {
      dwellTimer.current = null
      if (searchingRef.current) return
      setMode((current) => (current === 'peek' ? 'open' : current))
    }, DWELL_DELAY)
  }

  /** 离开把手或面板：open 态不收（改由 5 秒空闲计时退回 peek），其余 3 秒后缩回。 */
  const leaveToIdle = () => {
    // 鼠标已经走了就别再自动展开，否则人不在跟前抽屉自己弹开。
    clearDwell()
    if (modeRef.current !== 'open') scheduleHide()
  }

  useEffect(() => () => {
    if (hideTimer.current !== null) window.clearTimeout(hideTimer.current)
  }, [])

  /**
   * open 态 5 秒无操作 → 退回 peek（2026-12-01 花蝉定的）。
   * 面板上任何 pointermove / pointerdown 都重置计时；搜索框打开时不收。
   * 只在 open 态跑 —— peek 态归 scheduleHide / dwell 管，两套计时别叠。
   */
  useEffect(() => {
    if (mode !== 'open') {
      if (idleTimer.current !== null) {
        window.clearTimeout(idleTimer.current)
        idleTimer.current = null
      }
      return undefined
    }
    const panel = panelRef.current
    const arm = () => {
      if (idleTimer.current !== null) window.clearTimeout(idleTimer.current)
      idleTimer.current = window.setTimeout(() => {
        idleTimer.current = null
        if (searchingRef.current) return
        setMode((current) => (current === 'open' ? 'peek' : current))
      }, IDLE_DELAY)
    }
    arm()
    panel?.addEventListener('pointermove', arm)
    panel?.addEventListener('pointerdown', arm)
    return () => {
      if (idleTimer.current !== null) {
        window.clearTimeout(idleTimer.current)
        idleTimer.current = null
      }
      panel?.removeEventListener('pointermove', arm)
      panel?.removeEventListener('pointerdown', arm)
    }
  }, [mode])

  // 展开搜索时：等宽度长到位再 focus，否则浏览器在窄圆里滚动，看起来像跳一下。
  useEffect(() => {
    if (!searching) return undefined
    const timer = window.setTimeout(() => inputRef.current?.focus(), DUR)
    return () => window.clearTimeout(timer)
  }, [searching])

  // 换页就收起：跳转后还挂着半屏抽屉很碍事。
  // 用「渲染期调整 state」而不是 useEffect —— effect 里直接 setState 会被
  // react-hooks/set-state-in-effect 判错，而且要多渲染一轮才收起来（会闪一下）。
  const [lastPath, setLastPath] = useState(location.pathname)
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname)
    setMode('hidden')
    setProfileOpen(false)
    setSearching(false)
  }

  /**
   * 点面板以外的任何地方 → 直接回 hidden（peek 和 open 一视同仁）。
   *
   * 用 pointerdown 而不是 click：click 要求「按下和抬起在同一元素」，
   * 拖选文字或轻微移动就会漏掉，抽屉会显得「点不动」。
   * 小三角自己不算「外面」，否则鼠标刚碰到它就被判成外部点击。
   */
  useEffect(() => {
    if (mode === 'hidden') return undefined
    const onPointerDown = (event: PointerEvent) => {
      // 用 closest 查 DOM 结构，不用 panelRef/handleRef.contains：
      // 实测点面板会被判成「外部点击」而收回，说明 ref 在这条链路上不可靠。
      const target = event.target as Element | null
      if (target?.closest?.('.bm-drop, .bm-drop-handle')) return
      clearHide()
      // 点面板外面只退回「简略态」，不直接隐藏（2026-12-01 花蝉定的）：
      // 一下子消失会让人以为点坏了，留一条窄边能看见它还在。
      setMode((current) => (current === 'hidden' ? current : 'peek'))
      setProfileOpen(false)
      setSearching(false)
      // 这时鼠标在页面里、不在面板上，不会再触发 leaveToIdle，所以这里补一次计时。
      scheduleHide()
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [mode])

  /*
   * hover 这里**不要**再挂原生监听（document 委托或元素 addEventListener）。
   * 试过一版：pointerover 委托到 document，handler 确实被调用、setMode 的 updater
   * 也返回了 peek，但 DOM 不动 —— 那个闭包里的 setter 指向的是已经失效的实例
   * （本组件在路由切换时被 key 重建过）。React 自己的事件处理器永远指向活着的
   * 那次渲染，所以老老实实写在 JSX 上。
   *
   * 两套都挂：pointer* 给触屏/笔，mouse* 给鼠标，真实设备两套都会发，副作用幂等。
   */

  /**
   * 液态玻璃的跟随光斑：把指针在面板内的相对坐标写进 --bm-mx / --bm-my，
   * 由 .bm-drop::after 的 radial-gradient 画出来。
   *
   * 两个要点：
   * 1. 用 rAF 合并连续 pointermove —— 直接在事件里写 style 会让
   *    backdrop-filter 每秒重算几十次，滚动时掉帧。
   * 2. 坐标写成百分比（不是 px）：面板宽会在 64 ↔ 240 之间动画，
   *    px 会在过渡中跑偏，百分比自动跟着走，不需要重算。
   */
  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return undefined
    let frame = 0
    let pendingX = 0
    let pendingY = 0

    const onMove = (event: PointerEvent) => {
      const rect = panel.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      pendingX = ((event.clientX - rect.left) / rect.width) * 100
      pendingY = ((event.clientY - rect.top) / rect.height) * 100
      if (frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        panel.style.setProperty('--bm-mx', `${pendingX.toFixed(2)}%`)
        panel.style.setProperty('--bm-my', `${pendingY.toFixed(2)}%`)
      })
    }
    // 用 state 而不是 classList.add：React 每次重渲染都会用 className 覆盖，
    // 直接改 classList 会在下一次 setState（比如 open 变化）时被抹掉。
    // enter 也要算一次坐标，否则光斑会先出现在 --bm-my 的初始值（顶部）再跳过去。
    const onEnter = (event: PointerEvent) => { onMove(event); setGlinting(true) }
    const onLeave = () => setGlinting(false)

    panel.addEventListener('pointermove', onMove)
    panel.addEventListener('pointerenter', onEnter)
    panel.addEventListener('pointerleave', onLeave)
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      panel.removeEventListener('pointermove', onMove)
      panel.removeEventListener('pointerenter', onEnter)
      panel.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  const toggleSearch = () => {
    if (searching) setQuery('')
    setSearching(!searching)
    // peek 态点放大镜直接进 open：240px 的搜索框不该悬在一个 64px 的预览态上
    if (!searching) setMode('open')
  }

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault()
    const keyword = query.trim()
    if (!keyword) return
    // 2026-12-03：这里原来只跳社区板块，等于「全站搜索框只搜社区」。
    // 现在 /search 聚合了站内内容与社区帖子，参数名是 q 而不是 keyword。
    navigate(`${ROUTES.SEARCH}?q=${encodeURIComponent(keyword)}`)
  }

  const expanded = open || searching
  /**
   * peek 态点面板空白 = 拉出详细版。
   * 点到链接/按钮/输入框就不管 —— peek 态点菜单是要跳转，不是要展开。
   */
  const onPanelClick = (event: React.MouseEvent) => {
    if (mode !== 'peek') return
    const target = event.target as HTMLElement
    if (target.closest('a, button, input, form')) return
    setMode('open')
  }

  const activeTo = MENU.find((item) => item.to === location.pathname)?.to
  return (
    <>
      {/* 右缘热区：整条右边线都能把面板叫出来，不再只认正中心那颗三角。 */}
      <div
        className={cn('bm-drop-edge', mode !== 'hidden' && 'is-away')}
        aria-hidden="true"
        onPointerEnter={reveal}
        onPointerLeave={leaveToIdle}
        onMouseEnter={reveal}
        onMouseLeave={leaveToIdle}
      />

      {/* 小三角把手：常驻右缘中点。面板藏起来时它是唯一的入口，
          平时很淡（白 22%），指针靠近才亮起来 —— 不该抢页面内容。 */}
      <button
        ref={handleRef}
        type="button"
        className={cn('bm-drop-handle', mode !== 'hidden' && 'is-away')}
        aria-label="拉出侧边栏"
        aria-expanded={mode !== 'hidden'}
        onClick={reveal}
        onPointerEnter={reveal}
        onPointerLeave={leaveToIdle}
        onMouseEnter={reveal}
        onMouseLeave={leaveToIdle}
      />

      {/* 面板外的半透明遮罩：点它就收回。
          只在 open 态出现（peek 只是悬停预览，压暗整页太重），
          且**不挡住面板自身**（z-index 低于面板）。
          用背景色而非透明层：透明层点不动（pointer-events 已经被 body 吃掉）。 */}
      <div
        className={cn('bm-drop-scrim', open && 'is-visible')}
        aria-hidden="true"
        onClick={() => { setMode('hidden'); setProfileOpen(false) }}
      />

      <div
        ref={panelRef}
        inert={chapters && mode === 'hidden' ? true : undefined}
        data-native-scroll={chapters ? '' : undefined}
        className={cn(
          'bm-drop',
          mode === 'peek' && 'is-peek',
          expanded && 'is-open',
          searching && 'is-searching',
          profileOpen && 'is-profile',
          glinting && 'is-glint',
        )}
        onClick={onPanelClick}
        onPointerEnter={clearHide}
        onPointerLeave={leaveToIdle}
        onMouseEnter={clearHide}
        onMouseLeave={leaveToIdle}
      >
        {/**
          * 头像条 = 个人信息页入口，点了连头像选择器一起打开（`?avatar=1`）。
          *
          * 原来是「点一次展开侧栏、再点一次弹用户信息浮层」的两级交互：
          * 花蝉 2026-12-01 和 2026-12-03 各提过一次「点头像进不去个人信息」。
          * 浮层里的「个人档案」就是个人信息页本身，「账号安全」「退出登录」顶栏菜单都有，
          * 留着只会把入口藏起来 —— 所以去掉浮层，这一块直通个人信息页。
          */}
        {(!chapters || user) && <Link
          to={`${ROUTES.PROFILE}?avatar=1`}
          className="bm-drop-avatar"
          aria-label="个人信息与更换头像"
          title={expanded ? '个人信息 · 更换头像' : '个人信息'}
          onClick={() => {
            setProfileOpen(false)
            // 简略态一点就跳走会显得突然，先把侧栏展开成详细态再跳。
            setMode('open')
          }}
        >
          <span className="bm-drop-avatar-face">
            {user?.username ? (
              <span className="bm-drop-initial" aria-hidden>{user.username.slice(0, 1).toUpperCase()}</span>
            ) : (
              <User className="bm-drop-icon" strokeWidth={1.6} aria-hidden />
            )}
          </span>
          <span className="bm-drop-name">{user?.username ?? '用户'}</span>
          <ChevronRight className="bm-drop-chevron" strokeWidth={1.8} aria-hidden />
        </Link>}

        {chapters}

        {/* 弹性热区：展开态时它是菜单上方的留白，点它送回。
            收起态 flex:1 撑开，让菜单贴底、头像贴顶。 */}
        <div
          className="bm-drop-gap"
          role="button"
          tabIndex={-1}
          aria-label={expanded ? '收起侧边栏' : '展开侧边栏'}
          onClick={() => {
            setMode(open ? 'hidden' : 'open')
            setProfileOpen(false)
          }}
        />

        <nav className="bm-drop-menu">
          {MENU.filter(({ to }) => !chapters || user || (to !== ROUTES.PROFILE && to !== ROUTES.NOTIFICATIONS)).map(({ label, to, icon: Icon, hint }) => (
            <Link
              key={to}
              to={to}
              className={cn('bm-drop-item', activeTo === to && 'is-active')}
              title={expanded ? hint : label}
              onClick={(event) => {
                // 2026-12-01 花蝉：简略态只有图标，单击不该直接跳页 —— 先展开成详细态，
                // 看清名字后再点一次才跳。直接跳的话点错一次就离开当前页了。
                if (!expanded) {
                  event.preventDefault()
                  setMode('open')
                  return
                }
                setProfileOpen(false)
              }}
            >
              <Icon className="bm-drop-icon" strokeWidth={1.6} aria-hidden />
              <span className="bm-drop-label">{label}</span>
              {/* 未读徽标：只在「通知」这一项、且有未读时出现。数字来自公共 store，
                  轮询拿到、通知页读完都会写进去，所以这里不会停在旧数字上。 */}
              {to === ROUTES.NOTIFICATIONS && unread > 0 ? (
                <span className="bm-drop-badge" aria-label={`${unread} 条未读通知`}>
                  {unread > 99 ? '99+' : unread}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>

        {/* 底部放大镜：收起是圆形按钮，展开变成横跨整栏的搜索框 */}
        <form className="bm-drop-search" onSubmit={submitSearch}>
          <button
            type="button"
            className="bm-drop-search-btn"
            onClick={toggleSearch}
            aria-label={searching ? '收起搜索' : '搜索'}
          >
            <Search className="bm-drop-icon" strokeWidth={1.6} aria-hidden />
          </button>
          <input
            ref={inputRef}
            className="bm-drop-search-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索站内内容…"
            aria-label="搜索站内内容"
            tabIndex={searching ? 0 : -1}
            aria-hidden={!searching}
          />
        </form>
      </div>
    </>
  )
}
