/**
 * 成员名录 — 公开成员档案
 *
 * 后端 `GET /profile/members` 只返回 `visibility=PUBLIC` 且状态 ACTIVE/INACTIVE/SUSPENDED
 * 的档案；`group` 是成员组对象，已由 api/modules/public.ts 归一成 `groupName`。
 *
 * 交付口径：搜索 / 排序 / 分页 / 空态（区分「没有筛选结果」与「还没有公开档案」）/
 * 错误态（带原因和重试）/ 加载态。公开页不要求登录，因此没有登录墙。
 */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'
import { PageLayout } from '../../components/layout/PageLayout'
import { LoadingState } from '../../components/feedback/LoadingState'
import { EmptyState } from '../../components/feedback/EmptyState'
import { ErrorState } from '../../components/feedback/ErrorState'
import { Pagination } from '../../components/data-display/Pagination'
import { TimeDisplay } from '../../components/data-display/TimeDisplay'
import { Seal } from '../../components/common/Seal'
import { InkStroke } from '../../components/common/InkStroke'
import { useRequest } from '../../hooks/useRequest'
import { usePagination } from '../../hooks/usePagination'
import { memberPath, useMemberContextActions } from '../../hooks/useMemberContextActions'
import { getMembers, getMemberGroups, type MemberGroupOption } from '../../api/modules/public'
import { describeApiError } from '../../api/errorMessages'
import type { MemberSummary } from '../../types/domain'
import type { PageResult } from '../../types/api'
import { leadSentence } from '../../lib/leadText'
import { RevealOnScroll } from '../../lib/scrollMotion'

const SORT_OPTIONS = [
  { value: 'joinedAt_desc', label: '最近加入' },
  { value: 'joinedAt_asc', label: '最早加入' },
  { value: 'displayName_asc', label: '按名字' },
] as const

const MEMBER_STATUS_LABEL: Record<string, string> = {
  ACTIVE: '成员',
  INACTIVE: '暂离',
  SUSPENDED: '停用',
}

function MemberAvatar({ member }: { member: MemberSummary }) {
  const [broken, setBroken] = useState(false)
  const showImage = Boolean(member.avatarUrl) && !broken

  return (
    <div className="w-14 h-14 rounded-full border border-rim bg-surface-light flex items-center justify-center overflow-hidden shrink-0">
      {showImage ? (
        <img
          src={member.avatarUrl}
          alt={`${member.displayName} 的头像`}
          className="w-full h-full object-cover"
          onError={() => setBroken(true)}
        />
      ) : (
        <span className="font-display text-xl text-indigo">
          {member.displayName.trim().charAt(0) || '?'}
        </span>
      )}
    </div>
  )
}

