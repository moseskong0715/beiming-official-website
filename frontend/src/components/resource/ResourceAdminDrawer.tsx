/**
 * 资源管理抽屉 —— 资源详情页「管理」打开。
 *
 * 两件事：推状态、管版本。新建资源在列表页，不在这一层。
 * 所有写操作都要 reason（顶部一条共用），进审计。
 * 版本是重点：没有启用版本，公开页只有「暂无下载」。
 */
import { useCallback, useEffect, useState } from 'react'
import { SideDrawer } from '../common/SideDrawer'
import { StatusTransitionPanel } from '../admin/StatusTransitionPanel'
import {
  createResourceVersion,
  getAdminResource,
  listResourceVersions,
  setResourceVersionEnabled,
  transitionResource,
  type AdminResourceVersion,
  type ResourceTransition,
} from '../../api/modules/resourceAdmin'

interface Props {
  resourceId: string
  onClose: () => void
  onChanged: () => void
}

type Action = { key: ResourceTransition; label: string; tone?: 'primary' | 'danger'; needOpinion?: boolean }

const STATUS_LABEL: Record<string, string> = {
  DRAFT: '草稿',
  PENDING_REVIEW: '待审核',
  APPROVED: '已通过',
  PUBLISHED: '已发布',
  OFFLINE: '已下架',
  NEEDS_CHANGES: '待修改',
  REJECTED: '已驳回',
  ARCHIVED: '已归档',
  DELETED: '已删除',
}

function actionsFor(status: string): Action[] {
  const list: Action[] = []
  if (['DRAFT', 'NEEDS_CHANGES', 'REJECTED'].includes(status)) {
    list.push({ key: 'submit-review', label: '提交审核', tone: 'primary' })
  }
  if (status === 'PENDING_REVIEW') {
    list.push({ key: 'approve', label: '审核通过', tone: 'primary', needOpinion: true })
    list.push({ key: 'reject', label: '驳回', needOpinion: true })
    list.push({ key: 'request-changes', label: '要求修改', needOpinion: true })
  }
  if (['APPROVED', 'OFFLINE'].includes(status)) {
    list.push({ key: 'publish', label: '发布', tone: 'primary' })
  }
  if (status === 'PUBLISHED') {
    list.push({ key: 'offline', label: '下架' })
  }
  if (['DRAFT', 'NEEDS_CHANGES', 'REJECTED', 'OFFLINE'].includes(status)) {
    list.push({ key: 'archive', label: '归档', tone: 'danger' })
  }
  return list
}

function errorMessage(error: unknown): string {
  if (error && typeof error === 'object') {
    const code = (error as { code?: number }).code
    if (code === 43610) return '归档或删除过的资源不能再加版本。'
    if ('message' in error) return String((error as { message?: unknown }).message ?? '操作失败')
  }
  return '操作失败'
}

