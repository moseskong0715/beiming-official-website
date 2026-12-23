// @vitest-environment node
/**
 * 通知差集与队列的判据（2026-12-06）。
 *
 * 这里测的是「什么该弹、什么不该弹」，不是渲染：
 * 差集错了会让刷新页反复弹同一条，队列上限错了会让屏幕被通知铺满。
 */

import { beforeEach, describe, expect, it } from 'vitest'
import { MAX_NOTICES, useNotifyStore } from './notifyStore'
import { SEEN_LIMIT, mergeSeen, noticeFrom, noticeKindOf, pickNew } from './notifDiff'
import type { NotificationSummary } from '../types/domain'

function note(id: string, patch: Partial<NotificationSummary> = {}): NotificationSummary {
  return {
    notificationId: id,
    title: `通知 ${id}`,
    read: false,
    archived: false,
    createdAt: '2026-12-06T00:00:00Z',
    ...patch,
  }
}

describe('notifDiff 差集', () => {
  it('只放行本地没见过的，见过的和空 id 都滤掉', () => {
    const items = [note('a'), note('b'), note(''), note('a')]
    expect(pickNew(items, ['a']).map((item) => item.notificationId)).toEqual(['b'])
  })

  it('合并时去重、保留历史、只留最近 SEEN_LIMIT 条', () => {
    const prev = Array.from({ length: 10 }, (_, i) => `old-${i}`)
    const merged = mergeSeen(prev, [note('old-0'), note('new-1'), note('new-2')])
    expect(merged.slice(-2)).toEqual(['new-1', 'new-2'])
    // old-0 重复出现不该被再插一次
    expect(merged.filter((id) => id === 'old-0')).toHaveLength(1)

    // 超上限时从最旧的一端裁，最新的一定留得住
    const full = Array.from({ length: SEEN_LIMIT }, (_, i) => `keep-${i}`)
    const capped = mergeSeen(full, [note('newest')])
    expect(capped.length).toBe(SEEN_LIMIT)
    expect(capped[capped.length - 1]).toBe('newest')
    expect(capped).not.toContain('keep-0')
  })

  it('按 type 分三种颜色，未知类型落到「结果」', () => {
    expect(noticeKindOf(note('x', { type: 'AUDIT' }))).toBe('todo')
    expect(noticeKindOf(note('x', { type: 'OPS' }))).toBe('todo')
    expect(noticeKindOf(note('x', { type: 'ACTIVITY' }))).toBe('remind')
    expect(noticeKindOf(note('x', { type: 'EXAM' }))).toBe('result')
    expect(noticeKindOf(note('x'))).toBe('result')
  })

  it('actionUrl 不是站内相对路径就不带跳转，防止点出站或 404', () => {
    expect(noticeFrom(note('x', { actionUrl: '/me/notifications' })).to).toBe('/me/notifications')
    expect(noticeFrom(note('x', { actionUrl: 'https://evil.example.com' })).to).toBeUndefined()
    expect(noticeFrom(note('x')).to).toBeUndefined()
  })
})

describe('notifyStore 队列', () => {
  beforeEach(() => {
    useNotifyStore.getState().reset()
  })

  it('最多叠三条，新的在最上面', () => {
    for (const id of ['a', 'b', 'c', 'd']) {
      useNotifyStore.getState().notice({ key: id, title: id, kind: 'result' })
    }
    const titles = useNotifyStore.getState().notices.map((item) => item.key)
    expect(titles).toEqual(['d', 'c', 'b'])
    expect(titles.length).toBe(MAX_NOTICES)
  })

  it('同 key 重复推送只留一张，且移到最上面', () => {
    useNotifyStore.getState().notice({ key: 'a', title: '旧标题', kind: 'result' })
    useNotifyStore.getState().notice({ key: 'b', title: 'b', kind: 'todo' })
    useNotifyStore.getState().notice({ key: 'a', title: '新标题', kind: 'result' })
    const notices = useNotifyStore.getState().notices
    expect(notices.map((item) => item.key)).toEqual(['a', 'b'])
    expect(notices[0].title).toBe('新标题')
  })

  it('未读数会被夹到合法范围，读完一条不会减成负数', () => {
    useNotifyStore.getState().setUnread(5)
    expect(useNotifyStore.getState().unread).toBe(5)

    useNotifyStore.getState().dropOneUnread()
    expect(useNotifyStore.getState().unread).toBe(4)

    // 服务端给负数或脏值一律当 0，别让徽标显示 -1
    useNotifyStore.getState().setUnread(-3)
    expect(useNotifyStore.getState().unread).toBe(0)
    useNotifyStore.getState().dropOneUnread()
    expect(useNotifyStore.getState().unread).toBe(0)
  })

  it('全部已读时 clearNotices 只收卡，不动右下回执', () => {
    useNotifyStore.getState().notice({ key: 'a', title: 'a', kind: 'result' })
    useNotifyStore.getState().notice({ key: 'b', title: 'b', kind: 'todo' })
    useNotifyStore.getState().toast({ key: 't1', text: '保存成功' })

    useNotifyStore.getState().clearNotices()
    expect(useNotifyStore.getState().notices).toHaveLength(0)
    expect(useNotifyStore.getState().toasts).toHaveLength(1)
  })

  it('右下回执最多留三条，关掉一条别的不受影响', () => {
    useNotifyStore.getState().toast({ key: 't1', text: '一' })
    useNotifyStore.getState().toast({ key: 't2', text: '二' })
    useNotifyStore.getState().toast({ key: 't3', text: '三' })
    useNotifyStore.getState().toast({ key: 't4', text: '四' })
    expect(useNotifyStore.getState().toasts.map((item) => item.key)).toEqual(['t2', 't3', 't4'])

    useNotifyStore.getState().dismissToast('t3')
    expect(useNotifyStore.getState().toasts.map((item) => item.key)).toEqual(['t2', 't4'])
  })
})
