/**
 * 关注与粉丝 — 用户中心（/me/follows）
 *
 * 对应后端 docs/api-reference.md「关注关系（/follows）」：
 * - 我关注的：GET /api/v1/follows/me/following
 * - 关注我的：GET /api/v1/follows/me/followers
 * - 取消关注：DELETE /api/v1/follows/me/following/{memberId}
 *
 * 列表项只含 memberId、displayName、followedAt，不拼任何 userId。
 */

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PageLayout } from '../../components/layout/PageLayout'
import { LoadingState } from '../../components/feedback/LoadingState'
import { EmptyState } from '../../components/feedback/EmptyState'
import { ErrorState } from '../../components/feedback/ErrorState'
import { TimeDisplay } from '../../components/data-display/TimeDisplay'
import { Pagination } from '../../components/data-display/Pagination'
import { useRequest } from '../../hooks/useRequest'
import {
  getMyFollowers,
  getMyFollowing,
  unfollowMember,
  type FollowListItem,
} from '../../api/modules/follows'
import { describeApiError } from '../../api/errorMessages'
import { ApiError, type PageResult } from '../../types/api'
import { ROUTES } from '../../constants/routes'

type FollowTab = 'following' | 'followers'

const PAGE_SIZE = 20

export function FollowsPage() {
  const [tab, setTab] = useState<FollowTab>('following')
  const [page, setPage] = useState(1)
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null)
  const [actionError, setActionError] = useState('')
  const { data, loading, error, run } = useRequest<PageResult<FollowListItem>>()

  const loadList = (targetTab: FollowTab, targetPage: number) =>
    run(() =>
      targetTab === 'following'
        ? getMyFollowing(targetPage, PAGE_SIZE)
        : getMyFollowers(targetPage, PAGE_SIZE),
    )

  useEffect(() => {
    void loadList(tab, page)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, page])

  const switchTab = (next: FollowTab) => {
    if (next === tab) return
    setActionError('')
    setTab(next)
    setPage(1)
  }

  const handleUnfollow = async (memberId: string) => {
    if (busyMemberId) return
    setBusyMemberId(memberId)
    setActionError('')
    try {
      await unfollowMember(memberId)
      const remaining = (data?.items.length ?? 1) - 1
      if (remaining === 0 && page > 1) {
        setPage(page - 1)
      } else {
        await loadList(tab, page)
      }
    } catch (e) {
      if (e instanceof ApiError) {
        setActionError(describeApiError(e.code, e.message))
      } else {
        setActionError('取消关注失败，请稍后重试')
      }
    } finally {
      setBusyMemberId(null)
    }
  }

  const items = data?.items ?? []
  const total = data?.total ?? 0

  return (
    <PageLayout variant="account">
      <div className="mb-5">
        <h1 className="font-display text-xl text-text-primary">关注与粉丝</h1>
        <p className="mt-1 text-xs text-text-secondary">
          查看你关注的成员和关注你的成员，点击名字可前往公开档案。
        </p>
      </div>

      <div role="tablist" aria-label="关注关系" className="mb-4 flex gap-2 border-b border-rim pb-2">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'following'}
          onClick={() => switchTab('following')}
          className={
            tab === 'following'
              ? 'rounded-sm border border-ochre/45 bg-ochre/10 px-3 py-1.5 text-xs font-medium text-ochre'
              : 'rounded-sm border border-transparent px-3 py-1.5 text-xs text-text-secondary hover:text-text-primary'
          }
        >
          我关注的
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'followers'}
          onClick={() => switchTab('followers')}
          className={
            tab === 'followers'
              ? 'rounded-sm border border-ochre/45 bg-ochre/10 px-3 py-1.5 text-xs font-medium text-ochre'
              : 'rounded-sm border border-transparent px-3 py-1.5 text-xs text-text-secondary hover:text-text-primary'
          }
        >
          关注我的
        </button>
      </div>

      {actionError && (
        <p role="alert" className="mb-3 text-xs text-cinnabar">
          {actionError}
        </p>
      )}

      {loading && <LoadingState />}

      {!loading && error && (
        <ErrorState
          message={
            error.code < 0
              ? '网络异常，请检查连接后重试'
              : describeApiError(error.code, error.message)
          }
          onRetry={() => void loadList(tab, page)}
        />
      )}

      {!loading && !error && items.length === 0 && (
        <EmptyState
          text={
            tab === 'following'
              ? '你还没有关注任何成员，去成员名录逛逛吧。'
              : '暂时还没有成员关注你。'
          }
        />
      )}

      {!loading && !error && items.length > 0 && (
        <div className="panel-ink divide-y divide-rim">
          {items.map((item) => {
            const label = item.displayName || item.memberId
            const initial = label.trim().charAt(0).toUpperCase() || '?'
            const profilePath = ROUTES.MEMBER_DETAIL.replace(
              ':memberId',
              encodeURIComponent(item.memberId),
            )
            return (
              <div
                key={item.memberId}
                className="flex items-center justify-between gap-4 px-4 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-rim bg-surface-light font-display text-sm text-indigo">
                    {initial}
                  </div>
                  <div className="min-w-0">
                    <Link
                      to={profilePath}
                      className="block truncate text-sm text-text-primary hover:text-ochre transition-colors"
                    >
                      {label}
                    </Link>
                    {item.followedAt && (
                      <p className="mt-0.5 text-[11px] text-text-muted">
                        <TimeDisplay iso={item.followedAt} /> 关注
                      </p>
                    )}
                  </div>
                </div>
                {tab === 'following' && (
                  <button
                    type="button"
                    disabled={busyMemberId === item.memberId}
                    onClick={() => void handleUnfollow(item.memberId)}
                    className="shrink-0 rounded-sm border border-rim px-2.5 py-1 text-[11px] text-text-secondary transition-colors hover:border-cinnabar hover:text-cinnabar disabled:opacity-50"
                  >
                    {busyMemberId === item.memberId ? '处理中…' : '取消关注'}
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}

      {!loading && !error && total > PAGE_SIZE && (
        <Pagination
          page={page}
          pageSize={PAGE_SIZE}
          total={total}
          onChange={(nextPage) => {
            setActionError('')
            setPage(nextPage)
          }}
        />
      )}
    </PageLayout>
  )
}