export function ResourceAdminDrawer({ resourceId, onClose, onChanged }: Props) {
  const [status, setStatus] = useState('')
  const [reason, setReason] = useState('')
  const [opinion, setOpinion] = useState('')
  const [versions, setVersions] = useState<AdminResourceVersion[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [versionName, setVersionName] = useState('')
  const [provider, setProvider] = useState('EXTERNAL_URL')
  const [url, setUrl] = useState('')
  const [changelog, setChangelog] = useState('')

  const refresh = useCallback(async () => {
    try {
      const item = await getAdminResource(resourceId)
      setStatus(String(item.status ?? ''))
    } catch {
      /* 拿不到状态就只留版本区 */
    }
    try {
      setVersions(await listResourceVersions(resourceId))
    } catch {
      setVersions([])
    }
  }, [resourceId])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const apply = async (process: () => Promise<unknown>, done: string) => {
    if (!reason.trim()) {
      setError('先填操作理由，所有写操作都要进审计')
      return
    }
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await process()
      setNotice(done)
      await refresh()
      onChanged()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const transition = (action: Action) => {
    if (action.needOpinion && !opinion.trim()) {
      setError('审核类动作要填审核意见')
      return
    }
    void apply(
      () =>
        transitionResource(resourceId, action.key, {
          reason: reason.trim(),
          reviewOpinion: action.needOpinion ? opinion.trim() : undefined,
        }),
      `已${action.label}`,
    )
  }

  const addVersion = () => {
    if (!versionName.trim() || !url.trim()) {
      setError(
        provider === 'DRIVE_NODE'
          ? '版本号和云盘路径都要填'
          : '版本号和下载地址都要填',
      )
      return
    }
    void apply(
      () =>
        createResourceVersion(resourceId, {
          versionName: versionName.trim(),
          provider,
          status: 'ACTIVE',
          ...(provider === 'DRIVE_NODE'
            ? { driveNodePath: url.trim() }
            : { url: url.trim() }),
          changelog: changelog.trim() || undefined,
          reason: reason.trim(),
        }),
      `已添加版本 ${versionName}`,
    )
    setVersionName('')
    setUrl('')
    setChangelog('')
  }

  const toggleVersion = (version: AdminResourceVersion, enabled: boolean) => {
    void apply(
      () => setResourceVersionEnabled(resourceId, version.versionId, enabled, reason.trim()),
      `版本 ${version.versionName} 已${enabled ? '启用' : '停用'}`,
    )
  }

  const actions = actionsFor(status)

  return (
    <SideDrawer
      title="管理资源"
      description={`当前状态：${STATUS_LABEL[status] ?? status}`}
      onClose={onClose}
      widthClass="max-w-[620px]"
    >
      <StatusTransitionPanel
        statusLabel={(STATUS_LABEL[status] ?? status) || '加载中'}
        actions={actions}
        reason={reason}
        onReasonChange={setReason}
        reasonPlaceholder="例如：补齐版本 / 审核通过"
        opinion={opinion}
        onOpinionChange={setOpinion}
        busy={busy}
        error={error}
        notice={notice}
        onAction={(key) => {
          const action = actions.find((item) => item.key === key)
          if (action) transition(action)
        }}
      >

        <section>
          <div className="mb-2 flex items-baseline justify-between">
            <h3 className="text-[11px] tracking-[0.14em] text-text-muted">版本</h3>
            <span className="text-[11.5px] text-text-muted">{versions.length} 个</span>
          </div>
          {versions.length === 0 && (
            <p className="mb-2 text-[12.5px] text-text-muted">还没有版本。没有启用版本时，公开页只显示「暂无下载」。</p>
          )}
          <ul className="mb-3 space-y-1.5">
            {versions.map((version) => (
              <li
                key={version.versionId}
                className="flex flex-wrap items-center gap-2 rounded-sm border border-rim px-2.5 py-1.5 text-[12.5px]"
              >
                <span className="min-w-0 flex-1 truncate text-text-primary">{version.versionName}</span>
                <span className="text-[11.5px] text-text-muted">
                  {version.status === 'ENABLED' ? '已启用' : '已停用'}
                </span>
                <button
                  type="button"
                  disabled={busy}
                  className="text-[12px] text-indigo disabled:opacity-40"
                  onClick={() => toggleVersion(version, version.status !== 'ENABLED')}
                >
                  {version.status === 'ENABLED' ? '停用' : '启用'}
                </button>
              </li>
            ))}
          </ul>

          <div className="rounded-sm border border-rim p-3 space-y-2">
            <span className="text-[11px] tracking-[0.14em] text-text-muted">新增版本</span>
            <div className="grid grid-cols-2 gap-2">
              <input
                className="rounded-sm border border-rim bg-transparent px-2 py-1 text-[12.5px]"
                value={versionName}
                onChange={(event) => setVersionName(event.target.value)}
                placeholder="版本号，如 v2.1"
              />
              {/* 数据库 resource_download_entries_provider_check 现在允许三个值：外部直链 / Cloudreve 分享 / 北冥云盘节点 */}
              <select
                className="rounded-sm border border-rim bg-transparent px-2 py-1 text-[12.5px]"
                value={provider}
                onChange={(event) => setProvider(event.target.value)}
              >
                <option value="EXTERNAL_URL">外部直链</option>
                <option value="CLOUDREVE_SHARE">Cloudreve 分享</option>
                <option value="DRIVE_NODE">北冥云盘文件</option>
              </select>
            </div>
            <input
              className="w-full rounded-sm border border-rim bg-transparent px-2 py-1 text-[12.5px]"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder={
                provider === 'DRIVE_NODE'
                  ? '云盘路径，如 /资源库/整合包/北冥整合包-v2.4.zip'
                  : '下载地址 https://…'
              }
            />
            <input
              className="w-full rounded-sm border border-rim bg-transparent px-2 py-1 text-[12.5px]"
              value={changelog}
              onChange={(event) => setChangelog(event.target.value)}
              placeholder="更新说明（可选）"
            />
            <button
              type="button"
              disabled={busy}
              className="btn-ink px-3 py-1 text-[12.5px] disabled:opacity-40"
              onClick={addVersion}
            >
              添加版本
            </button>
          </div>
        </section>
      </StatusTransitionPanel>
    </SideDrawer>
  )
}
