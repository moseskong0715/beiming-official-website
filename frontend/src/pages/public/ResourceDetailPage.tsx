/**
 * 资源详情 — 版本列表 + 按权限分叉的下载入口
 *
 * 公开详情返回 `versions[]`，每个版本带 `downloadEntryId`；下载要先调
 * `POST /resources/{id}/versions/{versionId}/download` 换票据，票据里的
 * `downloadUrl` 才是真实地址（公开响应从不直接给下载 URL）。
 *
 * 权限态：AUTHENTICATED 需登录、MEMBER_ONLY 需成员身份、无版本时明确说
 *「还没上传文件」而不是让按钮点了没反应。
 */
import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Download, FileArchive, Bookmark, BookmarkCheck } from 'lucide-react'
import { BackNav } from '../../components/content/BackNav'
import { withVersionPrefix } from '../../components/content/format'
import { PageLayout } from '../../components/layout/PageLayout'
import { LoadingState } from '../../components/feedback/LoadingState'
import { EmptyState } from '../../components/feedback/EmptyState'
import { ErrorState } from '../../components/feedback/ErrorState'
import { TimeDisplay } from '../../components/data-display/TimeDisplay'
import { Seal } from '../../components/common/Seal'
import { InkStroke } from '../../components/common/InkStroke'
import { useRequest } from '../../hooks/useRequest'
import { useAuth } from '../../hooks/useAuth'
import { downloadResource, getResourceDetail } from '../../api/modules/public'
import { favoriteResource, unfavoriteResource } from '../../api/modules/resourceMarks'
import { describeApiError } from '../../api/errorMessages'
import { ROUTES } from '../../constants/routes'
import type { ResourceDetailView, ResourceVersionView } from '../../types/view-models'
import { RESOURCE_TYPE_LABEL, VISIBILITY_LABEL } from './ResourceListPage'
import { useAuthStore } from '../../store/authStore'
import { ResourceAdminDrawer } from '../../components/resource/ResourceAdminDrawer'

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—'
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value.toFixed(value >= 10 || unit === 0 ? 0 : 1)} ${units[unit]}`
}

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `dl-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function ResourceDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { isAuthenticated } = useAuth()
  const { data, loading, error, run } = useRequest<ResourceDetailView>()
  const [downloading, setDownloading] = useState<string | null>(null)
  const [downloaded, setDownloaded] = useState<string | null>(null)
  const [downloadError, setDownloadError] = useState<string | null>(null)
  const [managing, setManaging] = useState(false)
  /* 收藏态只以接口回传的 `favoritedByMe` 初始化，绝不用收藏总数反推（总数是 1 不代表是我点的）。
     游客/未登录是 undefined，按钮走「去登录」。 */
  const [favorited, setFavorited] = useState<boolean | undefined>(undefined)
  const [favoriting, setFavoriting] = useState(false)
  const role = useAuthStore((state) => state.user?.role)
  const canAdmin = role === 'ADMIN' || role === 'OWNER'

  useEffect(() => {
    if (id) run(() => getResourceDetail(id))
  }, [run, id])

  /* 详情数据到了（或换了资源）就按后端回传初始化一次；没登录时是 undefined。 */
  useEffect(() => {
    setFavorited(data?.favoritedByMe)
  }, [data?.resourceId, data?.favoritedByMe])

  const handleToggleFavorite = async () => {
    if (!data) return
    if (!isAuthenticated) {
      // 不弹错、不静默失败：直接带去登录，登完回到这一页。
      window.location.href = `${ROUTES.LOGIN}?next=${encodeURIComponent(
        ROUTES.RESOURCE_DETAIL.replace(':id', data.resourceId),
      )}`
      return
    }
    setFavoriting(true)
    try {
      if (favorited) {
        await unfavoriteResource(data.resourceId)
        setFavorited(false)
      } else {
        await favoriteResource(data.resourceId)
        setFavorited(true)
      }
    } catch (e) {
      // 失败不翻按钮态（翻了就是告诉用户「成功了」），只把原因挂到下载错误那条上复用。
      const apiError = e as { code?: number; message?: string }
      setDownloadError(
        typeof apiError?.code === 'number'
          ? describeApiError(apiError.code, apiError.message)
          : '收藏操作失败，请稍后重试。',
      )
    } finally {
      setFavoriting(false)
    }
  }

  const requiresLogin = data?.visibility === 'AUTHENTICATED' && !isAuthenticated
  const requiresMember = data?.visibility === 'MEMBER_ONLY' && !isAuthenticated

  const handleDownload = async (version: ResourceVersionView) => {
    if (!data || !version.downloadEntryId) return
    setDownloading(version.versionId)
    setDownloadError(null)
    setDownloaded(null)
    try {
      const ticket = await downloadResource(data.resourceId, version.versionId, {
        downloadEntryId: version.downloadEntryId,
        clientLabel: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 60) : undefined,
        idempotencyKey: newIdempotencyKey(),
      })
      if (ticket?.downloadUrl) {
        window.open(ticket.downloadUrl, '_blank', 'noopener,noreferrer')
        setDownloaded(version.versionId)
      } else {
        setDownloadError('下载服务没有返回有效地址，请稍后再试。')
      }
    } catch (e) {
      const apiError = e as { code?: number; message?: string }
      setDownloadError(
        typeof apiError?.code === 'number'
          ? describeApiError(apiError.code, apiError.message)
          : '下载请求失败，请检查网络后重试。',
      )
    } finally {
      setDownloading(null)
    }
  }

  return (
    <PageLayout variant="public">
      <BackNav to={ROUTES.RESOURCES} label="资源中心" />

      {loading && <LoadingState />}

      {!loading && error && (
        <ErrorState
          message={
            error.code === 43600
              ? '这个资源不存在，或还没有公开。'
              : error.code < 0
                ? '网络异常，请检查连接后重试'
                : describeApiError(error.code, error.message)
          }
          onRetry={() => id && run(() => getResourceDetail(id))}
        />
      )}

      {/* 草稿/待审核的条目在公开接口里就是 43600，管理员不该被自己刚建的资源挡住 */}
      {!loading && error && canAdmin && id && (
        <div className="mb-4">
          <button
            type="button"
            className="text-xs px-3 py-1 border border-rim text-text-secondary hover:border-indigo hover:text-indigo"
            onClick={() => setManaging(true)}
          >
            以管理身份打开
          </button>
        </div>
      )}

      {!loading && !error && data && (
        <article>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <h1 className="font-display text-2xl text-indigo flex items-center gap-2">
              <Seal text="资" />
              {data.title}
            </h1>
            <div className="flex items-center gap-2 mt-1">
              {data.type && (
                <span className="text-xs px-2 py-1 border border-rim text-ochre">
                  {RESOURCE_TYPE_LABEL[data.type] ?? data.type}
                </span>
              )}
              {canAdmin && id && (
                <button
                  type="button"
                  className="text-xs px-2.5 py-1 border border-rim text-text-secondary hover:border-indigo hover:text-indigo"
                  onClick={() => setManaging(true)}
                >
                  管理
                </button>
              )}
            </div>
          </div>
          <InkStroke className="mb-4" />

          <div className="flex items-center gap-3 text-xs text-text-muted flex-wrap mb-4">
            {data.category && <span>{data.category}</span>}
            {data.version ? <span>{withVersionPrefix(data.version)}</span> : null}
            {data.downloads ? <span>累计下载 {data.downloads.toLocaleString()} 次</span> : null}
            {data.visibility && data.visibility !== 'PUBLIC' && (
              <span className="px-1.5 py-0.5 border border-rim text-ochre">
                {VISIBILITY_LABEL[data.visibility] ?? data.visibility}
              </span>
            )}
            {data.updatedAt && (
              <span>
                更新于 <TimeDisplay iso={data.updatedAt} />
              </span>
            )}
            {data.maintainerName && <span>维护人 {data.maintainerName}</span>}
          </div>

          {data.summary && (
            <p className="text-text-secondary text-sm leading-relaxed mb-3">{data.summary}</p>
          )}
          {data.description ? (
            <div className="text-text-secondary text-sm leading-relaxed whitespace-pre-line mb-6">
              {data.description}
            </div>
          ) : (
            <p className="text-xs text-text-muted mb-6">这个资源还没有填写详细说明。</p>
          )}

          {data.degraded && (
            <div className="border border-ochre/50 text-ochre text-xs px-3 py-2 mb-4">
              下载服务当前处于降级状态
              {data.degradeReasons?.length ? `（${data.degradeReasons.join('、')}）` : ''}
              ，链接可能来自旧缓存。
            </div>
          )}

          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-display text-lg text-ochre">下载</h2>
            <button
              type="button"
              onClick={handleToggleFavorite}
              disabled={favoriting}
              aria-pressed={favorited === true}
              title={isAuthenticated ? (favorited ? '取消收藏' : '收藏这个资源') : '登录后可收藏'}
              className={
                favorited
                  ? 'btn-ink-ghost btn-ink-ghost-active inline-flex items-center gap-1.5 text-xs text-ochre disabled:opacity-60'
                  : 'btn-ink-ghost inline-flex items-center gap-1.5 text-xs disabled:opacity-60'
              }
            >
              {favorited ? <BookmarkCheck size={13} /> : <Bookmark size={13} />}
              <span>{favorited ? '已收藏' : '收藏'}</span>
            </button>
          </div>

          {requiresLogin || requiresMember ? (
            <div className="panel-ink p-4 text-sm text-text-secondary">
              {requiresLogin ? '这个资源需要登录后才能下载。' : '这个资源仅对已入服成员开放。'}
              <Link
                to={`${ROUTES.LOGIN}?next=${encodeURIComponent(`${ROUTES.RESOURCE_DETAIL.replace(':id', data.resourceId)}`)}`}
                className="btn-ink text-xs px-3 py-1 ml-3 inline-block"
              >
                去登录
              </Link>
            </div>
          ) : data.versions.length === 0 ? (
            <EmptyState
              icon={<FileArchive size={28} />}
              title="还没有可下载的版本"
              text="资源已经发布，但维护人还没有上传文件。等版本上传后这里会出现下载入口。"
            />
          ) : (
            <div className="space-y-2">
              {data.versions.map((version) => {
                const canDownload = Boolean(version.downloadEntryId)
                const busy = downloading === version.versionId
                return (
                  <div
                    key={version.versionId}
                    className="panel-ink p-4 flex items-start justify-between gap-4 flex-wrap"
                  >
                    <div className="min-w-0">
                      <p className="font-display text-sm text-text-primary">
                        {version.versionName}
                        {version.title ? ` · ${version.title}` : ''}
                      </p>
                      <div className="flex items-center gap-3 text-[11px] text-text-muted mt-1 flex-wrap">
                        {version.minecraftVersions?.length ? (
                          <span>MC {version.minecraftVersions.join(' / ')}</span>
                        ) : null}
                        {version.loader && <span>{version.loader}</span>}
                        <span>{formatBytes(version.fileSizeBytes)}</span>
                        {version.releasedAt && <span>发布于 <TimeDisplay iso={version.releasedAt} /></span>}
                      </div>
                      {version.changelog && (
                        <p className="text-xs text-text-muted mt-1 line-clamp-2">{version.changelog}</p>
                      )}
                    </div>
                    <button
                      onClick={() => handleDownload(version)}
                      disabled={!canDownload || busy}
                      className="btn-ink text-xs px-3 py-1.5 flex items-center gap-1 disabled:opacity-40 shrink-0"
                      title={canDownload ? '下载' : '这个版本没有可用的下载入口'}
                    >
                      <Download size={13} />
                      {busy ? '准备中…' : canDownload ? '下载' : '暂不可下载'}
                    </button>
                  </div>
                )
              })}
            </div>
          )}

          {downloaded && (
            <p className="text-xs text-jade mt-3">已生成下载链接，若浏览器拦截了新窗口请允许弹出。</p>
          )}
          {downloadError && <p className="text-xs text-cinnabar mt-3">{downloadError}</p>}

          {data.tags?.length ? (
            <div className="flex flex-wrap gap-2 mt-6">
              {data.tags.map((tag) => (
                <span key={tag} className="text-[10px] px-2 py-0.5 border border-rim text-text-muted">
                  {tag}
                </span>
              ))}
            </div>
          ) : null}
        </article>
      )}
      {managing && id && (
        <ResourceAdminDrawer
          resourceId={id}
          onClose={() => setManaging(false)}
          onChanged={() => run(() => getResourceDetail(id))}
        />
      )}
    </PageLayout>
  )
}
