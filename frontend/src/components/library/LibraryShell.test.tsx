/**
 * 资源库外壳（LibraryShell）—— 折叠持久化、窄屏两套状态互不污染、Esc 关闭、遮罩。
 *
 * 12-23 修过一轮：窄屏下 232 常驻左栏会让正文只剩 143px；桌面 `collapsed`
 * （宽度变形 232↔78）和窄屏 `mobileOpen`（位移进出）必须是两个独立 state。
 * 这里把「点收起箭头在窄屏不写盘」「点导航项自动关抽屉」两条钉住。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const getMyProfile = vi.fn(async () => ({ avatarUrl: null as string | null }))
vi.mock('../../api/modules/account', () => ({ getMyProfile: () => getMyProfile() }))
vi.mock('../../hooks/useCurrentUser', () => ({ useCurrentUser: () => null }))

import { LibraryShell } from './LibraryShell'

function renderShell(props: Partial<React.ComponentProps<typeof LibraryShell>> = {}) {
  return render(
    <MemoryRouter initialEntries={['/resources']}>
      <LibraryShell trail={['资源库']} {...props}>
        <div>正文</div>
      </LibraryShell>
    </MemoryRouter>,
  )
}

/** 按 query 覆写 matchMedia（jsdom 默认一律不匹配）。 */
function stubMatchMedia(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    value: (query: string) => ({
      matches,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
    configurable: true,
    writable: true,
  })
}

const realMatchMedia = window.matchMedia

describe('资源库外壳', () => {
  beforeEach(() => {
    localStorage.clear()
    stubMatchMedia(false) // 默认桌面宽屏
  })
  afterEach(() => {
    stubMatchMedia(true) // 还原成 setup.ts 的默认（不匹配）
    window.matchMedia = realMatchMedia
  })

  it('渲染外壳、面包屑「首页 / 资源库」与正文', () => {
    const { container } = renderShell()
    expect(container.querySelector('[data-library-shell]')).toBeTruthy()
    expect(container.querySelector('[data-content-ish]')).toBeNull() // 不塞私有 data
    expect(screen.getByText('正文')).toBeTruthy()
    const crumb = container.querySelector('nav[aria-label="当前位置"]')!
    expect(crumb.textContent!.replace(/\s+/g, '')).toBe('首页/资源库')
  })

  it('没有底部状态栏、没有 footer', () => {
    const { container } = renderShell()
    expect(container.querySelectorAll('footer').length).toBe(0)
    expect(container.textContent).not.toContain('空白处拖动可框选')
  })

  it('桌面：点「收起侧栏」写 localStorage 并收起', () => {
    const { container } = renderShell()
    expect(container.querySelector('[data-library-side]')!.getAttribute('data-collapsed')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: '收起侧栏' }))
    expect(container.querySelector('[data-library-side]')!.getAttribute('data-collapsed')).toBe('true')
    expect(localStorage.getItem('library_side_collapsed')).toBe('1')
  })

  it('折叠偏好落盘，重挂后仍保持收起', () => {
    const first = renderShell()
    fireEvent.click(screen.getByRole('button', { name: '收起侧栏' }))
    first.unmount()

    const { container } = renderShell()
    expect(container.querySelector('[data-library-side]')!.getAttribute('data-collapsed')).toBe('true')
  })

  it('窄屏：点「收起侧栏」只关抽屉、不写盘', () => {
    stubMatchMedia(true)
    const { container } = renderShell()
    // 先拉出窄屏抽屉
    fireEvent.click(screen.getByRole('button', { name: '打开资源库导航' }))
    expect(container.querySelector('[data-library-side]')!.getAttribute('role')).toBe('dialog')

    fireEvent.click(screen.getByRole('button', { name: '收起侧栏' }))
    expect(localStorage.getItem('library_side_collapsed')).toBeNull()
    expect(container.querySelector('[data-library-side]')!.getAttribute('role')).toBeNull()
  })

  it('窄屏：菜单键 aria-expanded 跟着抽屉开合', () => {
    stubMatchMedia(true)
    renderShell()
    const menu = screen.getByRole('button', { name: '打开资源库导航' })
    expect(menu.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(menu)
    expect(menu.getAttribute('aria-expanded')).toBe('true')
  })

  it('窄屏：抽屉打开时按 Esc 关掉', () => {
    stubMatchMedia(true)
    const { container } = renderShell()
    fireEvent.click(screen.getByRole('button', { name: '打开资源库导航' }))
    expect(container.querySelector('[data-library-side]')!.getAttribute('role')).toBe('dialog')

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(container.querySelector('[data-library-side]')!.getAttribute('role')).toBeNull()
  })

  it('窄屏：抽屉打开时有遮罩，点遮罩关掉', () => {
    stubMatchMedia(true)
    const { container } = renderShell()
    fireEvent.click(screen.getByRole('button', { name: '打开资源库导航' }))
    const mask = screen.getByRole('button', { name: '关闭资源库导航' })
    fireEvent.click(mask)
    expect(container.querySelector('[data-library-side]')!.getAttribute('role')).toBeNull()
  })

  it('窄屏：点导航项后抽屉自动收起', () => {
    stubMatchMedia(true)
    const { container } = renderShell()
    fireEvent.click(screen.getByRole('button', { name: '打开资源库导航' }))
    fireEvent.click(screen.getByRole('link', { name: '资源包' }))
    expect(container.querySelector('[data-library-side]')!.getAttribute('role')).toBeNull()
  })

  it('actions / bar 原样渲染', () => {
    renderShell({ actions: <span>共 3 份资源</span>, bar: <div>筛选条</div> })
    expect(screen.getByText('共 3 份资源')).toBeTruthy()
    expect(screen.getByText('筛选条')).toBeTruthy()
  })

  it('右抽屉展开时按 Esc 收起，并写回 localStorage=false', () => {
    const { container } = renderShell()
    // 默认收起（62）：点空白条 / 触发 onOpen 展开
    const gap = container.querySelector('.library-rail-gap')!
    fireEvent.click(gap)
    expect(container.querySelector('[data-library-rail]')!.getAttribute('data-open')).toBe('true')

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(container.querySelector('[data-library-rail]')!.getAttribute('data-open')).toBe('false')
    expect(localStorage.getItem('library_rail_open')).toBe('0')
  })
})