export function MemberListPage() {
  const [draft, setDraft] = useState('')
  const [keyword, setKeyword] = useState('')
  const [sort, setSort] = useState<string>('joinedAt_desc')
  const [groupId, setGroupId] = useState('')
  const [groups, setGroups] = useState<MemberGroupOption[]>([])
  const { page, pageSize, goTo, reset } = usePagination()
  const { data, loading, error, run } = useRequest<PageResult<MemberSummary>>()
  const navigate = useNavigate()
  const [notice, setNotice] = useState<string | null>(null)

  // 右键落在哪个成员上 → 查看公开档案 / 复制链接（菜单本体归 StationMenu）
  useMemberContextActions({ members: data?.items ?? [], navigate, onNotice: setNotice })

  // 组清单只拉一次；拿不到就整排标签不显示，成员列表照旧能用（降级不报错）。
  useEffect(() => {
    let cancelled = false
    getMemberGroups()
      .then((options) => {
        if (!cancelled) setGroups(options)
      })
      .catch(() => {
        if (!cancelled) setGroups([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    run(() =>
      getMembers({
        page,
        pageSize,
        sort,
        keyword: keyword || undefined,
        groupId: groupId || undefined,
      }),
    )
  }, [run, page, pageSize, sort, keyword, groupId])

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault()
    const next = draft.trim()
    if (next === keyword) return
    setKeyword(next)
    reset()
  }

  const clearSearch = () => {
    setDraft('')
    setKeyword('')
    reset()
  }

  const filtered = keyword.length > 0

  return (
    <PageLayout variant="public">
      <div className="flex items-start justify-between gap-4 flex-wrap mb-2">
        <h1 className="font-display text-h3 text-indigo flex items-center gap-2">
          <Seal text="成" />
          社区成员
        </h1>
        {data && (
          <span className="text-xs text-text-muted mt-2">共 {data.total} 位公开成员</span>
        )}
      </div>
      <InkStroke className="mb-6" />

      {notice && (
        <div
          role="status"
          className="mb-4 text-xs text-ochre border border-ochre/40 bg-ochre/5 px-3 py-1.5"
        >
          {notice}
        </div>
      )}

      {groups.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-4" role="group" aria-label="按成员组筛选">
          <button
            type="button"
            onClick={() => {
              setGroupId('')
              reset()
            }}
            className={`text-xs px-2.5 py-1 border transition-colors ${
              groupId === ''
                ? 'border-indigo text-indigo'
                : 'border-rim text-text-muted hover:text-text-primary'
            }`}
          >
            全部
          </button>
          {groups.map((group) => (
            <button
              key={group.groupId}
              type="button"
              onClick={() => {
                setGroupId(group.groupId)
                reset()
              }}
              title={group.description || undefined}
              className={`text-xs px-2.5 py-1 border transition-colors ${
                groupId === group.groupId
                  ? 'border-indigo text-indigo'
                  : 'border-rim text-text-muted hover:text-text-primary'
              }`}
            >
              {group.name}
              <span className="ml-1 opacity-60">{group.memberCount}</span>
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 mb-6">
        <form onSubmit={submitSearch} role="search" className="flex gap-2">
          <input
            type="search"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="搜索成员名或游戏 ID"
            aria-label="搜索成员"
            className="cotton-input px-3 py-1.5 text-body w-56"
          />
          <button type="submit" className="btn-ink text-xs px-3 py-1.5 flex items-center gap-1">
            <Search size={13} />
            搜索
          </button>
        </form>
        {filtered && (
          <button onClick={clearSearch} className="text-xs text-ochre hover:text-indigo">
            清除筛选
          </button>
        )}
        <label className="flex items-center gap-2 text-xs text-text-muted ml-auto">
          排序
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value)
              reset()
            }}
            className="bg-surface border border-rim text-text-primary px-2 py-1 text-xs outline-none focus:border-indigo"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {loading && <LoadingState />}

      {!loading && error && (
        <ErrorState
          message={
            error.code < 0
              ? '网络异常，请检查连接后重试'
              : describeApiError(error.code, error.message)
          }
          onRetry={() =>
            run(() => getMembers({ page, pageSize, sort, keyword: keyword || undefined }))
          }
        />
      )}

      {!loading && !error && !data?.items.length && (
        <EmptyState
          title={filtered ? '没有匹配的成员' : '还没有公开的成员档案'}
          text={
            filtered
              ? `没有找到与「${keyword}」相关的成员，换个关键词或清除筛选再试。`
              : '成员档案在通过白名单审核并激活后建立。档案设为公开后才会出现在这里。'
          }
          action={
            filtered ? (
              <button onClick={clearSearch} className="btn-ink-ghost text-xs px-3 py-1">
                清除筛选
              </button>
            ) : null
          }
        />
      )}

      {!loading && !error && data && data.items.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {data.items.map((member, i) => (
            <RevealOnScroll key={member.memberId} delay={(i % 3) * 60}>
            <div
              role="link"
              tabIndex={0}
              data-member-id={member.memberId}
              aria-label={`查看 ${member.displayName} 的公开档案`}
              onClick={() => navigate(memberPath(member.memberId))}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  navigate(memberPath(member.memberId))
                }
              }}
              className="cotton-panel cotton-panel-hover flex gap-3 items-start cursor-pointer p-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo"
            >
              <MemberAvatar member={member} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <p className="flex items-center gap-1.5 font-display text-sm text-text-primary">
                    {/* 2026-12-09：列表里直接能看出来谁在官网，不用点进去。
                        和详情页那个「官网」行同一口径（5 分钟内有请求）。 */}
                    {member.onlineNow && (
                      <i
                        role="img"
                        aria-label="官网在线"
                        title="官网在线"
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-jade"
                      />
                    )}
                    <span className="truncate">{member.displayName}</span>
                  </p>
                  {member.groupName && (
                    <span className="text-[10px] px-1.5 py-0.5 border border-rim text-ochre">
                      {member.groupName}
                    </span>
                  )}
                  {member.status && member.status !== 'ACTIVE' && (
                    <span className="text-[10px] text-text-muted">
                      {MEMBER_STATUS_LABEL[member.status] ?? member.status}
                    </span>
                  )}
                </div>
                {member.minecraftName && (
                  <p className="text-xs text-indigo truncate mt-0.5">{member.minecraftName}</p>
                )}
                {member.bio && (
                  <p className="text-xs text-text-muted mt-1">{leadSentence(member.bio)}</p>
                )}
                {member.joinedAt && (
                  <p className="text-[10px] text-text-muted mt-1.5">
                    <TimeDisplay iso={member.joinedAt} /> 加入
                  </p>
                )}
              </div>
            </div>
            </RevealOnScroll>
          ))}
        </div>
      )}

      {!loading && !error && data && data.total > pageSize && (
        <Pagination page={page} pageSize={pageSize} total={data.total} onChange={goTo} />
      )}
    </PageLayout>
  )
}
