/**
 * 资源库抽屉的「下载记录 / 收藏」两段。
 *
 * 口径（docs/api-reference.md 2026-12-23 定）：
 * - 未登录不请求接口，只显示提示 —— 不发请求就不产生 401 噪声；
 * - 两段各自独立降级：收藏接口挂了不能把下载记录一起清空；
 * - 收藏列表只含仍公开的资源，空列表要说明原因（不是丢数据）。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const getMyDownloads = vi.fn()
const getMyFavorites = vi.fn()
vi.mock('../../api/modules/resourceMarks', () => ({
  getMyDownloads: (...args: unknown[]) => getMyDownloads(...args),
  getMyFavorites: (...args: unknown[]) => getMyFavorites(...args),
}))

let currentUser: { role: string; username?: string; displayName?: string } | null = null
vi.mock('../../hooks/useCurrentUser', () => ({ useCurrentUser: () => currentUser }))

import { LibraryRailMarks } from './LibraryRailMarks'

function renderMarks() {
  return render(
    <MemoryRouter initialEntries={['/resources']}>
      <LibraryRailMarks />
    </MemoryRouter>,
  )
}

const downloadRecord = {
  ticketId: 'ticket-1',
  resourceId: 'res-public-client',
  resourceTitle: 'Public Client',
  resourceSlug: 'public-client',
  versionId: 'ver-client-1',
  versionName: '1.0.0',
  downloadEntryId: 'entry-ver-client-1',
  provider: 'CLOUDREVE_SHARE',
  result: 'SUCCESS',
  degraded: false,
  clientLabel: null,
  createdAt: new Date().toISOString(),
}

const favoriteItem = {
  resourceId: 'res-public-client',
  slug: 'public-client',
  type: 'CLIENT_PACK',
  title: 'Public Client',
  summary: 'summary',
  coverUrl: null,
  visibility: 'PUBLIC',
  publishedAt: '2026-05-22T00:00:00Z',
  updatedAt: '2026-05-22T00:00:00Z',
  downloads: 3,
  favoritedAt: new Date().toISOString(),
}

describe('资源库抽屉的下载记录 / 收藏', () => {
  beforeEach(() => {
    getMyDownloads.mockReset()
    getMyFavorites.mockReset()
    getMyDownloads.mockResolvedValue({ items: [], page: 1, pageSize: 10, total: 0 })
    getMyFavorites.mockResolvedValue({ items: [], page: 1, pageSize: 10, total: 0 })
    currentUser = { role: 'USER', username: 'player', displayName: 'player' }
  })

  it('未登录时不请求接口，只显示登录提示', async () => {
    currentUser = null
    renderMarks()
    expect(screen.getByText('登录后可查看下载记录与收藏。')).toBeTruthy()
    expect(getMyDownloads).not.toHaveBeenCalled()
    expect(getMyFavorites).not.toHaveBeenCalled()
  })

  it('登录后拉两段数据，折叠态显示计数徽章', async () => {
    getMyDownloads.mockResolvedValue({ items: [downloadRecord], page: 1, pageSize: 10, total: 4 })
    getMyFavorites.mockResolvedValue({ items: [favoriteItem], page: 1, pageSize: 10, total: 1 })
    renderMarks()
    await waitFor(() => expect(screen.getByText('4')).toBeTruthy())
    expect(screen.getByText('1')).toBeTruthy()
    expect(getMyDownloads).toHaveBeenCalledWith(10)
    expect(getMyFavorites).toHaveBeenCalledWith(10)
  })

  it('展开下载记录后能看到资源名，链接指向详情页', async () => {
    getMyDownloads.mockResolvedValue({ items: [downloadRecord], page: 1, pageSize: 10, total: 1 })
    renderMarks()
    await waitFor(() => expect(screen.getByText('1')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: /下载记录/ }))
    const link = screen.getByRole('link', { name: 'Public Client' })
    expect(link.getAttribute('href')).toBe('/resources/res-public-client')
  })

  it('空态文案区分「没下载过」和「没收藏过」', async () => {
    renderMarks()
    await waitFor(() => expect(getMyDownloads).toHaveBeenCalled())
    fireEvent.click(screen.getByRole('button', { name: /下载记录/ }))
    expect(screen.getByText('还没有下载过文件')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /我的收藏/ }))
    expect(screen.getByText('还没有收藏文件')).toBeTruthy()
  })

  it('收藏接口失败时下载记录仍然显示（两段独立降级）', async () => {
    getMyDownloads.mockResolvedValue({ items: [downloadRecord], page: 1, pageSize: 10, total: 1 })
    getMyFavorites.mockRejectedValue(new Error('boom'))
    renderMarks()
    await waitFor(() => expect(screen.getByText('1')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: /下载记录/ }))
    expect(screen.getByRole('link', { name: 'Public Client' })).toBeTruthy()
  })

  it('资源已被删除的下载记录不可点，只留标识', async () => {
    getMyDownloads.mockResolvedValue({
      items: [{ ...downloadRecord, resourceTitle: null, resourceSlug: null }],
      page: 1,
      pageSize: 10,
      total: 1,
    })
    renderMarks()
    await waitFor(() => expect(screen.getByText('1')).toBeTruthy())
    fireEvent.click(screen.getByRole('button', { name: /下载记录/ }))
    expect(screen.queryByRole('link', { name: /res-public-client/ })).toBeNull()
    expect(screen.getByText('res-public-client')).toBeTruthy()
  })
})
