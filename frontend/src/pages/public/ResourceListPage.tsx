/**
 * 资源中心 — 公开资源列表
 *
 * 后端 `GET /resources` 只返回 PUBLISHED 且可见的资源；`category` 是对象、
 * 版本在 `latestVersion.versionName`、是否可下载看 `downloadAvailable`。
 * 下载次数在 `downloads`（后端 2026-12-05 起从 resource_download_records 聚合），0 次时不显示。
 */
import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { withVersionPrefix } from '../../components/content/format'
import { PageLayout } from '../../components/layout/PageLayout'
import { LibraryShell } from '../../components/library/LibraryShell'
import { LoadingState } from '../../components/feedback/LoadingState'
import { EmptyState } from '../../components/feedback/EmptyState'
import { ErrorState } from '../../components/feedback/ErrorState'
import { Pagination } from '../../components/data-display/Pagination'
import { useRequest } from '../../hooks/useRequest'
import { usePagination } from '../../hooks/usePagination'
import { getResourceCategories, getResources } from '../../api/modules/public'
import { describeApiError } from '../../api/errorMessages'
import { ROUTES } from '../../constants/routes'
import { useAuthStore } from '../../store/authStore'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ResourceCreateDrawer } from '../../components/resource/ResourceCreateDrawer'
import type { ResourceSummary } from '../../types/domain'
import type { PageResult } from '../../types/api'
import { leadSentence } from '../../lib/leadText'

export const RESOURCE_TYPE_LABEL: Record<string, string> = {
  CLIENT_PACK: '客户端整合',
  RESOURCE_PACK: '资源包',
  SHADER_PACK: '光影包',
  MAP_FILE: '地图存档',
  RULE_DOCUMENT: '规则文档',
  ACTIVITY_RESOURCE: '活动资源',
  GUIDE_ATTACHMENT: '指南附件',
  OTHER: '其他',
}

export const VISIBILITY_LABEL: Record<string, string> = {
  PUBLIC: '公开',
  AUTHENTICATED: '需登录',
  MEMBER_ONLY: '仅成员',
  ADMIN_ONLY: '仅管理员',
}


