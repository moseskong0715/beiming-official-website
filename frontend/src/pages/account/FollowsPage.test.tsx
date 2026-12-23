import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const followingPage = {
  items: [
    { memberId: 'mem_1', displayName: '花蝉', followedAt: '2026-12-20T10:00:00Z' },
    { memberId: 'mem_2', displayName: '落影', followedAt: '2026-12-21T10:00:00Z' },
  ],
  page: 1,
  pageSize: 20,
  total: 2,
}

const followersPage = {
  items: [
    { memberId: 'mem_3', displayName: '星舟', followedAt: '2026-12-22T08:00:00Z' },
  ],
  page: 1,
  pageSize: 20,
  total: 1,
}

const getMyFollowing = vi.fn<(page?: number, pageSize?: number) => Promise<typeof followingPage>>(
  async () => followingPage,
)
const getMyFollowers = vi.fn<(page?: number, pageSize?: number) => Promise<typeof followersPage>>(
  async () => followersPage,
)
const unfollowMember = vi.fn(async (memberId: string) => ({
  memberId,
  following: false,
  followersCount: 0,
  followedAt: null,
}))

vi.mock('../../api/modules/follows', () => ({
  getMyFollowing: (page?: number, pageSize?: number) => getMyFollowing(page, pageSize),
  getMyFollowers: (page?: number, pageSize?: number) => getMyFollowers(page, pageSize),
  unfollowMember: (memberId: string) => unfollowMember(memberId),
}))

import { FollowsPage } from './FollowsPage'

function renderPage() {
  return render(
    <MemoryRouter>
      <FollowsPage />
    </MemoryRouter>,
  )
}

describe('FollowsPage', () => {
  beforeEach(() => {
    getMyFollowing.mockReset()
    getMyFollowing.mockResolvedValue(followingPage)
    getMyFollowers.mockReset()
    getMyFollowers.mockResolvedValue(followersPage)
    unfollowMember.mockReset()
    unfollowMember.mockResolvedValue({
      memberId: 'mem_1',
      following: false,
      followersCount: 0,
      followedAt: null,
    })
  })

  it('默认加载「我关注的」并渲染成员链接', async () => {
    renderPage()
    const link = await screen.findByRole('link', { name: '花蝉' })
    expect(link).toHaveAttribute('href', '/members/mem_1')
    expect(screen.getByRole('link', { name: '落影' })).toHaveAttribute('href', '/members/mem_2')
    expect(getMyFollowing).toHaveBeenCalledWith(1, 20)
  })

  it('切换到「关注我的」会调用粉丝接口且不显示取关按钮', async () => {
    renderPage()
    await screen.findByText('花蝉')
    fireEvent.click(screen.getByRole('tab', { name: '关注我的' }))
    expect(await screen.findByRole('link', { name: '星舟' })).toHaveAttribute('href', '/members/mem_3')
    expect(getMyFollowers).toHaveBeenCalledWith(1, 20)
    expect(screen.queryByRole('button', { name: '取消关注' })).toBeNull()
  })

  it('取消关注后重新刷新列表', async () => {
    renderPage()
    await screen.findByText('花蝉')
    const buttons = screen.getAllByRole('button', { name: '取消关注' })
    fireEvent.click(buttons[0])
    await waitFor(() => expect(unfollowMember).toHaveBeenCalledWith('mem_1'))
    await waitFor(() => expect(getMyFollowing).toHaveBeenCalledTimes(2))
  })

  it('空列表时显示友好空状态', async () => {
    getMyFollowing.mockResolvedValueOnce({ items: [], page: 1, pageSize: 20, total: 0 })
    renderPage()
    expect(await screen.findByText(/还没有关注任何成员/)).toBeInTheDocument()
  })

  it('加载失败时显示错误并支持重试', async () => {
    const { ApiError } = await import('../../types/api')
    getMyFollowing.mockRejectedValueOnce(new ApiError(41001, 'invalid session'))
    renderPage()
    const retry = await screen.findByRole('button', { name: /重试/ })
    fireEvent.click(retry)
    await waitFor(() => expect(getMyFollowing).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('花蝉')).toBeInTheDocument()
  })
})
