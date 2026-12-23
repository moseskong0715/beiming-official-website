/**
 * 帖子详情：未登录时回复框必须换成登录入口，
 * 不能让访客看到一个点了就报 401 的输入框。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const getPost = vi.fn(async () => ({
  postId: 'post-1',
  boardId: 'board-1',
  title: '第一次进服的注意事项',
  body: '欢迎来到北冥。',
  type: 'DISCUSSION',
  tags: [],
  author: {
    userId: 'user-1',
    memberId: 'member-1',
    displayNameSnapshot: '白玖',
    memberGroupSnapshot: 'staff',
  },
  commentCount: 0,
  likeCount: 3,
  viewCount: 10,
  createdAt: '2026-12-01T10:00:00Z',
}))
const getComments = vi.fn<() => Promise<{ items: unknown[]; page: number; pageSize: number; total: number }>>(
  async () => ({ items: [], page: 1, pageSize: 100, total: 0 }),
)
const createComment = vi.fn(async () => ({ commentId: 'comment-1' }))
const likePost = vi.fn(async () => ({ likeCount: 4 }))
const unlikePost = vi.fn(async () => ({ likeCount: 3 }))
const likeComment = vi.fn(async () => ({ commentId: 'comment-2', likeCount: 3 }))
const unlikeComment = vi.fn(async () => ({ commentId: 'comment-2', likeCount: 2 }))
const reportPost = vi.fn(async () => ({ reportId: 'report-1' }))
const reportComment = vi.fn(async () => ({ reportId: 'report-c1' }))

vi.mock('../../api/modules/community', () => ({
  getPost: (...args: unknown[]) => getPost(...(args as [])),
  getComments: (...args: unknown[]) => getComments(...(args as [])),
  createComment: (...args: unknown[]) => createComment(...(args as [])),
  likePost: (...args: unknown[]) => likePost(...(args as [])),
  unlikePost: (...args: unknown[]) => unlikePost(...(args as [])),
  likeComment: (...args: unknown[]) => likeComment(...(args as [])),
  unlikeComment: (...args: unknown[]) => unlikeComment(...(args as [])),
  reportPost: (...args: unknown[]) => reportPost(...(args as [])),
  reportComment: (...args: unknown[]) => reportComment(...(args as [])),
}))

import { useAuthStore } from '../../store/authStore'
import { PostDetailPage } from './PostDetailPage'

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/community/posts/post-1']}>
      <Routes>
        <Route path="/community/posts/:postId" element={<PostDetailPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('PostDetailPage 未登录', () => {
  beforeEach(() => {
    getPost.mockClear()
    getComments.mockClear()
    useAuthStore.setState({ token: null, user: null, isAuthenticated: false })
  })

  it('显示「登录后参与讨论」，不渲染回复输入框', async () => {
    renderPage()

    expect(await screen.findByText('登录后参与讨论')).toBeTruthy()
    expect(screen.queryByPlaceholderText('写下你的回复')).toBeNull()
    expect(screen.queryByLabelText('回复内容')).toBeNull()
    expect(screen.getByRole('link', { name: '去登录' })).toBeTruthy()
  })

  it('展示作者对外 ID 与身份标记', async () => {
    renderPage()

    // 作者卡与 1 楼楼头都会显示作者名，这里以后者之外的稳定字段为主断言
    expect(await screen.findByText('ID member-1')).toBeTruthy()
    expect(screen.getAllByText('白玖').length).toBeGreaterThan(0)
    expect(screen.getByText('站务')).toBeTruthy()
  })
})

describe('PostDetailPage 举报入口', () => {
  beforeEach(() => {
    getPost.mockClear()
    getComments.mockClear()
    useAuthStore.setState({
      token: 'tok-test',
      user: { id: 'user-9', username: 'tester', displayName: '测试' } as never,
      isAuthenticated: true,
    })
  })

  it('从列表页右键举报带 ?report=1 进来，举报面板直接展开', async () => {
    render(
      <MemoryRouter initialEntries={['/community/posts/post-1?report=1']}>
        <Routes>
          <Route path="/community/posts/:postId" element={<PostDetailPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByText('举报本帖')).toBeTruthy()
  })
})

describe('PostDetailPage 评论点赞与楼层级举报', () => {
  const sampleComments = {
    items: [
      {
        commentId: 'comment-2',
        postId: 'post-1',
        body: '这是一条已通过的回复。',
        author: { userId: 'user-2', memberId: 'member-2', displayNameSnapshot: '星舟' },
        likeCount: 2,
        isAcceptedAnswer: false,
        createdAt: '2026-12-01T11:00:00Z',
      },
      {
        commentId: 'comment-3',
        postId: 'post-1',
        body: '这是一条待审回复。',
        author: { userId: 'user-9', memberId: 'member-9', displayNameSnapshot: '测试' },
        likeCount: 0,
        isAcceptedAnswer: false,
        pendingReview: true,
        createdAt: '2026-12-01T12:00:00Z',
      },
    ],
    page: 1,
    pageSize: 100,
    total: 2,
  }

  beforeEach(() => {
    getPost.mockClear()
    getComments.mockReset()
    getComments.mockResolvedValue(sampleComments)
    likeComment.mockClear()
    unlikeComment.mockClear()
    reportComment.mockReset()
    reportComment.mockResolvedValue({ reportId: 'report-c1' })
    useAuthStore.setState({
      token: 'tok-test',
      user: { id: 'user-9', username: 'tester', displayName: '测试' } as never,
      isAuthenticated: true,
    })
  })

  it('未登录时展示评论赞数，但不渲染楼层点赞或举报按钮', async () => {
    useAuthStore.setState({ token: null, user: null, isAuthenticated: false })
    renderPage()
    expect(await screen.findByText('这是一条已通过的回复。')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '点赞第 2 楼' })).toBeNull()
    expect(screen.queryByRole('button', { name: '举报第 2 楼' })).toBeNull()
  })

  it('仅在已通过的非楼主楼层显示点赞与举报按钮，并支持切换点赞', async () => {
    renderPage()
    expect(await screen.findByText('这是一条已通过的回复。')).toBeInTheDocument()

    expect(screen.queryByRole('button', { name: '点赞第 1 楼' })).toBeNull()
    expect(screen.queryByRole('button', { name: '举报第 1 楼' })).toBeNull()
    expect(screen.queryByRole('button', { name: '点赞第 3 楼' })).toBeNull()
    expect(screen.queryByRole('button', { name: '举报第 3 楼' })).toBeNull()

    const likeBtn = screen.getByRole('button', { name: '点赞第 2 楼' })
    expect(likeBtn).toHaveAttribute('aria-pressed', 'false')
    expect(likeBtn).toHaveTextContent('2')

    fireEvent.click(likeBtn)
    await waitFor(() => expect(likeComment).toHaveBeenCalledWith('comment-2'))
    expect(likeBtn).toHaveAttribute('aria-pressed', 'true')
    expect(likeBtn).toHaveTextContent('3')

    fireEvent.click(likeBtn)
    await waitFor(() => expect(unlikeComment).toHaveBeenCalledWith('comment-2'))
    expect(likeBtn).toHaveAttribute('aria-pressed', 'false')
    expect(likeBtn).toHaveTextContent('2')
  })

  it('点击楼层举报打开对应标题弹窗并调用 reportComment', async () => {
    renderPage()
    expect(await screen.findByText('这是一条已通过的回复。')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '举报第 2 楼' }))
    expect(await screen.findByRole('dialog', { name: '举报第 2 楼' })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('举报说明'), {
      target: { value: '这一楼存在明显广告刷屏内容' },
    })
    fireEvent.click(screen.getByRole('button', { name: '提交举报' }))

    await waitFor(() =>
      expect(reportComment).toHaveBeenCalledWith(
        'comment-2',
        expect.objectContaining({
          reasonType: 'OTHER',
          description: '这一楼存在明显广告刷屏内容',
        }),
      ),
    )
    expect(await screen.findByText('举报已提交，等待处理。')).toBeInTheDocument()
  })

  it('重复举报评论收到 49021 时提示已提交过', async () => {
    const { ApiError } = await import('../../types/api')
    reportComment.mockRejectedValueOnce(new ApiError(49021, 'duplicate report'))
    renderPage()
    expect(await screen.findByText('这是一条已通过的回复。')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '举报第 2 楼' }))
    fireEvent.change(await screen.findByLabelText('举报说明'), {
      target: { value: '再次提交同一原因的举报说明' },
    })
    fireEvent.click(screen.getByRole('button', { name: '提交举报' }))

    expect(await screen.findByText('你已提交过相同原因的举报，请等待处理。')).toBeInTheDocument()
  })
})
