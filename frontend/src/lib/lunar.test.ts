// @vitest-environment node
/**
 * 农历/节气/节日文本 —— 日历格子右上角那行小字。
 *
 * 钉住两件事：节气与节日真的能算出来（别退回裸公历），
 * 以及优先级（法定节假日 > 清明冬至 > 普通节气 > 农历节日 > 公历节日 > 农历日）。
 */
import { describe, expect, it } from 'vitest'
import { lunarDayText, lunarOf, mainLunarText } from './lunar'

describe('农历工具', () => {
  it('农历日按中文读法给出', () => {
    expect(lunarOf('2026-12-12').dayText).toBe('初四')
  })

  it('初一给月份名，其余只给日', () => {
    const first = lunarOf('2026-12-09') // 冬月初一
    expect(first.monthText).toBe('冬月')
    expect(lunarOf('2026-12-12').monthText).toBe('')
  })

  it('节气只在当天返回', () => {
    expect(lunarOf('2026-12-22').jieQi).toBe('冬至')
    expect(lunarOf('2026-12-21').jieQi).toBe('')
    expect(lunarOf('2026-12-07').jieQi).toBe('大雪')
  })

  it('公历节日能取到', () => {
    expect(lunarOf('2026-12-25').solarFestival).toBe('圣诞节')
  })

  it('主标签优先级：清明冬至当节假日，节气次之，节日再次', () => {
    expect(mainLunarText('2026-12-22')).toEqual({ text: '冬至', kind: 'holiday' })
    expect(mainLunarText('2026-12-07')).toEqual({ text: '大雪', kind: 'jieqi' })
    expect(mainLunarText('2026-12-25')).toEqual({ text: '圣诞节', kind: 'festival' })
    expect(mainLunarText('2026-01-01')).toEqual({ text: '元旦', kind: 'holiday' })
  })

  it('什么节日都没有的那天退回农历日', () => {
    const plain = mainLunarText('2026-12-12')
    expect(plain.kind).toBe('day')
    expect(plain.text).toBe('初四')
  })

  it('节日顶掉农历时，第二行还能拿到农历日', () => {
    expect(mainLunarText('2026-12-22').kind).toBe('holiday')
    expect(lunarDayText('2026-12-22')).toBe('十四')
  })
})
