/**
 * 通知中心 — 未读数、状态筛选、标记已读/归档、401 引导登录、空态。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ApiError } from '../../types/api'

const notifications = [
  {
    notificationId: 'n-1',
    title: '你的白名单申请已通过',
    body: '可以进服了。',
    read: false,
    archived: false,
    createdAt: '2026-12-04T01:00:00Z',
    type: 'WHITELIST',
    riskLevel: 'LOW',
  },
  {
    notificationId: 'n-2',
    title: '考核结果已发布',
    body: '请到考核页查看成绩。',
    read: true,
    archived: false,
    createdAt: '2026-12-03T01:00:00Z',
    type: 'EXAM',
    riskLevel: 'MEDIUM',
  },
]

const getMyNotifications = vi.fn<
  (params?: Record<string, unknown>) => Promise<{
    items: Array<Record<string, unknown>>
    page: number
    pageSize: number
    total: number
  }>
>(async () => ({
  items: notifications,
  page: 1,
  pageSize: 20,
  total: notifications.length,
}))
const getUnreadCount = vi.fn(async () => ({ unreadCount: 1 }))
const markNotificationRead = vi.fn<(id: string) => Promise<Record<string, unknown>>>(async () => ({}))
const markAllNotificationsRead = vi.fn(async () => ({ updatedCount: 1 }))
const archiveNotification = vi.fn<(id: string) => Promise<Record<string, unknown>>>(async () => ({}))

vi.mock('../../api/modules/account', () => ({
  getMyNotifications: (params?: Record<string, unknown>) => getMyNotifications(params),
  getUnreadCount: () => getUnreadCount(),
  markNotificationRead: (id: string) => markNotificationRead(id),
  markAllNotificationsRead: () => markAllNotificationsRead(),
  archiveNotification: (id: string) => archiveNotification(id),
}))

import { NotificationPage } from './NotificationPage'

function renderPage() {
  return render(
    <MemoryRouter>
      <NotificationPage />
    </MemoryRouter>,
  )
}

describe('通知中心', () => {
  beforeEach(() => {
    getMyNotifications.mockClear()
    getUnreadCount.mockClear()
    markNotificationRead.mockClear()
    archiveNotification.mockClear()
    getMyNotifications.mockResolvedValue({
      items: notifications,
      page: 1,
      pageSize: 20,
      total: notifications.length,
    })
    getUnreadCount.mockResolvedValue({ unreadCount: 1 })
  })

  it('渲染未读数、标题、中文类型，已读项不出现「标记已读」', async () => {
    renderPage()
    expect((await screen.findAllByText('你的白名单申请已通过')).length).toBeGreaterThan(0)
    expect(screen.getByText('1 条未读')).toBeTruthy()
    expect(screen.getAllByText('白名单').length).toBeGreaterThan(0)
    expect(screen.getAllByText('考核').length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: '标记已读' })).toHaveLength(1)
  })

  it('标记已读会调用接口并刷新列表与未读数', async () => {
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: '标记已读' }))
    await waitFor(() => expect(markNotificationRead).toHaveBeenCalledWith('n-1'))
    await waitFor(() => expect(getMyNotifications.mock.calls.length).toBeGreaterThan(1))
    expect(getUnreadCount.mock.calls.length).toBeGreaterThan(1)
  })

  it('归档会调用接口', async () => {
    renderPage()
    const archiveButtons = await screen.findAllByRole('button', { name: '归档' })
    fireEvent.click(archiveButtons[0])
    await waitFor(() => expect(archiveNotification).toHaveBeenCalledWith('n-1'))
  })

  it('切换状态筛选会把 status 带进请求', async () => {
    renderPage()
    await screen.findAllByText('你的白名单申请已通过')
    fireEvent.click(screen.getByRole('button', { name: /未读/ }))
    await waitFor(() => {
      expect(getMyNotifications).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: 'UNREAD', page: 1 }),
      )
    })
  })

  it('没有通知时给出说明', async () => {
    getMyNotifications.mockResolvedValue({ items: [], page: 1, pageSize: 20, total: 0 })
    getUnreadCount.mockResolvedValue({ unreadCount: 0 })
    renderPage()
    expect(await screen.findByText('收件箱是空的')).toBeTruthy()
  })

  it('未登录返回 401 时引导登录，而不是报网络错误', async () => {
    getMyNotifications.mockRejectedValueOnce(new ApiError(41000, 'not logged in'))
    renderPage()
    expect(await screen.findByText('登录后才能查看你的站内通知。')).toBeTruthy()
    expect(screen.getByRole('link', { name: '去登录' })).toBeTruthy()
    expect(screen.queryByText(/网络异常/)).toBeNull()
  })

  it('总数超过一页时渲染分页', async () => {
    getMyNotifications.mockResolvedValue({ items: notifications, page: 1, pageSize: 20, total: 55 })
    renderPage()
    expect(await screen.findByText('1 / 3')).toBeTruthy()
  })

  it('站内 actionUrl 渲染为 SPA 链接，外链保留普通超链接', async () => {
    const withAction = [
      { ...notifications[0], actionUrl: '/admin/guides/guide-1' },
      { ...notifications[1], actionUrl: 'https://example.com/help' },
    ]
    getMyNotifications.mockResolvedValue({
      items: withAction,
      page: 1,
      pageSize: 20,
      total: 2,
    })
    renderPage()
    const link = await screen.findByRole('link', { name: '去处理' })
    expect(link).toHaveAttribute('href', '/admin/guides/guide-1')
    expect(link).not.toHaveAttribute('rel')

    fireEvent.click(screen.getAllByText('考核结果已发布')[0])
    const extLink = await screen.findByRole('link', { name: '去处理' })
    expect(extLink).toHaveAttribute('href', 'https://example.com/help')
    expect(extLink).toHaveAttribute('rel', 'noreferrer')
  })
})
