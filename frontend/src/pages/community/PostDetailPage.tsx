/**
 * 帖子详情页 — 作者信息、楼层、引用回复、点赞、举报
 *
 * 楼层号由页面按顺序生成：楼主正文记 1 楼，评论从 2 楼起。
 * 后端评论不带楼层字段，按 createdAt 升序排即是稳定顺序。
 *
 * 点赞状态：详情接口对已登录用户回传 likedByMe，刷新后按钮不会退回「未赞」。
 * 游客不带头时不回传，一律按未赞显示（不拿总数反推）。
 */

import { useEffect, useRef, useState } from 'react'
import { PortalLayer } from '../../components/common/PortalLayer'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  Flag,
  MessageSquare,
  Quote,
  Send,
  Shield,
  ThumbsUp,
  X, Bookmark } from 'lucide-react'
import { BackNav } from '../../components/content/BackNav'
import { PageLayout } from '../../components/layout/PageLayout'
import { Prose } from '../../components/content/Prose'
import { LoadingState } from '../../components/feedback/LoadingState'
import { ErrorState } from '../../components/feedback/ErrorState'
import { EmptyState } from '../../components/feedback/EmptyState'
import { TimeDisplay } from '../../components/data-display/TimeDisplay'
import { Avatar } from '../../components/community/Avatar'
import { InkBanner } from '../../components/community/InkBanner'
import { Seal } from '../../components/common/Seal'
import { InkStroke } from '../../components/common/InkStroke'
import { PollCard } from '../../components/community/PollCard'
import { useRequest } from '../../hooks/useRequest'
import { useAuth } from '../../hooks/useAuth'
import { useCurrentUser } from '../../hooks/useCurrentUser'
import {
  approvePost,
  deleteAdminPost,
  getAdminPost,
  getAdminReports,
  offlinePost,
  pinPost,
  rejectPost,
  requestPostChanges,
  unpinPost,
} from '../../api/modules/admin'
import {
  createComment,
  getComments,
  getPoll,
  getPost,
  favoritePost,
  likeComment,
  likePost,
  reportComment,
  reportPost,
  unfavoritePost,
  unlikeComment,
  unlikePost,
  votePoll,
} from '../../api/modules/community'
import { ROUTES } from '../../constants/routes'
import { ApiError } from '../../types/api'
import type { PageResult } from '../../types/api'
import {
  authorGroupLabel,
  authorPublicId,
  toComment,
  toPoll,
  toPost,
  type CommunityAuthor,
  type CommunityComment,
  type CommunityPoll,
} from './communityAdapters'

const REPORT_REASONS = [
  { value: 'SPAM', label: '垃圾信息' },
  { value: 'HARASSMENT', label: '骚扰' },
  { value: 'INAPPROPRIATE', label: '不当内容' },
  { value: 'COPYRIGHT', label: '版权问题' },
  { value: 'IMPERSONATION', label: '冒用身份' },
  { value: 'GAME_VIOLATION', label: '违反游戏规则' },
  { value: 'OTHER', label: '其他' },
]

