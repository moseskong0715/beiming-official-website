/**
 * 资源库右侧抽屉 — 照北冥云盘 `SideRail.vue` 的 `.rail` 做：收起 62 / 展开 268。
 *
 * 2026-12-22 花蝉：「左右的抽屉没有复刻好」。左边是分类导航（LibrarySide），
 * 右边是这一条：头像 + 身份 + 站内捷径 + 账户动作，底部一颗圆形放大镜，
 * 点开膨胀成胶囊搜索框。
 *
 * 两条必须守住的东西（云盘 2026-11-28 那张反思卡里已经踩过）：
 *
 *   1. 一套 DOM，各部件原位变形。不许写 `v-if open` 两块互斥 DOM ——
 *      离开那块和进入那块时长不同，中间那段就是「白」，观感是闪。
 *      这里从头到尾只有一份 DOM，宽度/内边距/圆角/透明度一起过渡，
 *      共用同一个时长和缓动。
 *   2. 视觉隐藏不等于 `display:none`。姓名块用 `flex-basis 0 + opacity 0 +
 *      overflow-hidden`，input 用 `flex 0 0 0 + width 0 + opacity 0`。
 *      留在 DOM 里才跟得上过渡；`display:none` 回来是「突然出现」。
 *
 * 和官网顶栏的分工：顶栏 `.bm-account-menu` 是账户的**主入口**（含角色、后台、
 * 退出登录），花蝉要求不改它的公共逻辑。这一条抽屉只放**站内去哪**和
 * 「账号安全」这类补充入口，退出登录只在顶栏里点，避免两个地方各有一套登出流程、
 * 状态不同步。
 */

import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Search, X, FolderOpen, MessageSquare, LifeBuoy, ShieldCheck,
  User as UserIcon,
} from 'lucide-react'
import { ROUTES } from '../../constants/routes'
import { useCurrentUser } from '../../hooks/useCurrentUser'
import { getMyProfile } from '../../api/modules/account'
import { LibraryRailMarks } from './LibraryRailMarks'
import { cn } from '../../utils/cn'

/** 角色中文名。与 PublicNav / AccountLayout 同一套口径（ROLE_LABELS 是后台那边用的）。 */
const ROLE_LABEL: Record<string, string> = {
  OWNER: '服主',
  ADMIN: '管理员',
  HELPER: '协助者',
  USER: '玩家',
}

const SHORTCUTS: Array<{ label: string; to: string; icon: typeof FolderOpen }> = [
  { label: '我的内容', to: ROUTES.MY_CONTENT, icon: FolderOpen },
  { label: '站内私信', to: ROUTES.MESSAGES, icon: MessageSquare },
  { label: '我的工单', to: ROUTES.MY_TICKETS, icon: LifeBuoy },
  { label: '账号安全', to: ROUTES.SECURITY, icon: ShieldCheck },
]

interface LibraryRailProps {
  open: boolean
  onOpen: () => void
  onClose: () => void
}

