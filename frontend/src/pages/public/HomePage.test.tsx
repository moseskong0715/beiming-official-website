import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, fireEvent, render, screen, cleanup, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const published = {
  schemaVersion: 1, enabled: true, edition: 'C',
  titles: { A: '北冥', B: '入巷', C: '同渡', D: '阡陌', E: '夜行', F: '归舟', S: '补桥' },
  entries: [{ id: 'B01', scene: 'B', kind: 'M', topic: '测试', text: '迟到的字幕', numbered: false }],
  encounters: [],
}
const overview = {
  online: false, playerCount: 3, maxPlayers: 20, version: '1.20.1', motd: '',
  lines: [] as { address: string; online: boolean; primary?: boolean }[],
  statusKnown: false, degradeReasons: [] as string[],
}
const emptyPage = { items: [], page: 1, pageSize: 10, total: 0 }

const pub = {
  getHome: vi.fn<() => Promise<unknown>>(async () => ({ sections: [] })),
  getServerOverview: vi.fn(async () => overview),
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
    pub.getServerOverview.mockResolvedValue(overview)
    pub.getContentItems.mockImplementation(async () => emptyPage)
    pub.getGuides.mockImplementation(async () => emptyPage)
    pub.getResources.mockImplementation(async () => emptyPage)
    pub.getMembers.mockImplementation(async () => emptyPage)
    pub.getActivities.mockImplementation(async () => emptyPage)
    pub.getChangelogReleases.mockImplementation(async () => emptyPage)
  })

  it('未登录首屏直接显示绘卷与登录入口', async () => {
    renderPage()
    expect(screen.getByTestId('home-scroll-story')).toBeInTheDocument()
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
    await waitFor(() => expect(screen.getByTestId('home-story-scene-B')).toHaveTextContent('方块光照达到12'))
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

  it('配置和概览都未返回时就展示绘卷，内容迟到不替换舞台或重置昼夜', async () => {
    let publish!: (value: unknown) => void
    pub.getHome.mockImplementation(() => new Promise(resolve => { publish = resolve }))
    pub.getServerOverview.mockImplementation(() => new Promise(() => {}))
    renderPage()
    const stage = screen.getByTestId('home-scroll-story')
    const orb = screen.getByRole('button', { name: /长按切换/ })
    const book = document.querySelector('dialog')!
    expect(document.querySelector('.bm-nav')).toBeTruthy()
    expect(document.querySelector('.bm-drop .bm-chapters')).toBeTruthy()
    expect(stage.querySelector('.bm-text, .bm-stamps, .bm-note')).toBeNull()
    expect(document.querySelector('nav a[href="#status"], #status, footer')).toBeNull()
    fireEvent.click(screen.getByText('夜景'))
    expect(stage).toHaveClass('bm-night')
    await act(async () => publish({ data: { sections: [{ type: 'HERO', story: published }] } }))
    expect(screen.getByTestId('home-scroll-story')).toBe(stage)
    expect(document.querySelector('.bm-orb')).toBe(orb)
    expect(document.querySelector('dialog')).toBe(book)
    expect(stage).toHaveClass('bm-night')
    expect(screen.getByTestId('home-story-scene-B')).toHaveTextContent('迟到的字幕')
    expect(book).toHaveTextContent('入巷')
    fireEvent.click(screen.getByText('日景'))
    expect(screen.getByTestId('home-story-scene-B')).toHaveTextContent('迟到的字幕')
    expect(pub.getHome).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['未发布', { version: 0, sections: [], degraded: true }],
    ['旧配置', { sections: [{ type: 'HERO' }] }],
    ['区块关闭', { sections: [{ type: 'HERO', enabled: false, story: published }] }],
    ['内容关闭', { sections: [{ type: 'HERO', story: { ...published, enabled: false } }] }],
    ['配置损坏', { sections: [{ type: 'HERO', story: { ...published, entries: null } }] }],
    ['请求失败', new Error('offline')],
  ] as const)('%s 时只省略动态内容，首页业务仍走绘卷入口', async (_, response) => {
    if (response instanceof Error) pub.getHome.mockRejectedValue(response)
    else pub.getHome.mockResolvedValue(response)
    renderPage()
    await act(async () => { await pub.getHome.mock.results[0].value.catch(() => undefined) })
    const stage = screen.getByTestId('home-scroll-story')
    expect(stage.querySelector('.bm-orb')).toBeTruthy()
    expect(stage.querySelector('.bm-text, .bm-note, .bm-stamps')).toBeNull()
    expect(stage.querySelector('dialog')).not.toHaveTextContent('入巷')
    expect(screen.getByRole('button', { name: '登录' })).toBeInTheDocument()
    expect(document.querySelector('nav a[href="#status"], #status, #announce, #guides, footer')).toBeNull()
    for (const path of ['/guides', '/resources', '/members', '/status']) {
      expect(stage.querySelector(`a[href="${path}"]`)).toBeTruthy()
    }
    for (const fn of [pub.getContentItems, pub.getGuides, pub.getResources, pub.getMembers, pub.getActivities, pub.getChangelogReleases]) {
      expect(fn).not.toHaveBeenCalled()
    }
  })

  it('概览请求失败不影响绘卷内容，保留状态页链接，不报离线', async () => {
    pub.getServerOverview.mockRejectedValue(new Error('offline'))
    pub.getHome.mockResolvedValue({ sections: [{ type: 'HERO', story: published }] })
    renderPage()
    await screen.findByText('迟到的字幕')
    expect(screen.getByTestId('home-story-scene-A').querySelector('a[href="/status"]')).toBeTruthy()
    expect(screen.getByTestId('home-story-scene-C')).toHaveTextContent('暂无数据')
    expect(screen.queryByRole('button', { name: /复制地址/ })).toBeNull()
  })

  it.each([
    [true, true, [], '3 / 20 人在线 · 1.20.1'],
    [false, false, [], '实时状态待采集'],
    [false, false, ['NO_REACHABLE_TARGET'], '无法确认状态 · 探测未连通'],
    [false, true, [], '当前离线'],
  ] as const)('概览独立显示 %s / %s / %j / %s', async (online, statusKnown, reasons, expected) => {
    pub.getServerOverview.mockResolvedValue({ ...overview, online, statusKnown, degradeReasons: [...reasons] })
    renderPage()
    await waitFor(() => expect(screen.getByTestId('home-story-scene-C')).toHaveTextContent(expected))
    if (!statusKnown) expect(screen.getByTestId('home-story-scene-C')).not.toHaveTextContent('当前离线')
    expect(screen.getByRole('link', { name: /查看服务器状态/ })).toBeInTheDocument()
  })

  it.each([
    [true, true, 'primary.test'], [false, true, 'online.test'], [false, false, 'first.test'],
  ] as const)('只复制优先线路 %s / %s / %s，剪贴板不可用时允许手动复制', async (primary, online, expected) => {
    pub.getServerOverview.mockResolvedValue({ ...overview, lines: [
      { address: ' ', primary: true, online: true }, { address: 'first.test', online: false },
      { address: 'online.test', online }, { address: 'primary.test', primary, online: false },
    ] })
    const prompt = vi.spyOn(window, 'prompt').mockReturnValue(null)
    try {
      renderPage()
      fireEvent.click(await screen.findByRole('button', { name: `复制地址 · ${expected}` }))
      await waitFor(() => expect(prompt).toHaveBeenCalledWith('复制服务器地址', expected))
    } finally { prompt.mockRestore() }
  })
})