export function ResourceListPage() {
  const [draft, setDraft] = useState('')
  const [keyword, setKeyword] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [categories, setCategories] = useState<{ categoryId: string; name: string }[]>([])
  const [creating, setCreating] = useState(false)
  const role = useAuthStore((state) => state.user?.role)
  const canAdmin = role === 'ADMIN' || role === 'OWNER'
  const navigate = useNavigate()
  /**
   * 类型筛选以 URL `?type=` 为准：左侧图标栏是按类型分区的导航（客户端整合/资源包/光影包…），
   * 分区要能直接分享、刷新不丢。下拉框改动时同步写回地址栏，两条路共用一个真源。
   * 非法的 type 值一律当「全部」处理，避免手改地址栏把页面筛成空。
   */
  const [searchParams, setSearchParams] = useSearchParams()
  const typeParam = searchParams.get('type') ?? ''
  const type = typeParam in RESOURCE_TYPE_LABEL ? typeParam : ''
  const setType = (next: string) => {
    const params = new URLSearchParams(searchParams)
    if (next) params.set('type', next)
    else params.delete('type')
    setSearchParams(params, { replace: true })
    reset()
  }
  const { page, pageSize, goTo, reset } = usePagination({ defaultPageSize: 12 })
  const { data, loading, error, run } = useRequest<PageResult<ResourceSummary>>()

  useEffect(() => {
    getResourceCategories()
      .then((payload) => {
        const raw = payload as { items?: Array<{ categoryId?: unknown; name?: unknown }> }
        setCategories(
          (raw.items ?? []).map((category) => ({
            categoryId: String(category.categoryId ?? ''),
            name: String(category.name ?? ''),
          })),
        )
      })
      .catch(() => setCategories([]))
  }, [])

  useEffect(() => {
    run(() =>
      getResources({
        page,
        pageSize,
        keyword: keyword || undefined,
        type: type || undefined,
        categoryId: categoryId || undefined,
      }),
    )
  }, [run, page, pageSize, keyword, type, categoryId])

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault()
    const next = draft.trim()
    if (next === keyword) return
    setKeyword(next)
    reset()
  }

  const clearFilters = () => {
    setDraft('')
    setKeyword('')
    setType('')
    setCategoryId('')
    reset()
  }

  const filtered = Boolean(keyword || type || categoryId)

  return (
    <PageLayout variant="public">
      <LibraryShell
        trail={type ? ['资源库', RESOURCE_TYPE_LABEL[type] ?? type] : ['资源库']}
        actions={
          <>
            {data && <span className="text-xs text-text-muted">共 {data.total} 份资源</span>}
            {canAdmin && (
              <button
                type="button"
                className="text-xs px-3 py-1.5 border border-rim text-text-secondary hover:border-indigo hover:text-indigo"
                onClick={() => setCreating(true)}
              >
                新建资源
              </button>
            )}
          </>
        }
        bar={
          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={submitSearch} role="search" className="flex gap-2">
              <input
                type="search"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="搜索资源标题"
                aria-label="搜索资源"
                className="bg-surface border border-rim text-text-primary px-3 py-1.5 text-sm w-52
                  placeholder:text-text-muted focus:border-indigo outline-none"
              />
              <button type="submit" className="btn-ink text-xs px-3 py-1.5 flex items-center gap-1">
                <Search size={13} />
                搜索
              </button>
            </form>
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              aria-label="按类型筛选"
              className="bg-surface border border-rim text-text-primary px-2 py-1.5 text-xs outline-none focus:border-indigo"
            >
              <option value="">全部类型</option>
              {Object.entries(RESOURCE_TYPE_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value)
                reset()
              }}
              aria-label="按分类筛选"
              className="bg-surface border border-rim text-text-primary px-2 py-1.5 text-xs outline-none focus:border-indigo"
            >
              <option value="">全部分类</option>
              {categories.map((category) => (
                <option key={category.categoryId} value={category.categoryId}>
                  {category.name}
                </option>
              ))}
            </select>
            {filtered && (
              <button onClick={clearFilters} className="text-xs text-ochre hover:text-indigo">
                清除筛选
              </button>
            )}
          </div>
        }
        statusLeft={data ? `共 ${data.total} 项` : '共 0 项'}
        aside={
          <>
            <p className="text-xs font-medium text-text-primary">资源库</p>
            <p className="text-[11px] leading-relaxed text-text-muted">
              整合包、资源包、地图存档与规则文档统一放在这里；素材库是独立分区，从左侧图标栏进入。
            </p>
            <Link to={ROUTES.MATERIALS} className="text-xs text-indigo hover:underline">
              前往素材库 →
            </Link>
          </>
        }
      >

      {loading && <LoadingState />}

      {!loading && error && (
        <ErrorState
          message={
            error.code < 0
              ? '网络异常，请检查连接后重试'
              : describeApiError(error.code, error.message)
          }
          onRetry={() =>
            run(() =>
              getResources({
                page,
                pageSize,
                keyword: keyword || undefined,
                type: type || undefined,
                categoryId: categoryId || undefined,
              }),
            )
          }
        />
      )}

      {!loading && !error && !data?.items.length && (
        <EmptyState
          title={filtered ? '没有匹配的资源' : '还没有公开资源'}
          text={
            filtered
              ? '换个关键词或类型再试，也可以清除筛选查看全部。'
              : '客户端、地图、规则文档等资源发布后会出现在这里。'
          }
          action={
            filtered ? (
              <button onClick={clearFilters} className="btn-ink-ghost text-xs px-3 py-1">
                清除筛选
              </button>
            ) : null
          }
        />
      )}

      {!loading && !error && data && data.items.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-separate border-spacing-y-1.5 text-left">
            <thead>
              <tr className="text-[11px] text-text-muted">
                <th scope="col" className="px-4 py-0 font-normal">名称</th>
                <th scope="col" className="px-4 py-0 font-normal w-32">类型</th>
                <th scope="col" className="px-4 py-0 font-normal w-28">版本</th>
                <th scope="col" className="px-4 py-0 font-normal w-24">下载</th>
                <th scope="col" className="px-4 py-0 font-normal w-24">可见性</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((resource) => (
                <tr key={resource.resourceId} className="group">
                  <td className="rounded-l-[8px] border-y border-l border-rim bg-surface px-4 py-3 align-middle group-hover:border-rim-active">
                    <Link
                      to={ROUTES.RESOURCE_DETAIL.replace(':id', resource.resourceId)}
                      state={{ title: resource.title }}
                      className="block min-w-0"
                    >
                      <span className="block truncate text-sm font-medium text-text-primary group-hover:text-indigo">
                        {resource.title}
                      </span>
                      {resource.summary && (
                        <span className="mt-0.5 block truncate text-xs text-text-muted">
                          {leadSentence(resource.summary)}
                        </span>
                      )}
                    </Link>
                  </td>
                  <td className="border-y border-rim bg-surface px-4 py-3 align-middle group-hover:border-rim-active">
                    {resource.type ? (
                      <span className="inline-block whitespace-nowrap rounded-[4px] border border-rim px-1.5 py-0.5 text-[11px] text-ochre">
                        {RESOURCE_TYPE_LABEL[resource.type] ?? resource.type}
                      </span>
                    ) : (
                      <span className="text-xs text-text-muted">—</span>
                    )}
                  </td>
                  <td className="border-y border-rim bg-surface px-4 py-3 align-middle text-xs text-text-muted group-hover:border-rim-active">
                    {resource.latestVersionName ? withVersionPrefix(resource.latestVersionName) : '—'}
                  </td>
                  <td className="border-y border-rim bg-surface px-4 py-3 align-middle text-xs text-text-muted group-hover:border-rim-active">
                    <span className={resource.downloadAvailable ? 'text-jade' : undefined}>
                      {resource.downloadAvailable ? '可下载' : '暂无下载'}
                    </span>
                    {resource.downloads > 0 && (
                      <span className="ml-1.5">↓ {resource.downloads.toLocaleString()}</span>
                    )}
                  </td>
                  <td className="rounded-r-[8px] border-y border-r border-rim bg-surface px-4 py-3 align-middle group-hover:border-rim-active">
                    {resource.visibility && resource.visibility !== 'PUBLIC' ? (
                      <span className="inline-block whitespace-nowrap rounded-[4px] border border-rim px-1.5 py-0.5 text-[11px] text-ochre">
                        {VISIBILITY_LABEL[resource.visibility] ?? resource.visibility}
                      </span>
                    ) : (
                      <span className="text-xs text-text-muted">公开</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && !error && data && data.total > pageSize && (
        <Pagination page={page} pageSize={pageSize} total={data.total} onChange={goTo} />
      )}
      {creating && (
        <ResourceCreateDrawer
          onClose={() => setCreating(false)}
          onCreated={(resource) => {
            setCreating(false)
            if (resource?.resourceId) navigate(`/resources/${resource.resourceId}`)
          }}
        />
      )}
      </LibraryShell>
    </PageLayout>
  )
}
