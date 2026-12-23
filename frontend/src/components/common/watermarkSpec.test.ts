// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { ART, moduleOf, watermarkOf } from './watermarkSpec'

describe('水印规格表', () => {
  it('路径按模块分区：后台/运维优先，其次社区、状态、账号，其余归公开', () => {
    expect(moduleOf('/admin')).toBe('admin')
    expect(moduleOf('/admin/users')).toBe('admin')
    expect(moduleOf('/ops/nodes')).toBe('ops')
    expect(moduleOf('/community/posts/123')).toBe('community')
    expect(moduleOf('/status')).toBe('status')
    expect(moduleOf('/me/exams')).toBe('account')
    expect(moduleOf('/exam')).toBe('account')
    expect(moduleOf('/announcements')).toBe('public')
    expect(moduleOf('/')).toBe('public')
  })

  it('同模块的页面拿到不同图案（公告与指南不能是同一张脸）', () => {
    const ann = watermarkOf('/announcements')
    const guide = watermarkOf('/guides')
    expect(ann.module).toBe('public')
    expect(guide.module).toBe('public')
    expect(ann.art).not.toBe(guide.art)
  })

  it('不同模块用不同图案家族', () => {
    expect(watermarkOf('/announcements').art).toBe('SCROLL')
    expect(watermarkOf('/status').art).toBe('SIGNAL')
    expect(watermarkOf('/community').art).toBe('CHAT')
    expect(watermarkOf('/exam').art).toBe('SEAL')
    expect(watermarkOf('/admin').art).toBe('COMPASS')
  })

  // 2026-12-10：鲲鹏改成「时不时跃出边框」的专属彩蛋，不再当任何页面的背景图案。
  // 背景主图再摆同一头鲸，一眼就看得出重了 —— 这条断言守着别再放回去。
  it('KUN 不进任何背景图案家族（它是跃出彩蛋专属）', () => {
    const paths = ['/', '/announcements', '/guides', '/status', '/community',
      '/community/polls', '/exam', '/admin', '/ops', '/me/profile', '/zzz']
    for (const path of paths) {
      expect(watermarkOf(path).art).not.toBe('KUN')
    }
  })

  it('同一路径反复算结果稳定，且未登记的页面也有确定的规格', () => {
    expect(watermarkOf('/guides')).toEqual(watermarkOf('/guides'))
    const unknown = watermarkOf('/some/brand-new-page')
    expect(unknown.module).toBe('public')
    expect(ART[unknown.art]).toBeTruthy()
    expect(unknown.size).toBeGreaterThan(0)
  })

  it('主图都内缩，不会被视口边缘切掉（位置里不允许负值）', () => {
    const paths = ['/', '/announcements', '/guides', '/status', '/community', '/exam', '/admin', '/ops', '/me/profile', '/zzz']
    for (const path of paths) {
      expect(watermarkOf(path).pos).not.toMatch(/-\d/)
    }
  })
})
