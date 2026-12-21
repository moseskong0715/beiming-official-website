/**
 * 北冥云盘文件后端 —— 绑定与下载限速。
 *
 * 契约（`docs/api-reference.md` resource 的 drive 章节）：
 * - 绑定 = 「云盘里哪个账号 + 哪条库根路径」；resource 只存元数据，文件实体在云盘。
 * - `PUT` 只有 OWNER；先由后端去云盘 verify，验证失败旧绑定原样保留（不会半途写坏）。
 * - 重新验证失败把绑定置 `INVALID` 并返回 409/43617；修好再 verify 一次回 `ACTIVE`。
 * - 限速单位 KB/s，0 = 不限；改完立即对下一次下载生效。
 */
import { get, post, put } from '../client'

export interface DriveBinding {
  configured: boolean
  ownerEmail?: string | null
  rootPath?: string | null
  rootNodeId?: number | null
  status?: string | null
  lastVerifiedAt?: string | null
  updatedBy?: string | null
  updatedAt?: string | null
}

export interface DriveDownloadLimit {
  kbps: number
  updatedAt?: string | null
}

export async function getDriveBinding() {
  return get<DriveBinding>('/api/v1/resources/admin/drive-binding')
}

export async function updateDriveBinding(payload: {
  ownerEmail: string
  rootPath: string
  reason: string
}) {
  return put<DriveBinding>('/api/v1/resources/admin/drive-binding', payload)
}

export async function verifyDriveBinding(reason: string) {
  return post<DriveBinding>('/api/v1/resources/admin/drive-binding/verify', { reason })
}

export async function getDriveDownloadLimit() {
  return get<DriveDownloadLimit>('/api/v1/resources/admin/drive-download-limit')
}

export async function setDriveDownloadLimit(kbps: number, reason: string) {
  return put<DriveDownloadLimit>('/api/v1/resources/admin/drive-download-limit', { kbps, reason })
}
