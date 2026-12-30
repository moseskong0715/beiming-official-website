import { describe, it, expect } from 'vitest'
import { organicPaperPath, createCottonFibers, COTTON_FIBERS } from './cottonPaper'

describe('cottonPaper 本白棉宣材质算法', () => {
  it('有机纸边为确定性闭合三次贝塞尔路径，不含尖角折线 L', () => {
    const a = organicPaperPath(420, 566, 2.8, 202612, 2.6)
    const b = organicPaperPath(420, 566, 2.8, 202612, 2.6)
    expect(a).toBe(b)
    expect(a.startsWith('M')).toBe(true)
    expect(a.trim().endsWith('Z')).toBe(true)
    expect(a).not.toContain('L')
    // 主边四个方向各 40 段贝塞尔 + 闭合回起点 = 161 个指令段（含 M）
    const segs = a.match(/[MC]/g) ?? []
    expect(segs).toHaveLength(161)
  })

  it('不同种子或尺寸输出不同路径，且内缩量控制在合理范围（无暴突尖角）', () => {
    const p1 = organicPaperPath(420, 566, 2.8, 101, 2.6)
    const p2 = organicPaperPath(420, 566, 2.8, 102, 2.6)
    expect(p1).not.toBe(p2)
    // 抽出的全部坐标都在 [-8, width+8] / [-8, height+8] 内，不会被 clip 切出硬直长边
    const nums = p1.match(/-?\d+\.?\d*/g)!.map(Number)
    const xs = nums.filter((_, i) => i % 2 === 0)
    const ys = nums.filter((_, i) => i % 2 === 1)
    expect(Math.min(...xs)).toBeGreaterThan(-8)
    expect(Math.max(...xs)).toBeLessThan(428)
    expect(Math.min(...ys)).toBeGreaterThan(-8)
    expect(Math.max(...ys)).toBeLessThan(574)
  })

  it('短绒纤维为 170 根 8~23px 微弯弧线，只用棉宣灰白两色、无泛黄成分', () => {
    expect(COTTON_FIBERS).toHaveLength(170)
    expect(createCottonFibers(170, 31)).toEqual(COTTON_FIBERS)
    for (const f of COTTON_FIBERS) {
      expect(f.color === '#DEDED9' || f.color === '#FFFFFF').toBe(true)
      expect(f.d.startsWith('M')).toBe(true)
      expect(f.d).toContain('Q')
      const nums = f.d.match(/-?\d+\.?\d*/g)!.map(Number)
      const len = Math.hypot(nums[4]! - nums[0]!, nums[5]! - nums[1]!)
      expect(len).toBeGreaterThanOrEqual(7.5)
      expect(len).toBeLessThanOrEqual(23.5)
    }
  })
})
