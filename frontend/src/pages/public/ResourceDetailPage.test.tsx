/**
 * 资源详情 — 版本列表、下载票据、权限分叉、无版本空态、404 文案。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ApiError } from '../../types/api'
import type { ResourceDetailView } from '../../types/view-models'

const detail: ResourceDetailView = {
  resourceId: 'res-1',
  title: '生存客户端整合',
  slug: 'client-pack',
  type: 'CLIENT_PACK',
  category: '客户端',
  version: '1.2.0',
  summary: '开箱即用的整合包。',
  description: '包含常用模组。',
  visibility: 'PUBLIC',
  downloadAvailable: true,
  tags: ['整合包'],
  updatedAt: '2026-12-01T10:00:00Z',
  versions: [
    {
      versionId: 'ver-1',
      versionName: '1.2.0',
      minecraftVersions: ['1.20.1'],
      loader: 'Fabric',
      fileSizeBytes: 2048,
      releasedAt: '2026-12-01T10:00:00Z',
      downloadEntryId: 'entry-1',
      downloadAvailable: true,
    },
  ],
}

let authenticated = true
vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ isAuthenticated: authenticated, user: null, token: null, login: vi.fn(), logout: vi.fn() }),
}))

const getResourceDetail = vi.fn(async () => detail)
const downloadResource = vi.fn(async () => ({
  ticketId: 't-1',
  downloadUrl: 'https://example.com/client.zip',
  expiresAt: '2026-12-04T04:00:00Z',
}))

vi.mock('../../api/modules/public', () => ({
  getResourceDetail: () => getResourceDetail(),
  downloadResource: (...args: unknown[]) => downloadResource(...(args as [])),
}))

const favoriteResource = vi.fn(async () => ({ resourceId: 'res-1', favorited: true, favoritedAt: '2026-12-23T00:00:00Z' }))
const unfavoriteResource = vi.fn(async () => ({ resourceId: 'res-1', favorited: false }))
vi.mock('../../api/modules/resourceMarks', () => ({
  favoriteResource: () => favoriteResource(),
  unfavoriteResource: () => unfavoriteResource(),
}))

import { ResourceDetailPage } from './ResourceDetailPage'

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/resources/res-1']}>
      <Routes>
        <Route path="/resources/:id" element={<ResourceDetailPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('资源详情', () => {
  const openSpy = vi.fn()

  beforeEach(() => {
    authenticated = true
    getResourceDetail.mockClear()
    downloadResource.mockClear()
    favoriteResource.mockReset()
    unfavoriteResource.mockReset()
    favoriteResource.mockResolvedValue({ resourceId: 'res-1', favorited: true, favoritedAt: '2026-12-23T00:00:00Z' })
    unfavoriteResource.mockResolvedValue({ resourceId: 'res-1', favorited: false })
    getResourceDetail.mockResolvedValue(detail)
    downloadResource.mockResolvedValue({
      ticketId: 't-1',
      downloadUrl: 'https://example.com/client.zip',
      expiresAt: '2026-12-04T04:00:00Z',
    })
    openSpy.mockClear()
    vi.spyOn(window, 'open').mockImplementation(openSpy)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('渲染版本表并显示「下载」按钮', async () => {
    renderPage()
    expect((await screen.findAllByText(/1\.2\.0/)).length).toBeGreaterThan(0)
    expect(screen.getByText(/MC 1\.20\.1/)).toBeTruthy()
    expect(screen.getByText('Fabric')).toBeTruthy()
    expect(screen.getByText('2.0 KB')).toBeTruthy()
    expect(screen.getByRole('button', { name: /下载/ })).toBeTruthy()
  })

  it('点下载会先换票据再打开下载地址', async () => {
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: /下载/ }))

    await waitFor(() => expect(downloadResource).toHaveBeenCalledTimes(1))
    expect(downloadResource).toHaveBeenCalledWith(
      'res-1',
      'ver-1',
      expect.objectContaining({ downloadEntryId: 'entry-1' }),
    )
    expect(openSpy).toHaveBeenCalledWith('https://example.com/client.zip', '_blank', expect.any(String))
    expect(await screen.findByText(/已生成下载链接/)).toBeTruthy()
  })

  it('没有版本时明确说明还没上传文件', async () => {
    getResourceDetail.mockResolvedValue({ ...detail, versions: [] })
    renderPage()
    expect(await screen.findByText('还没有可下载的版本')).toBeTruthy()
  })

  it('未登录且资源需登录时，不显示下载按钮而引导登录', async () => {
    authenticated = false
    getResourceDetail.mockResolvedValue({ ...detail, visibility: 'AUTHENTICATED' })
    renderPage()
    expect(await screen.findByText('这个资源需要登录后才能下载。')).toBeTruthy()
    expect(screen.getByRole('link', { name: '去登录' })).toBeTruthy()
  })

  it('详情 404 时提示资源不存在或未公开', async () => {
    const notFound = new ApiError(43600, 'resource not found')
    getResourceDetail.mockRejectedValueOnce(notFound)
    renderPage()
    expect(await screen.findByText('这个资源不存在，或还没有公开。')).toBeTruthy()
  })

  it('下载失败时显示错误原因，不谎报成功', async () => {
    const failed = new ApiError(46630, 'cloudreve unavailable')
    downloadResource.mockRejectedValueOnce(failed)
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: /下载/ }))
    await waitFor(() => expect(screen.queryByText(/已生成下载链接/)).toBeNull())
    expect(await screen.findByText(/错误码 46630/)).toBeTruthy()
    expect(openSpy).not.toHaveBeenCalled()
  })

  /*
   * 收藏按钮 —— 判据是「按钮不骗人」：
   * 初始态只能读后端回的 favoritedByMe，不能靠收藏总数反推；
   * 点完刷新仍是已收藏；失败不翻状态。
   */
  it('初始态按后端 favoritedByMe 初始化，不靠计数反推', async () => {
    getResourceDetail.mockResolvedValue({ ...detail, favoritedByMe: true })
    renderPage()
    const button = await screen.findByRole('button', { name: /已收藏/ })
    expect(button.getAttribute('aria-pressed')).toBe('true')
  })

  it('未收藏时点一下调收藏接口并翻成已收藏', async () => {
    getResourceDetail.mockResolvedValue({ ...detail, favoritedByMe: false })
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: '收藏' }))
    await waitFor(() => expect(favoriteResource).toHaveBeenCalledTimes(1))
    expect(await screen.findByRole('button', { name: /已收藏/ })).toBeTruthy()
    expect(unfavoriteResource).not.toHaveBeenCalled()
  })

  it('已收藏时点一下取消收藏', async () => {
    getResourceDetail.mockResolvedValue({ ...detail, favoritedByMe: true })
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: /已收藏/ }))
    await waitFor(() => expect(unfavoriteResource).toHaveBeenCalledTimes(1))
    expect(await screen.findByRole('button', { name: '收藏' })).toBeTruthy()
  })

  it('收藏失败不翻按钮态（翻了就是骗用户说成功了）', async () => {
    getResourceDetail.mockResolvedValue({ ...detail, favoritedByMe: false })
    favoriteResource.mockRejectedValueOnce(new ApiError(43600, 'resource not found'))
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: '收藏' }))
    await waitFor(() => expect(favoriteResource).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('button', { name: /已收藏/ })).toBeNull()
    expect(await screen.findByText(/错误码 43600/)).toBeTruthy()
  })

  it('游客没有 favoritedByMe 时不显示「已收藏」，点了走登录', async () => {
    authenticated = false
    getResourceDetail.mockResolvedValue(detail)
    renderPage()
    const button = await screen.findByRole('button', { name: '收藏' })
    expect(button.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(button)
    expect(favoriteResource).not.toHaveBeenCalled()
  })
})
