/**
 * 顶栏 —— 导航口径改过三次，注释留在这儿，免得下次又推倒：
 *   2026-12-02 花蝉：「直接点击就能交互而不是展开」→ 六项全部直达，二级页交给页脚。
 *   2026-12-09 花蝉：「底部栏这些内容要在顶栏可以看到」→ 改成「五项直达 + 内容/资源两个下拉」，
 *                  公告 / 更新日志 / 活动 / 日历 / 素材库重新回到顶栏。
 *
 * 12-01 的坑还在：hover 展开 + click toggle = 自己关自己。
 * 所以下面专门有一条「悬停后点击不能把面板关掉」。
 */

import { describe, expect, it, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { PublicNav } from './PublicNav'
import { useAuthStore } from '../../store/authStore'
import { useLayoutStore } from '../../store/layoutStore'

/** 五项直达：顺序与 href 都写死在这，改结构时这里会红，提醒同步。 */
const LINKS = [
  ['首页', '/'],
  ['服务器状态', '/status'],
  ['社区', '/community'],
  ['成员名录', '/members'],
  ['指南', '/guides'],
] as const

/** 两个展开组：组名 → 子项（文案与 href）。 */
const GROUPS: { label: string; items: [string, string][] }[] = [
  {
    label: '内容',
    items: [
      ['公告', '/announcements'],
      ['更新日志', '/changelog'],
      ['活动', '/activities'],
      ['日历', '/calendar'],
    ],
  },
  {
    label: '资源',
    items: [
      ['资源下载', '/resources'],
      ['素材库', '/materials'],
    ],
  },
]

function renderNav() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <PublicNav />
    </MemoryRouter>,
  )
}

function navEl(container: HTMLElement) {
  return container.querySelector('nav.bm-nav') as HTMLElement
}

/** 按组名找展开按钮（aria-haspopup 保证不会误命中账户按钮）。 */
function groupButton(container: HTMLElement, label: string) {
  const hit = [...navEl(container).querySelectorAll('button')].find(
    (b) => b.getAttribute('aria-haspopup') === 'true' && b.textContent?.trim().startsWith(label),
  )
  expect(hit, `缺少分组按钮 ${label}`).toBeTruthy()
  return hit as HTMLButtonElement
}

beforeEach(() => {
  useAuthStore.setState({ token: null, user: null, isAuthenticated: false })
  useLayoutStore.getState().setTheme('dark')
})

describe('顶栏一级导航', () => {
  it('五项直达链接的 href 正确', () => {
    const { container } = renderNav()
    const nav = navEl(container)
    for (const [label, href] of LINKS) {
      const hit = [...nav.querySelectorAll('a')].find((a) => a.textContent?.trim() === label)
      expect(hit, `缺少导航项 ${label}`).toBeTruthy()
      expect(hit!.getAttribute('href')).toBe(href)
    }
  })

  it('内容与资源是展开式分组，不是直达链接', () => {
    const { container } = renderNav()
    const nav = navEl(container)
    for (const group of GROUPS) {
      const btn = groupButton(container, group.label)
      expect(btn.getAttribute('aria-expanded')).toBe('false')
      const asLink = [...nav.querySelectorAll('a')].find((a) => a.textContent?.trim() === group.label)
      expect(asLink, `${group.label} 不该同时是直达链接`).toBeUndefined()
    }
  })

  it('悬停分组展开，子项 href 正确', () => {
    const { container } = renderNav()
    for (const group of GROUPS) {
      const btn = groupButton(container, group.label)
      fireEvent.pointerEnter(btn.parentElement!)
      expect(btn.getAttribute('aria-expanded')).toBe('true')

      const panel = btn.parentElement!.querySelector('.bm-nav-drop')
      expect(panel, `${group.label} 没有展开面板`).toBeTruthy()
      for (const [label, href] of group.items) {
        const hit = [...panel!.querySelectorAll('a')].find((a) => a.textContent?.trim() === label)
        expect(hit, `缺少子项 ${label}`).toBeTruthy()
        expect(hit!.getAttribute('href')).toBe(href)
      }
    }
  })

  it('点已展开的分组不会把它关掉（真实鼠标必然先悬停再按下）', () => {
    const { container } = renderNav()
    const btn = groupButton(container, '内容')
    fireEvent.pointerEnter(btn.parentElement!)
    expect(btn.getAttribute('aria-expanded')).toBe('true')

    fireEvent.click(btn)
    expect(btn.getAttribute('aria-expanded')).toBe('true')
  })

  it('点直达项不产生下拉面板', () => {
    const { container } = renderNav()
    const guide = [...navEl(container).querySelectorAll('a')].find((a) => a.textContent?.trim() === '指南')!
    fireEvent.click(guide)
    expect(navEl(container).querySelector('.bm-nav-drop')).toBeNull()
  })

  it('「进入服务器」按钮已移除', () => {
    renderNav()
    expect(screen.queryByText('进入服务器')).toBeNull()
  })
})

