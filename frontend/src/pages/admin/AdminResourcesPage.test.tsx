/**
 * 资源管理页 —— 锁住审核流转与版本新增的必填项。
 * 版本是重点：没有启用版本时公开页只有「暂无下载」，所以「加第一个版本」必须走通。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const h = vi.hoisted(() => ({
  listAdminResources: vi.fn(),
  transitionResource: vi.fn(),
  listResourceVersions: vi.fn(),
  createResourceVersion: vi.fn(),
  setResourceVersionEnabled: vi.fn(),
  getDriveBinding: vi.fn(),
  getDriveDownloadLimit: vi.fn(),
  updateDriveBinding: vi.fn(),
  verifyDriveBinding: vi.fn(),
  setDriveDownloadLimit: vi.fn(),
  role: { value: 'ADMIN' as string },
}))

vi.mock('../../api/modules/resourceAdmin', () => ({
  listAdminResources: h.listAdminResources,
  transitionResource: h.transitionResource,
  listResourceVersions: h.listResourceVersions,
  createResourceVersion: h.createResourceVersion,
  setResourceVersionEnabled: h.setResourceVersionEnabled,
}))
// 页面顶部现在有一块云盘绑定面板，也会发请求；不 mock 它测试就碰真 client。
vi.mock('../../api/modules/resourceDrive', () => ({
  getDriveBinding: h.getDriveBinding,
  getDriveDownloadLimit: h.getDriveDownloadLimit,
  updateDriveBinding: h.updateDriveBinding,
  verifyDriveBinding: h.verifyDriveBinding,
  setDriveDownloadLimit: h.setDriveDownloadLimit,
}))
vi.mock('../../hooks/usePermissions', () => ({
  usePermissions: () => {
    const rank: Record<string, number> = { USER: 0, HELPER: 1, ADMIN: 2, OWNER: 3 }
    return {
      user: { role: h.role.value },
      hasRole: (required: string) => rank[h.role.value] >= (rank[required] ?? 99),
      hasCapability: () => false,
      canAccessAdmin: rank[h.role.value] >= 1,
      canAccessOps: false,
    }
  },
}))

import { AdminResourcesPage } from './AdminResourcesPage'

const pending = {
  resourceId: 'res-1',
  slug: 'auth-doc',
  title: '认证说明',
  status: 'PENDING_REVIEW',
  type: 'DOCUMENT',
  visibility: 'AUTHENTICATED',
  category: { categoryId: 'cat-1', name: '文档' },
  updatedAt: '2026-12-03T20:00:00+08:00',
}

const published = { ...pending, resourceId: 'res-2', title: '客户端整合包', status: 'PUBLISHED' }

function renderPage() {
  return render(
    <MemoryRouter>
      <AdminResourcesPage />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  h.listAdminResources.mockReset()
  h.transitionResource.mockReset()
  h.listResourceVersions.mockReset()
  h.createResourceVersion.mockReset()
  h.setResourceVersionEnabled.mockReset()
  h.role.value = 'ADMIN'
  h.getDriveBinding.mockReset()
  h.getDriveDownloadLimit.mockReset()
  h.updateDriveBinding.mockReset()
  h.verifyDriveBinding.mockReset()
  h.setDriveDownloadLimit.mockReset()
  h.getDriveBinding.mockResolvedValue({ configured: false })
  h.getDriveDownloadLimit.mockResolvedValue({ kbps: 1229 })
  h.listAdminResources.mockResolvedValue({ items: [pending], page: 1, pageSize: 20, total: 1 })
  h.listResourceVersions.mockResolvedValue([])
  h.transitionResource.mockResolvedValue({ ...pending, status: 'APPROVED' })
  h.createResourceVersion.mockResolvedValue({ versionId: 'v-1', versionName: '1.0.0' })
})

describe('资源管理', () => {
  it('默认拉待审核队列并显示状态', async () => {
    renderPage()
    expect(await screen.findByText('认证说明')).toBeTruthy()
    expect(h.listAdminResources).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'PENDING_REVIEW', page: 1, pageSize: 20 }),
    )
    expect(screen.getByText('文档')).toBeTruthy()
  })

  it('审核缺审核意见时本地拦下', async () => {
    renderPage()
    await screen.findByText('认证说明')
    fireEvent.click(screen.getByRole('button', { name: /认证说明/ }))

    fireEvent.change(screen.getByLabelText('处理说明（只进审计）'), {
      target: { value: '内容没问题' },
    })
    fireEvent.click(screen.getByRole('button', { name: '审核通过' }))

    expect(await screen.findByText('审核意见必填，作者能看到这段话。')).toBeTruthy()
    expect(h.transitionResource).not.toHaveBeenCalled()
  })

  it('填齐后按契约提交审核通过', async () => {
    renderPage()
    await screen.findByText('认证说明')
    fireEvent.click(screen.getByRole('button', { name: /认证说明/ }))

    fireEvent.change(screen.getByLabelText('处理说明（只进审计）'), {
      target: { value: '内容没问题' },
    })
    fireEvent.change(screen.getByLabelText('审核意见（作者可见，必填）'), {
      target: { value: '说明写得很清楚' },
    })
    fireEvent.click(screen.getByRole('button', { name: '审核通过' }))

    await waitFor(() => expect(h.transitionResource).toHaveBeenCalledTimes(1))
    expect(h.transitionResource).toHaveBeenCalledWith('res-1', 'approve', {
      reason: '内容没问题',
      reviewOpinion: '说明写得很清楚',
    })
  })

  it('没有版本时提示「公开页只显示暂无下载」，并给出加版本表单', async () => {
    renderPage()
    await screen.findByText('认证说明')
    fireEvent.click(screen.getByRole('button', { name: /认证说明/ }))

    expect(
      await screen.findByText('还没有版本。没有启用版本时，公开页只显示「暂无下载」。'),
    ).toBeTruthy()
    expect(screen.getByRole('button', { name: '添加版本' })).toBeTruthy()
  })

  it('版本号或地址没填时本地拦下', async () => {
    renderPage()
    await screen.findByText('认证说明')
    fireEvent.click(screen.getByRole('button', { name: /认证说明/ }))
    await screen.findByRole('button', { name: '添加版本' })

    fireEvent.click(screen.getByRole('button', { name: '添加版本' }))
    expect(await screen.findByText('版本号与下载地址必填。')).toBeTruthy()
    expect(h.createResourceVersion).not.toHaveBeenCalled()
  })

  it('填完版本信息后提交 versionName 与 downloadEntry', async () => {
    renderPage()
    await screen.findByText('认证说明')
    fireEvent.click(screen.getByRole('button', { name: /认证说明/ }))
    await screen.findByRole('button', { name: '添加版本' })

    fireEvent.change(screen.getByPlaceholderText('版本号，如 1.2.0'), { target: { value: '1.0.0' } })
    fireEvent.change(screen.getByPlaceholderText('下载地址（https://…）'), {
      target: { value: 'https://example.test/pkg.zip' },
    })
    fireEvent.change(screen.getByPlaceholderText('原因（必填，进审计）'), {
      target: { value: '首次上传' },
    })
    fireEvent.click(screen.getByRole('button', { name: '添加版本' }))

    await waitFor(() => expect(h.createResourceVersion).toHaveBeenCalledTimes(1))
    // provider 只能是数据库约束里的 EXTERNAL_URL / CLOUDREVE_SHARE；
    // 原来默认的 CLOUDREVE 会让 INSERT 撞 resource_download_entries_provider_check
    expect(h.createResourceVersion).toHaveBeenCalledWith('res-1', {
      versionName: '1.0.0',
      provider: 'EXTERNAL_URL',
      status: 'ACTIVE',
      url: 'https://example.test/pkg.zip',
      changelog: undefined,
      reason: '首次上传',
    })
  })

  it('HELPER 能审核但看不到发布与版本启停', async () => {
    h.role.value = 'HELPER'
    h.listAdminResources.mockResolvedValue({
      items: [{ ...published, status: 'APPROVED' }],
      page: 1,
      pageSize: 20,
      total: 1,
    })

    renderPage()
    await screen.findByText('客户端整合包')
    fireEvent.click(screen.getByRole('button', { name: /客户端整合包/ }))

    expect(screen.queryByRole('button', { name: '发布' })).toBeNull()
    expect(screen.queryByRole('button', { name: '添加版本' })).toBeNull()
  })

  it('接口失败时报错而不是空态', async () => {
    h.listAdminResources.mockRejectedValue(new Error('boom'))
    renderPage()

    expect(await screen.findByText('请求失败，请稍后重试。')).toBeTruthy()
    expect(screen.queryByText('这个状态下没有资源')).toBeNull()
  })
})
