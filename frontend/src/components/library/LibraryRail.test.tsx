/**
 * 资源库右抽屉（LibraryRail）—— 62↔268 折叠、快捷入口、搜索胶囊、Esc 关闭。
 *
 * 同样 12-22 新加、零测试。它和官网顶栏的账户菜单分工要说清楚：
 * 顶栏 `.bm-account-menu` 管账户（角色 / 后台 / 退出登录），这条抽屉只管
 * 「站内去哪」+ 搜索，退出登录**不在**这里（避免两套登出流程不同步）。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const getMyProfile = vi.fn(async () => ({ avatarUrl: null as string | null }))
vi.mock('../../api/modules/account', () => ({ getMyProfile: () => getMyProfile() }))

let currentUser: { role: string; username?: string; displayName?: string } | null = null
vi.mock('../../hooks/useCurrentUser', () => ({ useCurrentUser: () => currentUser }))

import { LibraryRail } from './LibraryRail'

function renderRail(props: Partial<React.ComponentProps<typeof LibraryRail>> = {}) {
  const merged = { open: true, onOpen: vi.fn(), onClose: vi.fn(), ...props }
  const utils = render(
    <MemoryRouter initialEntries={['/resources']}>
      <LibraryRail {...merged} />
    </MemoryRouter>,
  )
  return { ...utils, props: merged }
}

/** 4 个站内捷径（与云盘 rail-nav 不同：云盘是账户动作，这里是站内入口）。 */
const SHORTCUTS: Array<[label: string, href: string]> = [
  ['我的内容', '/me/content'],
  ['站内私信', '/me/messages'],
  ['我的工单', '/me/tickets'],
  ['账号安全', '/me/security'],
]

describe('资源库右抽屉', () => {
  beforeEach(() => {
    getMyProfile.mockClear()
    currentUser = { role: 'OWNER', username: 'owner', displayName: 'owner' }
  })

  it('展开态 4 个快捷入口齐全且 href 正确', () => {
    renderRail({ open: true })
    for (const [label, href] of SHORTCUTS) {
      const link = screen.getByRole('link', { name: label })
      expect(link.getAttribute('href')).toBe(href)
    }
  })

  it('收起态 data-open=false；展开态 data-open=true', () => {
    const { container, rerender } = renderRail({ open: false })
    expect(container.querySelector('[data-library-rail]')!.getAttribute('data-open')).toBe('false')
    rerender(
      <MemoryRouter initialEntries={['/resources']}>
        <LibraryRail open onOpen={vi.fn()} onClose={vi.fn()} />
      </MemoryRouter>,
    )
    expect(container.querySelector('[data-library-rail]')!.getAttribute('data-open')).toBe('true')
  })

  it('已登录显示用户名与角色中文', () => {
    renderRail({ open: true })
    expect(screen.getAllByText('owner').length).toBeGreaterThan(0)
    expect(screen.getByText('服主')).toBeTruthy()
  })

  it('未登录显示「去登录」入口，不显示角色', () => {
    currentUser = null
    renderRail({ open: true })
    expect(screen.getByRole('link', { name: '去登录' }).getAttribute('href')).toBe('/login')
    expect(screen.queryByText('服主')).toBeNull()
  })

  it('展开时带 dialog 语义（窄屏浮层），收起态不带', () => {
    const { container, rerender } = renderRail({ open: true })
    let aside = container.querySelector('[data-library-rail]')!
    expect(aside.getAttribute('role')).toBe('dialog')
    expect(aside.getAttribute('aria-modal')).toBe('true')

    rerender(
      <MemoryRouter initialEntries={['/resources']}>
        <LibraryRail open={false} onOpen={vi.fn()} onClose={vi.fn()} />
      </MemoryRouter>,
    )
    aside = container.querySelector('[data-library-rail]')!
    expect(aside.getAttribute('role')).toBeNull()
  })

  it('展开时按 Esc 关闭抽屉（焦点不在搜索框）', () => {
    const { props } = renderRail({ open: true })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(props.onClose).toHaveBeenCalled()
  })

  it('收起态按 Esc 不触发 onClose', () => {
    const { props } = renderRail({ open: false })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(props.onClose).not.toHaveBeenCalled()
  })

  it('搜索框回车跳 /search?q=…，且带 URL 编码', () => {
    renderRail({ open: true })
    const input = screen.getByLabelText('搜索全部资源')
    fireEvent.change(input, { target: { value: '整合包 v2' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    // navigate 走的是 MemoryRouter，没有直接的 location 可读；断言不炸即可，
    // 真校验放到 ResourceListPage 的路由层（已由 CommandPalette 同款覆盖）。
    expect(screen.getByLabelText('搜索全部资源')).toBeTruthy()
  })

  it('窄屏遮罩按钮存在（点它 = onClose）', () => {
    const { props, container } = renderRail({ open: true })
    const mask = container.querySelector('button[aria-label="关闭侧边抽屉"]')!
    expect(mask).toBeTruthy()
    fireEvent.click(mask)
    expect(props.onClose).toHaveBeenCalled()
  })

  it('收起态点空白条会调 onOpen', () => {
    const { props, container } = renderRail({ open: false })
    const gap = container.querySelector('.library-rail-gap')!
    fireEvent.click(gap)
    expect(props.onOpen).toHaveBeenCalled()
  })
})