/** 写接口要求 8~80 位幂等键；同一操作重复提交时后端按原响应回放 */
function newIdempotencyKey(): string {
  return `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

interface Floor {
  key: string
  floorNo: number
  commentId?: string
  likeCount: number
  author?: CommunityAuthor
  name: string
  createdAt?: string
  body: string
  isHost: boolean
  accepted: boolean
  /** 待人工确认的评论：已发出，只有本人可见 */
  pending?: boolean
}

type ReportTarget =
  | { type: 'POST' }
  | { type: 'COMMENT'; commentId: string; floorNo: number }

function AuthorCard({ author, name }: { author?: CommunityAuthor; name: string }) {
  const publicId = authorPublicId(author)
  const group = authorGroupLabel(author)
  return (
    <div className="flex items-center gap-3">
      <Avatar name={name} url={author?.avatarUrlSnapshot ?? undefined} size="md" />
      <div className="flex flex-col gap-0.5 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm text-text-primary truncate">{name}</span>
          {group && (
            <span className="shrink-0 text-[0.65rem] text-indigo border border-indigo/40 px-1.5 py-0.5">
              {group}
            </span>
          )}
        </div>
        <span className="text-xs text-text-muted">
          {publicId ? `ID ${publicId}` : '未公开站点 ID'}
        </span>
      </div>
    </div>
  )
}

function FloorBlock({
  floor,
  canQuote,
  canInteract,
  liked,
  likeCount,
  likeBusy,
  likeError,
  onQuote,
  onToggleLike,
  onReport,
}: {
  floor: Floor
  canQuote: boolean
  canInteract: boolean
  liked: boolean
  likeCount: number
  likeBusy: boolean
  likeError?: string
  onQuote: (floor: Floor) => void
  onToggleLike: (floor: Floor) => void
  onReport: (floor: Floor) => void
}) {
  return (
    <article
      id={`floor-${floor.floorNo}`}
      className="panel-glass p-4 flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-text-muted">
          <span className="text-text-secondary">{floor.name}</span>
          {floor.isHost && (
            <span className="text-[0.65rem] text-ochre border border-ochre/50 px-1.5 py-0.5">
              楼主
            </span>
          )}
          {floor.accepted && (
            <span className="text-[0.65rem] text-indigo border border-indigo/50 px-1.5 py-0.5">
              已采纳
            </span>
          )}
          {floor.pending && (
            <span className="text-[0.65rem] text-text-muted border border-rim px-1.5 py-0.5">
              审核中 · 仅自己可见
            </span>
          )}
          {floor.createdAt ? <TimeDisplay iso={floor.createdAt} /> : <span>时间未知</span>}
        </div>
        <div className="flex items-center gap-3 text-xs text-text-muted">
          <span>{floor.floorNo} 楼</span>
          {!floor.isHost && !canInteract && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <ThumbsUp size={12} />
              {likeCount}
            </span>
          )}
          {canInteract && (
            <>
              <button
                type="button"
                disabled={likeBusy}
                onClick={() => onToggleLike(floor)}
                aria-label={`点赞第 ${floor.floorNo} 楼`}
                aria-pressed={liked}
                className={`inline-flex items-center gap-1 transition-colors disabled:opacity-50 ${
                  liked ? 'text-indigo' : 'hover:text-indigo'
                }`}
              >
                <ThumbsUp size={12} className={liked ? 'fill-current' : ''} />
                <span className="tabular-nums">{likeCount}</span>
              </button>
              <button
                type="button"
                onClick={() => onReport(floor)}
                aria-label={`举报第 ${floor.floorNo} 楼`}
                className="inline-flex items-center gap-1 hover:text-cinnabar transition-colors"
              >
                <Flag size={12} />
                举报
              </button>
            </>
          )}
          {canQuote && (
            <button
              type="button"
              onClick={() => onQuote(floor)}
              aria-label={`引用第 ${floor.floorNo} 楼`}
              className="inline-flex items-center gap-1 text-ochre hover:text-indigo transition-colors"
            >
              <Quote size={12} />
              引用
            </button>
          )}
        </div>
      </div>
      <div className="text-sm text-text-secondary leading-[1.8] whitespace-pre-wrap break-words">
        <Prose text={floor.body} />
      </div>
      {likeError && (
        <span role="alert" className="text-xs text-cinnabar">
          {likeError}
        </span>
      )}
    </article>
  )
}

function ReportDialog({
  open,
  title,
  onClose,
  onSubmit,
  submitting,
  error,
  done,
}: {
  open: boolean
  title: string
  onClose: () => void
  onSubmit: (reasonType: string, description: string) => void
  submitting: boolean
  error: string
  done: boolean
}) {
  const [reasonType, setReasonType] = useState('OTHER')
  const [description, setDescription] = useState('')

  if (!open) return null

  return (
    <PortalLayer>
    <div
      className="scrim z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="panel-glass w-full max-w-md p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base text-text-primary">{title}</h2>
          <button type="button" onClick={onClose} aria-label="关闭举报弹窗" className="text-text-muted hover:text-text-primary">
            <X size={16} />
          </button>
        </div>

        {done ? (
          <>
            <p className="text-sm text-text-secondary">举报已提交，等待处理。</p>
            <button type="button" onClick={onClose} className="btn-ink text-xs self-start">
              关闭
            </button>
          </>
        ) : (
          <>
            <label className="flex flex-col gap-1 text-xs text-text-muted">
              举报原因
              <select
                value={reasonType}
                onChange={(e) => setReasonType(e.target.value)}
                className="bg-surface-dark border border-ink-600 text-text-primary px-3 py-2 text-sm outline-none focus:border-indigo"
              >
                {REPORT_REASONS.map((reason) => (
                  <option key={reason.value} value={reason.value}>
                    {reason.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-xs text-text-muted">
              情况说明
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                aria-label="举报说明"
                placeholder="请说明举报的具体情况，不少于 5 个字。"
                className="bg-surface-dark border border-ink-600 text-text-primary px-3 py-2 text-sm outline-none focus:border-indigo resize-y"
              />
            </label>

            {error && <span className="text-xs text-cinnabar">{error}</span>}

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => onSubmit(reasonType, description)}
                className="btn-ink text-xs"
              >
                {submitting ? '提交中...' : '提交举报'}
              </button>
              <button type="button" onClick={onClose} className="btn-ink-ghost text-xs">
                取消
              </button>
            </div>
          </>
        )}
      </div>
    </div>
    </PortalLayer>
  )
}

export function PostDetailPage() {
  const { postId } = useParams<{ postId: string }>()
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const { data: rawPost, loading, error: postError, run } = useRequest<unknown>()
  const {
    data: rawComments,
    loading: commentsLoading,
    error: commentsError,
    run: runComments,
  } = useRequest<PageResult<unknown>>()

  const [searchParams, setSearchParams] = useSearchParams()
  const [comment, setComment] = useState('')
  const [commentError, setCommentError] = useState('')
  const [commentNotice, setCommentNotice] = useState('')
  const [posting, setPosting] = useState(false)
  // 两档权限，别混成一个：
  // · 审核（通过/驳回/要求修改）后端放 HELPER —— 协助者管内容；
  // · 管理（置顶/下线/删除）只放 ADMIN/OWNER，HELPER 调只会拿到 403。
  const currentUser = useCurrentUser()
  const canManage = currentUser?.role === 'ADMIN' || currentUser?.role === 'OWNER'
  const canReview = canManage || currentUser?.role === 'HELPER'
  const [manageOpen, setManageOpen] = useState(false)
  const [manageReason, setManageReason] = useState('')
  // 审核意见会原样给作者看；和进审计的 manageReason 不是同一个字段，别共用输入框。
  const [reviewComment, setReviewComment] = useState('')
  // 下线还多一段「用户可见的原因」，后端 publicReason 必填，缺了 400。
  const [publicReason, setPublicReason] = useState('')
  const [manageBusy, setManageBusy] = useState('')
  const [manageNotice, setManageNotice] = useState('')
  const [manageError, setManageError] = useState('')
  // 对 rawPost 的局部交互覆盖（点赞 / 收藏 / 置顶）：rawPost 换新引用时自动失效，避免 effect 同步 setState。
  const [postOverrides, setPostOverrides] = useState<{
    source: unknown
    liked?: boolean
    likeCount?: number
    favorited?: boolean
    favoriteCount?: number
    pinned?: boolean
  } | null>(null)
  // 2026-12-09 投票：按 pollId 绑定结果，换帖或无投票时自动视为 null，避免 effect 同步清空。
  const [pollState, setPollState] = useState<{
    pollId: string
    poll: CommunityPoll | null
    error: string
  } | null>(null)
  const [pollBusy, setPollBusy] = useState(false)
  // 审核员最需要知道「这篇被举报了」：只有进后台举报台才看得见的话，帖子页面等于瞎的。
  const [openReportState, setOpenReportState] = useState<{
    postId: string
    count: number | null
  } | null>(null)
  const [actionError, setActionError] = useState('')
  const [commentLikes, setCommentLikes] = useState<Record<string, { liked: boolean; count: number }>>({})
  const [commentLikeBusyId, setCommentLikeBusyId] = useState<string | null>(null)
  const [commentLikeErrors, setCommentLikeErrors] = useState<Record<string, string>>({})
  // 从列表页右键「举报」跳过来时带 ?report=1：初始化时直接展开面板，effect 只负责清掉参数。
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(() =>
    searchParams.get('report') === '1' ? { type: 'POST' } : null,
  )
  const [reportSubmitting, setReportSubmitting] = useState(false)
  const [reportError, setReportError] = useState('')
  const [reportDone, setReportDone] = useState(false)
  const replyBoxRef = useRef<HTMLDivElement>(null)
  const replyRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (searchParams.get('report') !== '1') return
    const next = new URLSearchParams(searchParams)
    next.delete('report')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  const post = rawPost ? toPost(rawPost) : null
  const activeOverride = postOverrides?.source === rawPost ? postOverrides : null
  const rawPostMeta = rawPost as { favoritedByMe?: unknown; favoriteCount?: unknown } | null
  const liked = activeOverride?.liked ?? (post?.likedByMe === true)
  const likeCount = activeOverride?.likeCount ?? (post?.likeCount ?? 0)
  const favorited = activeOverride?.favorited ?? (rawPostMeta?.favoritedByMe === true)
  const favoriteCount =
    activeOverride?.favoriteCount ?? (typeof rawPostMeta?.favoriteCount === 'number' ? rawPostMeta.favoriteCount : 0)
  const pinnedNow = activeOverride?.pinned ?? (post?.pinned === true)
  const currentPollId = post?.pollId
  const poll = currentPollId && pollState?.pollId === currentPollId ? pollState.poll : null
  const pollError = currentPollId && pollState?.pollId === currentPollId ? pollState.error : ''
  const openReportCount =
    postId && (canReview || canManage) && openReportState?.postId === postId
      ? openReportState.count
      : null
  const postStatus = post?.status ?? ''
  // 后端 reviewPost 只在这些状态受理审核动作，其余一律 409/49011。
  const needsReview = postStatus === 'PENDING_REVIEW' || postStatus === 'NEEDS_CHANGES'
  // 下线/归档只对已上线的帖子有意义（后端也这么卡）。
  const isLive = postStatus === 'APPROVED' || postStatus === 'LOCKED'

  const loadComments = () => {
    if (!postId) return Promise.resolve(undefined)
    return runComments(() => getComments(postId, { pageSize: 100, sort: 'createdAt_asc' }))
  }

  useEffect(() => {
    if (!postId) return
    // 公开接口只回 APPROVED 的帖子，待审 / 被驳回的打开是 404。
    // 审核员要审它就得先看得见它 —— 读失败时对能审核的人回退到后台详情接口。
    run(async () => {
      try {
        return await getPost(postId)
      } catch (error) {
        if (canReview || canManage) {
          return await getAdminPost(postId)
        }
        throw error
      }
    })
    runComments(() => getComments(postId, { pageSize: 100, sort: 'createdAt_asc' }))
  }, [run, runComments, postId, canReview, canManage])

  // 2026-12-09 投票：只有帖子挂了一个 pollId 才去拉。拉不到就当没有投票显示，
  // 但不能静默 —— 出现 pollId 说明作者确实建了投票，失败时要给一句提示。
  useEffect(() => {
    if (!currentPollId) return
    let alive = true
    void getPoll(currentPollId)
      .then((raw) => {
        if (!alive) return
        setPollState({ pollId: currentPollId, poll: toPoll(raw), error: '' })
      })
      .catch((err) => {
        if (!alive) return
        // 404/49003 是正常中间态：投票建好还是 DRAFT，要管理员开放才对所有人可见。
        // 这里不能报「加载失败」——作者会以为建坏了，读者会以为站点出问题。
        const message =
          err instanceof ApiError && (err.code === 49003 || err.code === 49001)
            ? '这篇帖子的投票还没开放，等管理员开放后就能投。'
            : '投票加载失败，刷新页面再试。'
        setPollState({ pollId: currentPollId, poll: null, error: message })
      })
    return () => {
      alive = false
    }
  }, [currentPollId])

  // 待处理举报数：只看 OPEN；拉不到就不显示，不拿 0 冒充「没人举报」。
  useEffect(() => {
    if (!postId || !(canReview || canManage)) return
    let alive = true
    void getAdminReports({ targetType: 'POST', targetId: postId, status: 'OPEN', pageSize: 1 })
      .then((page) => {
        if (alive) {
          setOpenReportState({
            postId,
            count: typeof page?.total === 'number' ? page.total : null,
          })
        }
      })
      .catch(() => {
        if (alive) setOpenReportState({ postId, count: null })
      })
    return () => {
      alive = false
    }
  }, [postId, canReview, canManage])

  const comments: CommunityComment[] = (rawComments?.items ?? [])
    .map(toComment)
    .filter((item): item is CommunityComment => item !== null)

  const floors: Floor[] = post
    ? [
        {
          key: 'host',
          floorNo: 1,
          likeCount: 0,
          author: post.author,
          name: post.authorName,
          createdAt: post.createdAt,
          body: post.body ?? '暂无正文',
          isHost: true,
          accepted: false,
        },
        ...comments.map((item, index) => ({
          key: item.commentId,
          commentId: item.commentId,
          likeCount: item.likeCount,
          floorNo: index + 2,
          author: item.author,
          name: item.authorName,
          createdAt: item.createdAt,
          body: item.body,
          isHost: false,
          accepted: item.isAcceptedAnswer,
          pending: item.pendingReview === true,
        })),
      ]
    : []

  const handleQuote = (floor: Floor) => {
    if (!isAuthenticated) return
    const quoted = floor.body
      .split('\n')
      .map((line) => `> ${line}`)
      .join('\n')
    const block = `> ${floor.name}（${floor.floorNo} 楼）\n${quoted}\n\n`
    setComment((prev) => (prev.trim() ? `${prev.replace(/\s+$/, '')}\n\n${block}` : block))
    setCommentNotice('')
    const textarea = replyRef.current
    if (textarea) {
      textarea.focus({ preventScroll: true })
    }
    replyBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  /**
   * 投票。成功之后直接拿后端返回的新视图刷新这张卡 —— 不要本地票数 +1，
   * 结果可见性（AFTER_VOTE / ALWAYS）和「一共几人参与」都以接口为准。
   */
  const handleVote = async (optionIds: string[], customText?: string) => {
    if (!poll) return
    setPollState({ pollId: poll.pollId, poll, error: '' })
    setPollBusy(true)
    try {
      const updated = await votePoll(poll.pollId, optionIds, `vote-${poll.pollId}-${Date.now()}`, customText)
      setPollState({ pollId: poll.pollId, poll: toPoll(updated), error: '' })
    } catch (err) {
      setPollState({
        pollId: poll.pollId,
        poll,
        error: err instanceof ApiError ? err.message : '投票失败，请稍后再试。',
      })
    } finally {
      setPollBusy(false)
    }
  }

  const handleLike = async () => {
    if (!postId) return
    setActionError('')
    try {
      const result = (liked ? await unlikePost(postId) : await likePost(postId)) as {
        likeCount?: unknown
      } | null
      const next = result && typeof result.likeCount === 'number' ? result.likeCount : undefined
      setPostOverrides((prev) => ({
        ...(prev?.source === rawPost ? prev : {}),
        source: rawPost,
        liked: !liked,
        ...(typeof next === 'number' ? { likeCount: next } : {}),
      }))
    } catch (e) {
      setActionError(e instanceof Error ? e.message : '操作失败，请稍后重试。')
    }
  }

  /**
   * 收藏：和点赞一样是集合增删，重复点不会报错。
   * 数量以接口返回为准，不本地加减 —— 别人同时收藏时本地算的会飘。
   */
  const handleFavorite = async () => {
    if (!postId) return
    setActionError('')
    try {
      const result = (favorited ? await unfavoritePost(postId) : await favoritePost(postId)) as {
        favoriteCount?: unknown
      }
      const next = result && typeof result.favoriteCount === 'number' ? result.favoriteCount : undefined
      setPostOverrides((prev) => ({
        ...(prev?.source === rawPost ? prev : {}),
        source: rawPost,
        favorited: !favorited,
        ...(typeof next === 'number' ? { favoriteCount: next } : {}),
      }))
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : '操作失败，请稍后再试。')
    }
  }

  const handleComment = async () => {
    if (!postId) return
    const text = comment.trim()
    if (!text) {
      setCommentError('请填写评论内容后再发送。')
      return
    }
    setCommentError('')
    setCommentNotice('')
    setPosting(true)
    try {
      const created = await createComment(postId, { body: text, idempotencyKey: newIdempotencyKey() })
      setComment('')
      // 正常评论直接公开；被判「可疑」的才需要人工确认，那条本人现在就能看到（标着审核中）。
      const createdStatus = (created as { status?: string } | null)?.status
      setCommentNotice(
        createdStatus === 'PENDING_REVIEW'
          ? '已发出，正在等人工确认——你自己现在就能看到。'
          : '评论已发布。',
      )
      await loadComments()
    } catch (e) {
      setCommentError(e instanceof Error ? e.message : '评论提交失败，请稍后重试。')
    } finally {
      setPosting(false)
    }
  }

  type ManageAction = 'pin' | 'unpin' | 'delete' | 'offline' | 'approve' | 'reject' | 'request-changes'

  const handleManage = async (action: ManageAction) => {
    if (!postId) return
    const trimmed = manageReason.trim()
    if (trimmed.length === 0) {
      setManageError('请先填写处理说明，它会进审计。')
      return
    }
    // 审核三连另要一段给作者看的意见；下线要一段给所有人看的理由。
    const reviewing = action === 'approve' || action === 'reject' || action === 'request-changes'
    if (reviewing && reviewComment.trim().length === 0) {
      setManageError('审核意见必填，作者能看到这段话。')
      return
    }
    if (action === 'offline' && publicReason.trim().length === 0) {
      setManageError('下线要写一段用户可见的原因。')
      return
    }
    setManageBusy(action)
    setManageError('')
    setManageNotice('')
    try {
      const base = { reason: trimmed, idempotencyKey: `admin-${action}-${postId}-${Date.now()}` }
      if (action === 'pin') {
        await pinPost(postId, base)
        setPostOverrides((prev) => ({
          ...(prev?.source === rawPost ? prev : {}),
          source: rawPost,
          pinned: true,
        }))
        setManageNotice('已置顶，列表里会排在最前面。')
      } else if (action === 'unpin') {
        await unpinPost(postId, base)
        setPostOverrides((prev) => ({
          ...(prev?.source === rawPost ? prev : {}),
          source: rawPost,
          pinned: false,
        }))
        setManageNotice('已取消置顶。')
      } else if (action === 'delete') {
        await deleteAdminPost(postId, base)
        setManageNotice('已删除。')
      } else if (action === 'offline') {
        await offlinePost(postId, { ...base, publicReason: publicReason.trim() })
        setManageNotice('已下线，普通用户看不到这篇了。')
      } else {
        const body = { ...base, reviewComment: reviewComment.trim() }
        if (action === 'approve') {
          await approvePost(postId, body)
          setManageNotice('已通过，帖子正式公开。')
        } else if (action === 'reject') {
          await rejectPost(postId, body)
          setManageNotice('已驳回，作者会看到审核意见。')
        } else {
          await requestPostChanges(postId, body)
          setManageNotice('已退回修改，作者会看到审核意见。')
        }
      }
      // 状态变了就重新拉一次详情，避免按钮还停在旧状态上。
      if (reviewing || action === 'offline') {
        run(() => getPost(postId))
        setReviewComment('')
        setPublicReason('')
      }
    } catch (e) {
      setManageError(e instanceof ApiError ? e.message : '操作失败，请稍后重试。')
    } finally {
      setManageBusy('')
    }
  }

  const handleToggleCommentLike = async (floor: Floor) => {
    const commentId = floor.commentId
    if (!commentId || commentLikeBusyId) return
    const current = commentLikes[commentId] ?? { liked: false, count: floor.likeCount }
    setCommentLikeBusyId(commentId)
    setCommentLikeErrors((prev) => {
      if (!prev[commentId]) return prev
      const next = { ...prev }
      delete next[commentId]
      return next
    })
    try {
      const result = (current.liked ? await unlikeComment(commentId) : await likeComment(commentId)) as {
        likeCount?: unknown
      } | null
      const nextCount = result && typeof result.likeCount === 'number' ? result.likeCount : current.count
      setCommentLikes((prev) => ({
        ...prev,
        [commentId]: { liked: !current.liked, count: nextCount },
      }))
    } catch (e) {
      const message = e instanceof Error ? e.message : '操作失败，请稍后重试。'
      setCommentLikeErrors((prev) => ({ ...prev, [commentId]: message }))
    } finally {
      setCommentLikeBusyId(null)
    }
  }

  const handleReport = async (reasonType: string, description: string) => {
    if (!reportTarget) return
    if (reportTarget.type === 'POST' && !postId) return
    if (description.trim().length < 5) {
      setReportError('请填写不少于 5 个字的举报说明。')
      return
    }
    setReportError('')
    setReportSubmitting(true)
    try {
      const payload = {
        reasonType,
        description: description.trim(),
        idempotencyKey: newIdempotencyKey(),
      }
      if (reportTarget.type === 'POST') {
        await reportPost(postId!, payload)
      } else {
        await reportComment(reportTarget.commentId, payload)
      }
      setReportDone(true)
    } catch (e) {
      const message =
        e instanceof ApiError && e.code === 49021
          ? '你已提交过相同原因的举报，请等待处理。'
          : e instanceof Error
            ? e.message
            : '举报提交失败，请稍后重试。'
      setReportError(message)
    } finally {
      setReportSubmitting(false)
    }
  }

  const openReport = () => {
    setReportError('')
    setReportDone(false)
    setReportTarget({ type: 'POST' })
  }

  const openCommentReport = (floor: Floor) => {
    if (!floor.commentId) return
    setReportError('')
    setReportDone(false)
    setReportTarget({ type: 'COMMENT', commentId: floor.commentId, floorNo: floor.floorNo })
  }

  return (
    <PageLayout variant="public">
      <BackNav to={ROUTES.BOARDS} label="社区" />

      {loading && <LoadingState text="正在加载帖子" />}

      {!loading && (postError || !post) && (
        <ErrorState
          message="帖子不存在或尚未公开。"
          onRetry={postId ? () => run(() => getPost(postId)) : undefined}
        />
      )}

      {!loading && post && (
        <article className="flex flex-col gap-5">
          {/* 2026-12-09：发帖改成「机器初筛通过就直发」后，普通用户也可能有帖子停在待审。
              作者本人现在能打开自己那条（后端回 pendingReview: true），这里必须明说，
              否则他会以为帖子已经公开、只是没人理。 */}
          {postStatus === 'PENDING_REVIEW' && (
            <div
              className="rounded-lg border border-ochre/25 border-l-2 border-l-ochre bg-ochre/[0.09] px-4 py-2 text-sm text-text-secondary"
              style={{ boxShadow: 'var(--shadow-1)' }}
            >
              审核中 · 仅自己可见。内容里可能有联系方式或链接之类需要人工确认的东西，管理员确认后就会对所有人公开。
            </div>
          )}
          <InkBanner
            title={post.title}
            seal="文"
            subtitle={
              post.createdAt ? (
                <span className="text-sm text-text-secondary">
                  发布于 <TimeDisplay iso={post.createdAt} />
                </span>
              ) : undefined
            }
          />

          {post.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-text-muted">话题</span>
              {post.tags.map((tag) => (
                <Link
                  key={tag}
                  to={`${ROUTES.BOARD.replace(':boardId', post.boardId ?? '')}?tag=${encodeURIComponent(tag)}`}
                  className="text-xs text-ochre hover:underline underline-offset-2"
                >
                  #{tag}
                </Link>
              ))}
            </div>
          )}

          <div className="panel-glass p-4 flex flex-wrap items-center justify-between gap-4">
            <AuthorCard author={post.author} name={post.authorName} />
            <div className="flex flex-wrap items-center gap-3 text-xs text-text-muted">
              <span className="flex items-center gap-1">
                <MessageSquare size={13} />
                {post.commentCount}
              </span>
              <span className="flex items-center gap-1">
                <ThumbsUp size={13} />
                {likeCount}
              </span>
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={handleFavorite}
                  className={`btn-ink-ghost inline-flex items-center gap-1 text-xs ${
                    favorited ? 'btn-ink-ghost-active text-ochre' : ''
                  }`}
                  aria-pressed={favorited}
                >
                  <Bookmark size={13} className={favorited ? 'fill-current' : ''} />
                  {favorited ? '已收藏' : '收藏'}
                  {favoriteCount > 0 && <span className="text-text-muted">{favoriteCount}</span>}
                </button>
              ) : null}
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={handleLike}
                  className={`btn-ink-ghost inline-flex items-center gap-1 text-xs ${
                    liked ? 'btn-ink-ghost-active text-indigo' : ''
                  }`}
                >
                  <ThumbsUp size={13} className={liked ? 'fill-current' : ''} />
                  {liked ? '已赞' : '点赞'}
                </button>
              ) : null}
              {isAuthenticated && (
                <button
                  type="button"
                  onClick={openReport}
                  className="btn-ink-ghost inline-flex items-center gap-1 text-xs"
                >
                  <Flag size={13} />
                  举报
                </button>
              )}
              {(canReview || canManage) && (
                <button
                  type="button"
                  onClick={() => setManageOpen((open) => !open)}
                  className="btn-ink-ghost inline-flex items-center gap-1 text-xs"
                >
                  <Shield size={13} />
                  {needsReview ? '审核' : '管理'}
                </button>
              )}
            </div>
          </div>

          {actionError && <span className="text-xs text-cinnabar">{actionError}</span>}

          {(canReview || canManage) && manageOpen && (
            <div className="mt-3 border border-rim p-3 flex flex-col gap-2">
              <p className="text-xs text-text-muted">
                当前状态：
                <span className="text-text-secondary">{postStatus || '未知'}</span>
                {post?.pinned && <span className="ml-2 text-ochre">已置顶</span>}
              </p>
              {openReportCount !== null && openReportCount > 0 && (
                <p className="text-xs text-cinnabar">
                  这篇还有 {openReportCount} 条未处理的举报。
                  <Link
                    to={ROUTES.ADMIN_REPORTS}
                    className="ml-1 text-ochre hover:underline underline-offset-2"
                  >
                    去举报处理台
                  </Link>
                </p>
              )}
              <label className="flex flex-col gap-1 text-xs text-text-muted" htmlFor="post-manage-reason">
                处理说明（进审计，用户不可见）
                <input
                  id="post-manage-reason"
                  value={manageReason}
                  onChange={(event) => setManageReason(event.target.value)}
                  placeholder="例如：活动公告置顶一周"
                  className="bg-surface-dark border border-ink-600 text-text-primary px-3 py-2 text-sm outline-none focus:border-indigo"
                />
              </label>

              {needsReview && (
                <label className="flex flex-col gap-1 text-xs text-text-muted" htmlFor="post-review-comment">
                  审核意见（作者可见，必填）
                  <textarea
                    id="post-review-comment"
                    value={reviewComment}
                    onChange={(event) => setReviewComment(event.target.value)}
                    rows={2}
                    placeholder="例如：标题太笼统，补充一下是关于哪个服务器的"
                    className="bg-surface-dark border border-ink-600 text-text-primary px-3 py-2 text-sm outline-none focus:border-indigo"
                  />
                </label>
              )}

              {isLive && canManage && (
                <label className="flex flex-col gap-1 text-xs text-text-muted" htmlFor="post-public-reason">
                  下线理由（所有人可见）
                  <input
                    id="post-public-reason"
                    value={publicReason}
                    onChange={(event) => setPublicReason(event.target.value)}
                    placeholder="例如：涉及未证实的服务器信息，暂时下线"
                    className="bg-surface-dark border border-ink-600 text-text-primary px-3 py-2 text-sm outline-none focus:border-indigo"
                  />
                </label>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {needsReview && (
                  <>
                    <button
                      type="button"
                      className="btn-ink text-xs"
                      disabled={manageBusy !== ''}
                      onClick={() => void handleManage('approve')}
                    >
                      {manageBusy === 'approve' ? '处理中…' : '通过审核'}
                    </button>
                    <button
                      type="button"
                      className="btn-ink-ghost text-xs"
                      disabled={manageBusy !== ''}
                      onClick={() => void handleManage('request-changes')}
                    >
                      {manageBusy === 'request-changes' ? '处理中…' : '退回修改'}
                    </button>
                    <button
                      type="button"
                      className="btn-ink-ghost text-xs"
                      disabled={manageBusy !== ''}
                      onClick={() => void handleManage('reject')}
                    >
                      {manageBusy === 'reject' ? '处理中…' : '驳回'}
                    </button>
                  </>
                )}
                {isLive && canManage && (
                  <button
                    type="button"
                    className="btn-ink-ghost text-xs"
                    disabled={manageBusy !== ''}
                    onClick={() => void handleManage('offline')}
                  >
                    {manageBusy === 'offline' ? '处理中…' : '下线'}
                  </button>
                )}
                {canManage && (
                  <button
                    type="button"
                    className="btn-ink text-xs"
                    disabled={manageBusy !== ''}
                    onClick={() => void handleManage(pinnedNow ? 'unpin' : 'pin')}
                  >
                    {pinnedNow ? '取消置顶' : '置顶'}
                  </button>
                )}
              </div>

              {canManage && (
                /* 删除不可恢复，视觉权重压在说明行尾部，不做成并排的醒目按钮 */
                <p className="text-xs text-text-muted">
                  删除后不可恢复。
                  <button
                    type="button"
                    className="ml-1 text-cinnabar/80 hover:text-cinnabar hover:underline underline-offset-2"
                    disabled={manageBusy !== ''}
                    onClick={() => void handleManage('delete')}
                  >
                    删除本帖
                  </button>
                </p>
              )}

              {!needsReview && !canManage && (
                <p className="text-xs text-text-muted">
                  这篇已经过了审核阶段，可以查看但不能改写状态。
                </p>
              )}

              {manageNotice && <span className="text-xs text-jade">{manageNotice}</span>}
              {manageError && <span className="text-xs text-cinnabar">{manageError}</span>}
            </div>
          )}

          {(poll || pollError) && (
            <div className="flex flex-col gap-2">
              {poll && (
                <PollCard
                  poll={poll}
                  onVote={handleVote}
                  isAuthenticated={isAuthenticated}
                  busy={pollBusy}
                  requireLogin={() => navigate(`${ROUTES.LOGIN}?next=${encodeURIComponent(window.location.pathname)}`)}
                />
              )}
              {pollError && <span className="text-xs text-cinnabar">{pollError}</span>}
            </div>
          )}

          <div className="flex items-center gap-3">
            <MessageSquare size={18} className="text-ochre" />
            <h2 className="font-display text-lg text-ochre tracking-wider">讨论</h2>
            <Seal text="论" />
          </div>
          <InkStroke />

          <div className="flex flex-col gap-4">
            {floors.map((floor) => {
              const cid = floor.commentId
              const state = cid ? commentLikes[cid] : undefined
              const canInteract = isAuthenticated && !floor.isHost && !floor.pending && Boolean(cid)
              return (
                <FloorBlock
                  key={floor.key}
                  floor={floor}
                  canQuote={isAuthenticated}
                  canInteract={canInteract}
                  liked={state?.liked ?? false}
                  likeCount={state?.count ?? floor.likeCount}
                  likeBusy={Boolean(cid && commentLikeBusyId === cid)}
                  likeError={cid ? commentLikeErrors[cid] : undefined}
                  onQuote={handleQuote}
                  onToggleLike={(target) => void handleToggleCommentLike(target)}
                  onReport={openCommentReport}
                />
              )
            })}
          </div>

          {commentsLoading && <LoadingState text="正在加载评论" />}
          {!commentsLoading && commentsError && (
            <ErrorState message="评论加载失败，请稍后重试。" onRetry={() => void loadComments()} />
          )}
          {!commentsLoading && !commentsError && comments.length === 0 && (
            <EmptyState
              icon={<MessageSquare size={32} />}
              title="暂无评论"
              text="本帖尚未收到评论。"
            />
          )}

          <div ref={replyBoxRef} className="panel-glass p-4 flex flex-col gap-3">
            {isAuthenticated ? (
              <>
                <div className="flex items-center gap-2 text-sm text-text-secondary">
                  <Send size={14} className="text-ochre" />
                  回复本帖
                </div>
                <textarea
                  ref={replyRef}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="写下你的回复"
                  aria-label="回复内容"
                  rows={4}
                  className="bg-surface border border-ink-600 text-text-primary px-3 py-2 text-sm outline-none focus:border-indigo resize-y"
                />
                {commentError && <span className="text-xs text-cinnabar">{commentError}</span>}
                {commentNotice && <span className="text-xs text-indigo">{commentNotice}</span>}
                <button
                  type="button"
                  onClick={handleComment}
                  disabled={posting}
                  className="btn-ink text-xs inline-flex items-center gap-2 self-start"
                >
                  <Send size={14} />
                  {posting ? '发送中...' : '发送回复'}
                </button>
              </>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm text-text-secondary">登录后参与讨论</span>
                <Link
                  to={ROUTES.LOGIN}
                  state={{ from: ROUTES.POST.replace(':postId', postId ?? '') }}
                  className="btn-ink text-xs inline-flex items-center gap-2"
                >
                  去登录
                </Link>
              </div>
            )}
          </div>
        </article>
      )}


      {reportTarget && (
        <ReportDialog
          open={Boolean(reportTarget)}
          title={
            reportTarget.type === 'POST'
              ? '举报本帖'
              : `举报第 ${reportTarget.floorNo} 楼`
          }
          onClose={() => setReportTarget(null)}
          onSubmit={handleReport}
          submitting={reportSubmitting}
          error={reportError}
          done={reportDone}
        />
      )}
    </PageLayout>
  )
}