describe('账户区', () => {
  it('未登录时账户区给的是登录按钮，不是用户中心链接', () => {
    renderNav()
    expect(screen.queryByRole('link', { name: /用户中心/ })).toBeNull()
    expect(screen.getAllByRole('button').some((b) => b.textContent?.trim() === '登录')).toBe(true)
  })

  it('登录后点头像展开账户下拉，而不是直接跳个人档案', () => {
    useAuthStore.setState({
      token: 't',
      user: {
        userId: 'u1',
        username: 'tester',
        role: 'USER',
        permissions: [],
        email: '12345678@qq.com',
        emailVerified: true,
      },
      isAuthenticated: true,
    })
    renderNav()
    const trigger = screen.getByRole('button', { name: /tester/ })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')

    const menu = screen.getByRole('menu')
    expect(menu.textContent).toContain('u1')
    expect(menu.textContent).toContain('12345678@qq.com')
    expect(menu.textContent).toContain('玩家')
    expect(menu.textContent).toContain('修改个人信息')
    expect(menu.textContent).toContain('退出登录')
    expect(menu.textContent).toContain('切换账号')
  })
})

/**
 * 顶栏定位（2026-12-02 花蝉：登录态滚动时顶栏跟着滚走，要和未登录首页一致）。
 * jsdom 不做布局，验不到「滚动后 top 是不是 0」，所以断言决定定位的类名。
 */
describe('PublicNav 定位口径', () => {
  it('sticky 变体会把顶栏钉在顶部', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <PublicNav sticky />
      </MemoryRouter>,
    )
    const nav = navEl(container)
    expect(nav.className).toContain('sticky')
    expect(nav.className).toContain('top-0')
    expect(nav.className).not.toContain('relative')
    expect(nav.className).not.toContain('fixed')
  })

  it('默认变体保持文档流里的 relative，不受 sticky 影响', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <PublicNav />
      </MemoryRouter>,
    )
    const nav = navEl(container)
    expect(nav.className).toContain('relative')
    expect(nav.className).not.toContain('sticky')
  })
})

/**
 * 移动端抽屉（2026-12-02）：375px 下六项原本要横滑才看得全（实测内容宽 646px / 视口 375px），
 * 现在收进汉堡里。抽屉不折叠：组名当小标题、子项直接平铺。
 * jsdom 不做媒体查询，验的是「按钮在、点了都出来、换页会收」。
 */
describe('移动端抽屉', () => {
  it('顶栏有菜单按钮，默认收起', () => {
    renderNav()
    const toggle = screen.getByRole('button', { name: '打开导航菜单' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(document.getElementById('bm-mobile-drawer')).toBeNull()
  })

  it('点开后五项与两组子项都在抽屉里，再点收起', () => {
    renderNav()
    fireEvent.click(screen.getByRole('button', { name: '打开导航菜单' }))
    const drawer = document.getElementById('bm-mobile-drawer')
    expect(drawer).toBeTruthy()

    const texts = [...drawer!.querySelectorAll('a')].map((a) => a.textContent?.trim() ?? '')
    for (const [label] of LINKS) {
      expect(texts.some((t) => t.startsWith(label)), `抽屉缺 ${label}`).toBe(true)
    }
    for (const group of GROUPS) {
      for (const [label] of group.items) {
        expect(texts.some((t) => t.startsWith(label)), `抽屉缺 ${label}`).toBe(true)
      }
    }

    fireEvent.click(screen.getByRole('button', { name: '关闭导航菜单' }))
    expect(document.getElementById('bm-mobile-drawer')).toBeNull()
  })

  it('按 Esc 会收起移动端抽屉、分组下拉与账户下拉', () => {
    useAuthStore.setState({
      token: 't',
      user: { userId: 'u1', username: 'tester', role: 'USER', permissions: [] },
      isAuthenticated: true,
    })
    const { container } = renderNav()

    // 移动端抽屉
    fireEvent.click(screen.getByRole('button', { name: '打开导航菜单' }))
    expect(document.getElementById('bm-mobile-drawer')).toBeTruthy()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(document.getElementById('bm-mobile-drawer')).toBeNull()

    // 分组下拉
    const btn = groupButton(container, '内容')
    fireEvent.pointerEnter(btn.parentElement!)
    expect(btn.getAttribute('aria-expanded')).toBe('true')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(btn.getAttribute('aria-expanded')).toBe('false')

    // 账户下拉
    const accountTrigger = screen.getByRole('button', { name: /tester/ })
    fireEvent.click(accountTrigger)
    expect(accountTrigger.getAttribute('aria-expanded')).toBe('true')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(accountTrigger.getAttribute('aria-expanded')).toBe('false')
  })

  it('窄屏时搜索区靠右对齐，靠近汉堡按钮', () => {
    const { container } = renderNav()
    const linksWrap = container.querySelector('.bm-nav-links')
    expect(linksWrap?.className).toContain('max-lg:justify-end')
  })

  it('黑白模式切换按钮会同步切换 store 与 html.paper-light', () => {
    renderNav()
    const toggle = screen.getByRole('button', { name: '切换到浅色模式' })
    expect(document.documentElement.classList.contains('paper-light')).toBe(false)

    fireEvent.click(toggle)
    expect(useLayoutStore.getState().theme).toBe('light')
    expect(document.documentElement.classList.contains('paper-light')).toBe(true)
    expect(document.documentElement.dataset.theme).toBe('light')

    const back = screen.getByRole('button', { name: '切换到深色模式' })
    fireEvent.click(back)
    expect(useLayoutStore.getState().theme).toBe('dark')
    expect(document.documentElement.classList.contains('paper-light')).toBe(false)
    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})
