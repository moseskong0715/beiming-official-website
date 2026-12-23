// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { navDepthOf, navDirectionOf } from './navDepth'

describe('navDepthOf — 路径折算层级', () => {
  it('列表比详情浅', () => {
    expect(navDepthOf('/announcements')).toBe(1)
    expect(navDepthOf('/announcements/c-1')).toBe(2)
  })

  it('社区三层：板块列表 < 板块内帖子列表 < 帖子详情', () => {
    // 这条是层次表存在的理由：三者段数分别是 1/3/3，
    // 只看斜杠数会把「帖子列表 → 帖子详情」判成平移。
    expect(navDepthOf('/community')).toBe(1)
    expect(navDepthOf('/community/boards/b-1')).toBe(2)
    expect(navDepthOf('/community/posts/p-1')).toBe(3)
  })

  it('后台总览比具体管理页浅', () => {
    expect(navDepthOf('/admin')).toBe(1)
    expect(navDepthOf('/admin/users')).toBe(2)
    expect(navDepthOf('/ops')).toBe(1)
    expect(navDepthOf('/ops/nodes')).toBe(2)
  })

  it('用户中心各页同层，互不推挤', () => {
    expect(navDepthOf('/me/profile')).toBe(navDepthOf('/me/security'))
  })

  it('忽略尾部斜杠', () => {
    expect(navDepthOf('/announcements/')).toBe(1)
  })
})

describe('navDirectionOf — 转场方向', () => {
  it('列表进详情 = 往下一层', () => {
    expect(navDirectionOf('/announcements', '/announcements/c-1')).toBe('deeper')
    expect(navDirectionOf('/community/boards/b-1', '/community/posts/p-1')).toBe('deeper')
    expect(navDirectionOf('/community', '/community/boards/b-1')).toBe('deeper')
  })

  it('详情退回列表 = 退上一层', () => {
    expect(navDirectionOf('/announcements/c-1', '/announcements')).toBe('shallower')
    expect(navDirectionOf('/community/posts/p-1', '/community/boards/b-1')).toBe('shallower')
  })

  it('同级并列跳转 = 平移，不给纵深暗示', () => {
    expect(navDirectionOf('/announcements', '/guides')).toBe('lateral')
    expect(navDirectionOf('/status', '/members')).toBe('lateral')
    expect(navDirectionOf('/me/profile', '/me/security')).toBe('lateral')
  })

  it('同深度但跨分区仍算平移 —— 公告和指南是并列关系，没有前后顺序', () => {
    expect(navDirectionOf('/announcements/c-1', '/guides/g-1')).toBe('lateral')
  })
})
