/**
 * 资源库左栏（LibrarySide）—— 7 个入口、选中态、收起态与 tooltip、窄屏 dialog 语义。
 *
 * 这组件 12-22 新加，之前没有任何测试（`ls src/components/library/*.test.*` 是 0）。
 * 本轮补上：左栏是资源库导航的唯一真源，href 改错或选中态判错，整个模块的
 * `?type=` 过滤都会错位，值得钉住。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LibrarySide } from './LibrarySide'

function renderSide(props: Partial<React.ComponentProps<typeof LibrarySide>> = {}, path = '/resources') {
  const merged = {
    collapsed: false,
    onToggle: vi.fn(),
    mobileOpen: false,
    onNavigate: vi.fn(),
    ...props,
  }
  const utils = render(
    <MemoryRouter initialEntries={[path]}>
      <LibrarySide {...merged} />
    </MemoryRouter>,
  )
  return { ...utils, props: merged }
}

/** 左栏 7 个入口（顺序照云盘：主目录 → 分类 → 分隔 → 素材库）。 */
const ENTRIES: Array<[label: string, href: string]> = [
  ['资源库', '/resources'],
  ['客户端整合', '/resources?type=CLIENT_PACK'],
  ['资源包', '/resources?type=RESOURCE_PACK'],
  ['光影包', '/resources?type=SHADER_PACK'],
  ['地图存档', '/resources?type=MAP_FILE'],
  ['规则文档', '/resources?type=RULE_DOCUMENT'],
  ['素材库', '/materials'],
]

describe('资源库左栏', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('展开态渲染 7 个入口且 href 正确', () => {
    renderSide()
    for (const [label, href] of ENTRIES) {
      const link = screen.getByRole('link', { name: label })
      expect(link.getAttribute('href')).toBe(href)
      expect(link.textContent).toContain(label)
    }
  })

  it('展开态显示品牌与「北冥资源库」', () => {
    renderSide()
    expect(screen.getByText('北冥资源库')).toBeTruthy()
  })

  it('默认选中「资源库」（无 type 参数时）', () => {
    renderSide()
    expect(screen.getByRole('link', { name: '资源库' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('link', { name: '客户端整合' }).getAttribute('aria-current')).toBeNull()
  })

  it('带 ?type=CLIENT_PACK 时选中「客户端整合」，而不是「资源库」', () => {
    renderSide({}, '/resources?type=CLIENT_PACK')
    expect(screen.getByRole('link', { name: '客户端整合' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('link', { name: '资源库' }).getAttribute('aria-current')).toBeNull()
  })

  it('/materials 选中「素材库」', () => {
    renderSide({}, '/materials')
    expect(screen.getByRole('link', { name: '素材库' }).getAttribute('aria-current')).toBe('page')
  })

  it('收起态只留图标（无文字 span），data-collapsed=true', () => {
    const { container } = renderSide({ collapsed: true })
    expect(container.querySelector('[data-library-side]')!.getAttribute('data-collapsed')).toBe('true')
    // 收起态 nav 项只剩图标：链接的 textContent 为空
    const navLinks = container.querySelectorAll('nav a')
    expect(navLinks.length).toBe(7)
    for (const a of navLinks) {
      expect(a.textContent?.trim() ?? '').toBe('')
    }
  })

  it('收起态 hover 出 tooltip 文字，移出消失', () => {
    renderSide({ collapsed: true })
    const first = screen.getByRole('link', { name: '资源包' })
    expect(screen.queryByRole('tooltip')).toBeNull()
    fireEvent.mouseEnter(first)
    expect(screen.getByRole('tooltip').textContent).toBe('资源包')
    fireEvent.mouseLeave(first)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('展开态 hover 不出 tooltip（文字已经在场）', () => {
    renderSide({ collapsed: false })
    fireEvent.mouseEnter(screen.getByRole('link', { name: '资源包' }))
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('窄屏抽屉打开时带 dialog 语义，桌面常驻不带', () => {
    const { container, rerender } = renderSide({ mobileOpen: false })
    expect(container.querySelector('[data-library-side]')!.getAttribute('role')).toBeNull()

    rerender(
      <MemoryRouter initialEntries={['/resources']}>
        <LibrarySide collapsed={false} onToggle={vi.fn()} mobileOpen onNavigate={vi.fn()} />
      </MemoryRouter>,
    )
    const aside = container.querySelector('[data-library-side]')!
    expect(aside.getAttribute('role')).toBe('dialog')
    expect(aside.getAttribute('aria-modal')).toBe('true')
  })

  it('点导航项会调 onNavigate（窄屏抽屉要靠它自动收起）', () => {
    const { props } = renderSide({ mobileOpen: true })
    fireEvent.click(screen.getByRole('link', { name: '资源包' }))
    expect(props.onNavigate).toHaveBeenCalledTimes(1)
  })
})
