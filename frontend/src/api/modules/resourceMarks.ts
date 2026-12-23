/**
 * 资源库「我的下载记录 / 我的收藏」。
 *
 * 契约：`docs/api-reference.md` resource →「我的下载记录与收藏（2026-12-23 定）」。
 *
 * 两条口径值得记住：
 * - 下载记录只含 `actorUserId` = 当前用户的那批，匿名下载不进任何人的列表。
 * - 收藏列表只回当前仍公开可见的资源；下线/归档/删除/改 ADMIN_ONLY 的一律不出现，
 *   所以「收藏了但列表里没有」是正常现象，不是丢数据。
 */
import { get, post, del } from '../client'
import type { PageResult } from '../../types/api'

export interface MyDownloadRecord {
  ticketId: string
  resourceId: string
  /** 资源已被删除时后端给 null —— 历史记录还在，只是点不进去。 */
  resourceTitle: string | null
  resourceSlug: string | null
  versionId: string
  versionName: string | null
  downloadEntryId: string
  provider: string
  /** SUCCESS / DEGRADED / FAILED */
  result: string
  degraded: boolean
  clientLabel: string | null
  createdAt: string
}

export interface MyFavorite {
  resourceId: string
  slug: string
  type: string
  title: string
  summary: string | null
  coverUrl: string | null
  visibility: string
  publishedAt: string | null
  updatedAt: string | null
  downloads: number
  favoritedAt: string
}

export async function getMyDownloads(pageSize = 20) {
  return get<PageResult<MyDownloadRecord>>('/api/v1/resources/me/downloads', { params: { pageSize } })
}

export async function getMyFavorites(pageSize = 20) {
  return get<PageResult<MyFavorite>>('/api/v1/resources/me/favorites', { params: { pageSize } })
}

export async function favoriteResource(resourceId: string) {
  return post<{ resourceId: string; favorited: boolean; favoritedAt: string }>(
    `/api/v1/resources/${resourceId}/favorite`,
    {},
  )
}

export async function unfavoriteResource(resourceId: string) {
  return del<{ resourceId: string; favorited: boolean }>(
    `/api/v1/resources/${resourceId}/favorite`,
  )
}