export function LibraryRail({ open, onOpen, onClose }: LibraryRailProps) {
  const user = useCurrentUser()
  const navigate = useNavigate()
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [keyword, setKeyword] = useState('')
  const searchRef = useRef<HTMLInputElement | null>(null)
  /*
   * onClose 是父组件每次渲染新建的箭头函数；直接放进 useEffect 依赖会让
   * 监听器每次渲染都卸了重挂。用 ref 拿最新值，effect 只依赖 `open`。
   */
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  /*
   * 头像 / 昵称走 /profile/me，不读 /auth/me：/auth/me 不带 avatarUrl。
   * 档案页改完头像会派 `beiming:avatar-updated`，这里跟着重取一次，否则抽屉里
   * 一直是旧图（云盘那边同款坑：路由没变，只有事件能通知到）。
   */
  useEffect(() => {
    if (!user) {
      setAvatarUrl(null)
      return
    }
    let alive = true
    const load = () => {
      getMyProfile()
        .then((profile) => { if (alive) setAvatarUrl(profile.avatarUrl ?? null) })
        .catch(() => { /* 没档案的账号照样能用，头像缺省用首字母 */ })
    }
    load()
    window.addEventListener('beiming:avatar-updated', load)
    return () => {
      alive = false
      window.removeEventListener('beiming:avatar-updated', load)
    }
  }, [user])

  /* 展开后把焦点交给搜索框。等宽度长到位再 focus —— 立刻 focus 会让浏览器
     在 62px 的窄条里滚一下，看起来又跳一格（云盘那边 340ms）。 */
  const growToSearch = () => {
    if (!open) onOpen()
    window.setTimeout(() => searchRef.current?.focus(), 320)
  }

  const submitSearch = () => {
    const q = keyword.trim()
    if (!q) return
    navigate(`${ROUTES.SEARCH}?q=${encodeURIComponent(q)}`)
  }

  const name = user?.displayName || user?.username || '未登录'
  const letter = name.slice(0, 1).toUpperCase()

  /*
   * 抽屉展开时按 Esc 收起。挂在 window 上：焦点在抽屉里任何一处都该能退出来。
   * 注意搜索框自己也有 Escape（清空 + 关闭）—— 那条在前，会先处理掉，
   * 所以这里只兜「焦点不在搜索框」的情况；两条都调到 onClose 是幂等的。
   */
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      {/* 窄屏浮层遮罩：展开时点空白收起。桌面 hidden —— 抽屉那里是常驻列，
          占的是自己的列宽、主区已经让过位，不是浮在内容上。浓度同站内弹层。 */}
      {open && (
        <button
          type="button"
          aria-label="关闭侧边抽屉"
          onClick={onClose}
          className="absolute inset-0 z-30 bg-ink-900/40 lg:hidden"
        />
      )}
      <aside
      data-library-rail
      data-open={open ? 'true' : 'false'}
      aria-label="资源库侧边抽屉"
      // 窄屏展开时是盖在正文上的浮层 -> dialog 语义；桌面是常驻列。
      role={open ? 'dialog' : undefined}
      aria-modal={open ? true : undefined}
      className={cn(
        'library-rail flex shrink-0 flex-col overflow-hidden border-l border-rim',
        'transition-[width,padding] duration-300 ease-[cubic-bezier(.32,.72,.28,1)]',
        // 窄屏展开时改成覆盖式浮层：766 这种宽度下 232 + 268 会把主区压到 268px，
        // 表格横着摊不开。覆盖式是云盘那类应用在窄屏的常规做法，内容不动。
        // 用 absolute 而不是 fixed：main/顶栏一带带 backdrop-filter，fixed 会被最近的
        // 层叠上下文捕获，实测 top 从 73 变成 146（正好多叠了一层顶栏高）。
        // 相对窗口的活交给 shell 的 relative。
        // 收起态（62px）也走覆盖：否则 375 宽下正文只剩 375-62=313 还带 232 左栏，
        // 实测过正文被压到 143px。窄屏一律浮层，正文吃满整宽。
        'max-lg:absolute max-lg:inset-y-0 max-lg:right-0 max-lg:z-40',
        open ? 'w-[268px] px-3.5 py-3.5' : 'w-[62px] px-3 py-4',
      )}
    >
      {/* 头部：收起态只有头像居中；展开时头像 38→42、姓名块从 0 宽铺开。
          同一套 DOM，不给 display:none。 */}
      <div className={cn('relative flex min-h-[42px] shrink-0 items-center', open ? 'justify-start pb-3' : 'justify-center')}>
        <button
          type="button"
          onClick={open ? undefined : onOpen}
          aria-label={open ? '当前账号' : '打开侧边抽屉'}
          title={open ? name : '打开侧边抽屉'}
          tabIndex={open ? -1 : 0}
          className={cn(
            'relative grid shrink-0 place-items-center overflow-hidden rounded-full',
            'bg-indigo/15 text-[15px] font-semibold text-indigo',
            'transition-[width,height] duration-300 ease-[cubic-bezier(.32,.72,.28,1)]',
            open ? 'h-[42px] w-[42px]' : 'h-[38px] w-[38px]',
          )}
        >
          {avatarUrl ? (
            <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
          ) : (
            <span aria-hidden>{letter}</span>
          )}
        </button>

        {/* 姓名 + 身份：靠 flex-basis 从 0 长出来，不是 display 切换 */}
        <div
          className={cn(
            'min-w-0 overflow-hidden transition-[flex-basis,opacity] duration-300 ease-[cubic-bezier(.32,.72,.28,1)]',
            open ? 'ml-2.5 flex-1 opacity-100' : 'ml-0 basis-0 opacity-0',
          )}
        >
          <div className="truncate text-sm font-semibold text-text-primary">{name}</div>
          <div className="truncate text-[11.5px] text-text-muted">
            {user ? (ROLE_LABEL[user.role] ?? '玩家') : '未登录，登录后可下载'}
          </div>
        </div>

        {/* 收起按钮：绝对定位，不参与 flex 布局 —— 否则收起态宽 0 但 gap 还在，
            会把头像挤偏几个像素（云盘那张卡的「关键 3」）。 */}
        <button
          type="button"
          onClick={open ? onClose : undefined}
          aria-label="收起侧边抽屉"
          tabIndex={open ? 0 : -1}
          className={cn(
            'absolute right-0 grid h-[26px] w-[26px] place-items-center rounded-[7px] border border-transparent',
            'text-text-muted transition-[colors,opacity] duration-200 hover:border-rim hover:bg-ink/10 hover:text-text-primary',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo',
            open ? 'max-lg:opacity-100 lg:opacity-0 lg:hover:opacity-100 lg:focus-visible:opacity-100' : 'pointer-events-none opacity-0',
          )}
        >
          <X size={15} />
        </button>
      </div>

      {/* 收起态那段留白：点开抽屉。展开时让位给菜单（flex-grow 收回 0 / 高度归 0）。 */}
      <div
        onClick={open ? undefined : onOpen}
        className={cn(
          'library-rail-gap rounded-[10px] transition-[flex-grow,height,opacity] duration-300',
          open ? 'h-0 grow-0 cursor-default opacity-0' : 'grow cursor-pointer opacity-100 hover:bg-ink/10',
        )}
        aria-hidden={open}
      />

      {/* 展开区：max-height + opacity 过渡，不用条件渲染 */}
      <div
        className={cn(
          'transition-[max-height,opacity] duration-300 ease-[cubic-bezier(.32,.72,.28,1)]',
          open ? 'max-h-[560px] overflow-y-auto opacity-100' : 'pointer-events-none max-h-0 overflow-hidden opacity-0',
        )}
        aria-hidden={!open}
      >
        <nav className="flex flex-col gap-0.5" aria-label="快捷入口">
          {SHORTCUTS.map(({ label, to, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              tabIndex={open ? 0 : -1}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-[9px] px-2.5 py-[9px] text-sm text-text-secondary',
                'transition-colors duration-150 hover:bg-ink/10 hover:text-text-primary',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo',
              )}
            >
              <Icon size={17} strokeWidth={1.75} className="shrink-0" />
              <span>{label}</span>
            </Link>
          ))}
          {!user && (
            <Link
              to={ROUTES.LOGIN}
              tabIndex={open ? 0 : -1}
              className="flex w-full items-center gap-2.5 rounded-[9px] px-2.5 py-[9px] text-sm text-indigo transition-colors duration-150 hover:bg-indigo/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo"
            >
              <UserIcon size={17} strokeWidth={1.75} className="shrink-0" />
              <span>去登录</span>
            </Link>
          )}
        </nav>

        {/* 我的下载记录 / 我的收藏 —— 数据来自 /resources/me/*（2026-12-23 后端开的接口）。
            未登录时这里只显示一句提示，不发请求。 */}
        <LibraryRailMarks active={open} />
      </div>

      {/* 底部：收起态一颗圆形放大镜，展开态膨胀成胶囊。同一个元素改宽高/圆角/对齐。 */}
      <div
        onClick={open ? undefined : growToSearch}
        className={cn(
          'mt-auto flex shrink-0 items-center overflow-hidden border border-rim bg-surface-light',
          'transition-[width,padding,border-radius,background-color] duration-300 ease-[cubic-bezier(.32,.72,.28,1)]',
          open
            ? 'w-full cursor-text justify-start gap-2 rounded-full py-0 pl-3 pr-2'
            : 'h-[38px] w-[38px] cursor-pointer justify-center self-center rounded-full p-0 hover:border-rim-active',
        )}
        style={{ height: 38 }}
      >
        <Search size={17} strokeWidth={1.9} className="shrink-0 text-text-muted" aria-hidden />
        <input
          ref={searchRef}
          type="search"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') submitSearch()
            if (event.key === 'Escape') {
              setKeyword('')
              onClose()
            }
          }}
          placeholder="搜索全部资源…"
          aria-label="搜索全部资源"
          tabIndex={open ? 0 : -1}
          className={cn(
            'min-w-0 border-0 bg-transparent p-0 text-sm text-text-primary outline-none',
            'placeholder:text-text-muted transition-[width,opacity] duration-300',
            'focus-visible:ring-0',
            open ? 'flex-1 opacity-100' : 'pointer-events-none basis-0 opacity-0',
          )}
          style={open ? undefined : { width: 0, flex: '0 0 0' }}
        />
        {open && keyword && (
          <button
            type="button"
            onClick={() => { setKeyword(''); searchRef.current?.focus() }}
            aria-label="清空搜索词"
            className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-text-muted transition-colors hover:bg-ink/10 hover:text-text-primary"
          >
            <X size={13} />
          </button>
        )}
      </div>
      </aside>
    </>
  )
}
