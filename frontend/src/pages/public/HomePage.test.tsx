/**
 * 首页测试（聚焦数据/空态/登录态切换，不测视差动效）：
 *   - 未登录：顶栏是首页内锚点 + 「登录」按钮，没有完整 PublicNav
 *   - 有服务器地址：首屏出现「复制地址，加入服务器」，状态块显示在线/人数
 *   - 没有地址：首屏不给「加入服务器」，改给「查看服务器状态」
 *   - 各区块空态：暂无公告/指南/资源/成员/活动/更新
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, fireEvent, render, screen, cleanup, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const emptyPage = { items: [], page: 1, pageSize: 10, total: 0 }

const pub = {
  getHome: vi.fn<() => Promise<unknown>>(async () => ({ sections: [] })),
  getServerOverview: vi.fn(async () => ({
    online: false,
    playerCount: 0,
    maxPlayers: 20,
    version: '',
    motd: '',
    lines: [] as { address: string; online: boolean }[],
  })),
  getContentItems: vi.fn(async (params?: unknown) => { void params; return emptyPage }),
  getGuides: vi.fn(async (params?: unknown) => { void params; return emptyPage }),
  getResources: vi.fn(async (params?: unknown) => { void params; return emptyPage }),
  getMembers: vi.fn(async (params?: unknown) => { void params; return emptyPage }),
  getActivities: vi.fn(async (params?: unknown) => { void params; return emptyPage }),
  getChangelogReleases: vi.fn(async (params?: unknown) => { void params; return emptyPage }),
}
vi.mock('../../api/modules/public', () => ({
  getHome: () => pub.getHome(),
  getServerOverview: () => pub.getServerOverview(),
  getContentItems: (p?: unknown) => pub.getContentItems(p),
  getGuides: (p?: unknown) => pub.getGuides(p),
  getResources: (p?: unknown) => pub.getResources(p),
  getMembers: (p?: unknown) => pub.getMembers(p),
  getActivities: (p?: unknown) => pub.getActivities(p),
  getChangelogReleases: (p?: unknown) => pub.getChangelogReleases(p),
}))

import { useAuthStore } from '../../store/authStore'
import { HomePage } from './HomePage'

function renderPage() {
  return render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  )
}

describe('HomePage 首页', () => {
  beforeEach(() => {
    cleanup()
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false })
    Object.values(pub).forEach((fn) => fn.mockClear())
    pub.getHome.mockImplementation(async () => ({ sections: [] }))
    pub.getServerOverview.mockImplementation(async () => ({
      online: false, playerCount: 0, maxPlayers: 20, version: '', motd: '', lines: [],
    }))
    pub.getContentItems.mockImplementation(async () => emptyPage)
    pub.getGuides.mockImplementation(async () => emptyPage)
    pub.getResources.mockImplementation(async () => emptyPage)
    pub.getMembers.mockImplementation(async () => emptyPage)
    pub.getActivities.mockImplementation(async () => emptyPage)
    pub.getChangelogReleases.mockImplementation(async () => emptyPage)
  })

  it('未登录显示品牌标题与登录入口', async () => {
    renderPage()
    expect(screen.getByText('山水之间，自有江湖')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '登录' })).toBeInTheDocument()
  })

  it('首页会读取已发布 HERO 绘卷，并将字幕交给绘卷展示层', async () => {
    pub.getHome.mockImplementation(async () => ({
      sections: [{
        type: 'HERO',
        story: {
          schemaVersion: 1,
          enabled: true,
          edition: 'C',
          titles: { A: '北冥', B: '入巷', C: '同渡', D: '阡陌', E: '夜行', F: '归舟', S: '补桥' },
          entries: [{ id: 'B01', scene: 'B', kind: 'M', topic: '融雪', text: '方块光照达到12，雪层就会融。', numbered: true }],
          encounters: [],
        },
      }],
    }))
    renderPage()
    await waitFor(() => expect(screen.getByTestId('home-scroll-story')).toBeInTheDocument())
    expect(screen.getByTestId('home-story-scene-B')).toHaveTextContent('方块光照达到12')
    expect(pub.getHome).toHaveBeenCalledTimes(1)
    expect(pub.getContentItems).not.toHaveBeenCalled()
    expect(pub.getGuides).not.toHaveBeenCalled()
    expect(pub.getResources).not.toHaveBeenCalled()
    expect(document.getElementById('announce')).toBeNull()
    expect(screen.getByTestId('home-story-scene-B').querySelector('a[href="/guides"]')).toBeTruthy()
    expect(screen.getByTestId('home-story-scene-C')).toHaveTextContent('服务器状态')
  })

  it('旧指南锚点直接进入初来，空字幕池不回填原型占位句', async () => {
    pub.getHome.mockResolvedValue({ sections: [{ type: 'HERO', story: {
      schemaVersion: 1, enabled: true, edition: 'C', entries: [], encounters: [],
      titles: { A: '北冥', B: '入巷', C: '同渡', D: '阡陌', E: '夜行', F: '归舟', S: '补桥' },
    } }] })
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    try {
      render(<MemoryRouter initialEntries={['/#guides']}><HomePage /></MemoryRouter>)
      const scene = await screen.findByTestId('home-story-scene-B')
      expect(scene.querySelector('.bm-text')).toBeNull()
      expect(scroll).toHaveBeenCalledWith({ top: window.innerHeight * 1.16, behavior: 'instant' })
    } finally { scroll.mockRestore() }
  })

  it('首页绘卷首幕使用 Blockwing 构图所需的视觉层和定稿文案', async () => {
    pub.getHome.mockImplementation(async () => ({
      sections: [{
        type: 'HERO',
        story: {
          schemaVersion: 1,
          enabled: true,
          edition: 'C',
          titles: { A: '北冥', B: '入巷', C: '同渡', D: '阡陌', E: '夜行', F: '归舟', S: '补桥' },
          entries: [],
          encounters: [],
        },
      }],
    }))

    renderPage()
    await waitFor(() => expect(screen.getByTestId('home-scroll-story')).toBeInTheDocument())

    expect(screen.getByTestId('home-story-scene-A')).toHaveAttribute('data-art', 'landscape')
    expect(document.querySelector('.bm-nav a[href="/"]')).toBeTruthy()
    expect(document.querySelector('.bm-drop [aria-label="切换章节"]')).toBeTruthy()
    expect(document.querySelector('.bm-top, .bm-dots, .bm-A .bm-text')).toBeNull()
    expect(screen.getByRole('img', { name: '北' })).toHaveAttribute('src', expect.stringContaining('A0'))
    expect(screen.getByRole('img', { name: '冥' })).toHaveAttribute('src', expect.stringContaining('A1'))
    expect(screen.getByRole('button', { name: /长按切换/ })).toBeInTheDocument()
    expect(document.querySelectorAll('.bm-orb')).toHaveLength(1)
    expect(document.querySelector('.bm-stage > .bm-orb')).toBeTruthy()
    expect(document.querySelector('.bm-scene .bm-orb')).toBeNull()
    expect(screen.queryByRole('button', { name: '日景' })).toBeNull()
    expect(screen.getByRole('button', { name: '登录' })).toBeInTheDocument()
    expect(document.querySelector('.bm-nav a[href="/status"]')).toBeTruthy()
  })

  it('绘卷滚动轨道有完整页面高度，白日四幕、夜卷六幕可切换', async () => {
    pub.getHome.mockImplementation(async () => ({
      sections: [{ type: 'HERO', story: {
        schemaVersion: 1, enabled: true, edition: 'C',
        titles: { A: '北冥', B: '入巷', C: '同渡', D: '阡陌', E: '夜行', F: '归舟', S: '补桥' },
        entries: [], encounters: [],
      } }],
    }))
    renderPage()
    await waitFor(() => expect(screen.getByTestId('home-scroll-story')).toBeInTheDocument())
    const track = screen.getByTestId('home-story-track')
    await waitFor(() => expect(Number.parseFloat((track as HTMLElement).style.height)).toBeGreaterThan(0))
    const orb = () => screen.getByRole('button', { name: /长按切换/ })
    const sky = orb()
    const hold = () => {
      vi.useFakeTimers()
      try {
        fireEvent.pointerDown(orb(), { button: 0, pointerId: 1, isPrimary: true })
        act(() => vi.advanceTimersByTime(700))
        fireEvent.pointerUp(orb(), { pointerId: 1 })
        fireEvent.click(orb())
      } finally { vi.useRealTimers() }
    }
    if (screen.queryByTestId('home-story-scene-F')) hold()
    await waitFor(() => expect(screen.getAllByTestId(/^home-story-scene-/)).toHaveLength(4))
    expect(screen.getAllByTestId(/^home-story-scene-/)).toHaveLength(4)
    fireEvent.pointerDown(orb(), { button: 0, pointerId: 1, isPrimary: true })
    fireEvent.pointerCancel(orb(), { pointerId: 1 })
    hold()
    expect(document.querySelector('dialog[open]')).toBeNull()
    await waitFor(() => expect(screen.getAllByTestId(/^home-story-scene-/)).toHaveLength(6))
    expect(screen.getAllByTestId(/^home-story-scene-/).map((scene) => scene.getAttribute('data-testid'))).toEqual([
      'home-story-scene-A', 'home-story-scene-B', 'home-story-scene-C', 'home-story-scene-D', 'home-story-scene-E', 'home-story-scene-F',
    ])
    expect(Number.parseFloat((track as HTMLElement).style.height)).toBeGreaterThan(5 * window.innerHeight)
    expect(orb()).toBe(sky)
    expect(track.querySelectorAll('.bm-orb')).toHaveLength(1)
  })

  it('没有服务器地址时首屏给「查看服务器状态」而不是加入服务器', async () => {
    renderPage()
    await waitFor(() =>
      expect(screen.getByRole('link', { name: '查看服务器状态' })).toBeInTheDocument(),
    )
    expect(screen.queryByText('复制地址，加入服务器')).not.toBeInTheDocument()
  })

  it('有服务器地址且在线时显示地址条与加入按钮', async () => {
    pub.getServerOverview.mockImplementation(async () => ({
      online: true,
      playerCount: 3,
      maxPlayers: 20,
      version: '1.20.1',
      motd: '欢迎来到北冥',
      lines: [{ address: 'mc.beiming.games', online: true }],
    }))
    renderPage()
    await waitFor(() => expect(screen.getByText('mc.beiming.games')).toBeInTheDocument())
    expect(screen.getByText('复制地址，加入服务器')).toBeInTheDocument()
    // 地址条下方的「在线 · 3/20 人 · 1.20.1」
    expect(screen.getByText(/在线 · 3\/20 人 · 1\.20\.1/)).toBeInTheDocument()
  })

  // 2026-12-13：线路已录入、采集器未接时后端返回 UNKNOWN。不能对访客断言「当前离线」。
  it('有地址但没有快照时首屏写「暂无实时数据」而不是「当前离线」', async () => {
    pub.getServerOverview.mockImplementation(async () => ({
      online: false,
      playerCount: 0,
      maxPlayers: 0,
      version: '',
      motd: '',
      statusKnown: false,
      lines: [{ address: 'v4.mc-4.beiming.games', online: false }],
    }))
    renderPage()
    await waitFor(() => expect(screen.getByText('v4.mc-4.beiming.games')).toBeInTheDocument())
    expect(screen.getByText('地址已公布 · 实时状态待采集')).toBeInTheDocument()
    expect(screen.queryByText('当前离线')).not.toBeInTheDocument()
  })

  // 2026-12-13：探测跑过、但一条线路都没连上。这跟「还没开始采集」是两件事，
  // 页面不能糊成同一句「待采集」，也不能升级成「当前离线」——我们并不知道它挂没挂。
  it('探测跑过但一条没通时写「无法确认状态」', async () => {
    pub.getServerOverview.mockImplementation(async () => ({
      online: false,
      playerCount: 0,
      maxPlayers: 0,
      version: '',
      motd: '',
      statusKnown: false,
      degradeReasons: ['NO_REACHABLE_TARGET'],
      lines: [{ address: 'v4.mc-4.beiming.games', online: false }],
    }))
    renderPage()
    await waitFor(() => expect(screen.getByText('v4.mc-4.beiming.games')).toBeInTheDocument())
    expect(screen.getByText('无法确认状态 · 探测未连通')).toBeInTheDocument()
    expect(screen.queryByText('地址已公布 · 实时状态待采集')).not.toBeInTheDocument()
    expect(screen.queryByText('当前离线')).not.toBeInTheDocument()
  })

  it('有快照且离线时才写「当前离线」', async () => {
    pub.getServerOverview.mockImplementation(async () => ({
      online: false,
      playerCount: 0,
      maxPlayers: 20,
      version: '',
      motd: '',
      statusKnown: true,
      lines: [{ address: 'v4.mc-4.beiming.games', online: false }],
    }))
    renderPage()
    await waitFor(() => expect(screen.getByText('当前离线')).toBeInTheDocument())
  })

  it('各内容区块为空时显示对应空态', async () => {
    renderPage()
    await waitFor(() => expect(screen.getByText('暂无公告')).toBeInTheDocument())
    expect(screen.getByText('暂无指南')).toBeInTheDocument()
    expect(screen.getByText('暂无资源')).toBeInTheDocument()
    expect(screen.getByText('暂无成员')).toBeInTheDocument()
    expect(screen.getByText('暂无活动')).toBeInTheDocument()
    expect(screen.getByText('暂无更新')).toBeInTheDocument()
  })
})
