/**
 * AppShell 浅宣纸（paper-light）范围边界测试：
 * 花蝉 2026-12-27 批准「已完成适配的玩家公开页无论是否登录统一浅宣纸水墨，
 * 后台 /ops 与未适配页面保持原样，避免半染」。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// 外壳内部子部件各自有接口/路由依赖，这里只测 AppShell 的纸色分支判定，用轻量桩替换
vi.mock('./PublicNav', () => ({ PublicNav: () => <nav data-testid="pub-nav" /> }))
vi.mock('./WaterDropSidebar', () => ({ WaterDropSidebar: () => <aside data-testid="water-drop" /> }))
vi.mock('./AdminSidebar', () => ({ AdminSidebar: () => <aside data-testid="admin-side" /> }))
vi.mock('./SiteFooter', () => ({ SiteFooter: () => <footer data-testid="site-foot" /> }))
vi.mock('../common/PixelWatermark', () => ({ PixelWatermark: () => <div data-testid="wm" /> }))
vi.mock('../community/InkWashBg', () => ({ InkWashBg: () => <div data-testid="ink-bg" /> }))
vi.mock('./PageErrorBoundary', () => ({
  PageErrorBoundary: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}))

import { AppShell } from './AppShell'
import { useAuthStore } from '../../store/authStore'

function renderShell(pathname: string, isAuthenticated: boolean) {
  useAuthStore.setState(
    isAuthenticated
      ? { isAuthenticated: true, token: 't', user: { username: 'u' } as never }
      : { isAuthenticated: false, token: null, user: null },
  )
  const { container } = render(
    <MemoryRouter>
      <AppShell pathname={pathname}>
        <div data-testid="content">正文</div>
      </AppShell>
    </MemoryRouter>,
  )
  const root = container.firstElementChild as HTMLElement
  return root.className.split(/\s+/)
}

describe('AppShell 浅宣纸 paper-light 放行范围', () => {
  beforeEach(() => {
    cleanup()
  })
  afterEach(() => {
    useAuthStore.setState({ isAuthenticated: false, token: null, user: null })
  })

  it('第二批适配过的公开页前缀（含子路径详情）未登录时也挂 paper-light', () => {
    for (const p of [
      '/search',
      '/announcements',
      '/announcements/abc-1',
      '/guides',
      '/guides/guide-1',
      '/status',
      '/members',
      '/members/m-1',
      '/map',
      '/activities',
      '/calendar',
      '/changelog',
      '/changelog/rel-9',
    ]) {
      expect(renderShell(p, false)).toContain('paper-light')
    }
  })

  it('未登录访问尚未纳入本批适配的路径（社区、资源详情、库壳）不挂 paper-light，防止白底白字', () => {
    for (const p of ['/community', '/community/boards/b1', '/resources/res-1', '/materials', '/drive', '/me/profile']) {
      const cls = renderShell(p, false)
      expect(cls).not.toContain('paper-light')
    }
  })

  it('精确前缀边界：/guides-fake 这类同前缀字符串不能误判为 /guides 子路由', () => {
    expect(renderShell('/guides-other', false)).not.toContain('paper-light')
  })

  it('已登录非 staff 路径维持浅纸；/admin /ops 后台与运维无论登录与否都保持深墨底', () => {
    expect(renderShell('/community', true)).toContain('paper-light')
    expect(renderShell('/guides', false)).toContain('paper-light')
    for (const p of ['/admin', '/admin/users', '/ops', '/ops/nodes']) {
      expect(renderShell(p, false)).not.toContain('paper-light')
      expect(renderShell(p, true)).not.toContain('paper-light')
    }
  })
})
