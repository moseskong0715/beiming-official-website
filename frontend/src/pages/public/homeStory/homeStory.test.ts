import { describe, it, expect, vi } from 'vitest'
import { frame, getBeijingSunWindow, keepNight, STEP } from './homeStory'
import { moonPhase, orbitProgress } from './sky'
import { flightPose } from './skyMotion'
import { bindPageTurn } from './pageTurn'
import { paint } from './storyMotion'

describe('绘卷时辰与转场', () => {
  it('日出起步，白昼中点到顶，日落交给月亮；两端比中段慢', () => {
    for (const day of ['2026-06-21', '2026-12-21']) {
      const start = Date.parse(`${day}T00:00:00+08:00`)
      const { sunrise, sunset } = getBeijingSunWindow(new Date(start))
      const at = (fraction: number) => orbitProgress(new Date(start + (sunrise + fraction * (sunset - sunrise)) * 60000))
      expect(at(0)).toBe(0)
      expect(at(.5)).toBeCloseTo(.5)
      expect(at(.25)).toBeGreaterThan(0)
      expect(at(.25)).toBeLessThan(.25)
      expect(at(.75)).toBeCloseTo(1 - at(.25))
      expect(at(.99999)).toBeCloseTo(1)
      expect(at(1)).toBe(0)
    }
  })

  it('夜弧跨年不断，沿前一天日落至次日日出推进，保留秒级进度', () => {
    const midnight = Date.parse('2027-01-01T00:00:00+08:00')
    const dusk = getBeijingSunWindow(new Date(midnight - 1)).sunset - 1440
    const dawn = getBeijingSunWindow(new Date(midnight)).sunrise
    const at = (ms: number) => orbitProgress(new Date(midnight + ms))
    expect(at(dusk * 60000)).toBe(0)
    expect(at((dusk + dawn) * 30000)).toBeCloseTo(.5, 7)
    expect(at(-1000)).toBeLessThan(at(0))
    expect(at(0)).toBeLessThan(at(1000))
    expect(at(-1000)).toBeCloseTo(at(1000), 3)
    expect(at(dawn * 60000 - 1)).toBeCloseTo(1)
    expect(at(dawn * 60000)).toBe(0)
  })

  it('触摸滚动停下后对齐最近幕，不停在遮罩中间', () => {
    const track = document.createElement('div')
    const stage = track.appendChild(document.createElement('div'))
    Object.defineProperty(stage, 'clientHeight', { value: 500 })
    let offset = 360
    vi.spyOn(track, 'getBoundingClientRect').mockImplementation(() => ({ top: -offset } as DOMRect))
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(560)
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    vi.useFakeTimers()
    const dispose = bindPageTurn(stage, 3, true)
    try {
      window.dispatchEvent(new Event('touchstart'))
      window.dispatchEvent(new Event('touchmove'))
      offset = 560
      window.dispatchEvent(new Event('scroll'))
      window.dispatchEvent(new Event('touchend'))
      vi.advanceTimersByTime(300)
      expect(scroll).toHaveBeenCalledWith({ top: 2 * 500 * STEP, behavior: 'instant' })
    } finally { dispose(); vi.useRealTimers(); vi.restoreAllMocks() }
  })
  it('纯触摸点击回到石桥后不对齐旧手势的起始幕', () => {
    const track = document.createElement('div')
    const stage = track.appendChild(document.createElement('div'))
    Object.defineProperty(stage, 'clientHeight', { value: 500 })
    let offset = 3 * 500 * STEP
    vi.spyOn(track, 'getBoundingClientRect').mockImplementation(() => ({ top: -offset } as DOMRect))
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(0)
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation((x?: number | ScrollToOptions, y?: number) => {
      offset = (typeof x === 'number' ? y : x?.top) ?? offset
    })
    vi.useFakeTimers()
    const dispose = bindPageTurn(stage, 5, true)
    try {
      window.dispatchEvent(new Event('touchstart'))
      window.dispatchEvent(new Event('touchend'))
      offset = 0 // 回到石桥按钮的正常导航
      window.dispatchEvent(new Event('scroll'))
      vi.advanceTimersByTime(300)
      expect(scroll).not.toHaveBeenCalled()
      expect(offset).toBe(0)
    } finally { dispose(); vi.useRealTimers(); vi.restoreAllMocks() }
  })
  it('可滚动 bm-copy 保留原生滚轮，无溢出的正文仍触发绘卷翻页', () => {
    const track = document.createElement('div')
    const stage = track.appendChild(document.createElement('div'))
    const copy = document.createElement('div')
    copy.className = 'bm-copy'
    stage.append(copy)
    Object.defineProperty(copy, 'scrollHeight', { value: 300 })
    Object.defineProperty(copy, 'clientHeight', { value: 100 })
    const stillCopy = document.createElement('div')
    stillCopy.className = 'bm-copy'
    stage.append(stillCopy)
    Object.defineProperty(stillCopy, 'scrollHeight', { value: 100 })
    Object.defineProperty(stillCopy, 'clientHeight', { value: 100 })
    Object.defineProperty(stage, 'clientHeight', { value: 500 })
    document.body.append(track)
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue({ top: 0 } as DOMRect)
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(0)
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const dispose = bindPageTurn(stage, 3, true)
    try {
      const native = new WheelEvent('wheel', { deltaY: 90, bubbles: true, cancelable: true })
      copy.dispatchEvent(native)
      expect(native.defaultPrevented).toBe(false)
      const page = new WheelEvent('wheel', { deltaY: 90, bubbles: true, cancelable: true })
      stillCopy.dispatchEvent(page)
      expect(page.defaultPrevented).toBe(true)
      expect(scroll).toHaveBeenCalledWith({ top: 500 * STEP, behavior: 'instant' })
    } finally { dispose(); track.remove(); vi.restoreAllMocks() }
  })
  it('按北京时间收放，日出不截断归舟', () => {
    expect(getBeijingSunWindow(new Date('2026-06-01T04:00Z')).dark).toBe(false)
    expect(getBeijingSunWindow(new Date('2026-06-01T16:00Z')).dark).toBe(true)
    expect(keepNight(true, false, 4)).toBe(true)
    expect(keepNight(true, false, 3)).toBe(false)
    expect(frame(2, true, false).chapters).toBe(4)
    expect(frame(3, true, false).chapters).toBe(6)
    expect(frame(4.5, true, true).flight).toBe(0)
    expect(flightPose(.26).kun).toBe(1)
    expect(flightPose(.65).peng).toBe(1)
  })
  it('同一朔望月依次新月、上弦、满月、下弦，跨基准日前也归一', () => {
    const start = Date.parse('2000-01-06T18:14Z')
    expect([0, 7, 15, 22, -7].map(days => moonPhase(new Date(start + days * 86400000)).name)).toEqual(['新月', '上弦月', '满月', '下弦月', '下弦月'])
  })
  it('从第二幕前进和回卷使用轨道原点，弹层、侧栏滚动不翻页，卸载后不响应', () => {
    const track = document.createElement('div')
    const stage = track.appendChild(document.createElement('div'))
    const unit = 500 * STEP
    Object.defineProperty(stage, 'clientHeight', { value: 500 })
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue({ top: -unit } as DOMRect)
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(unit)
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
    const dispose = bindPageTurn(stage, 3, true)
    const key = (key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }))
    try {
      key('ArrowRight')
      expect(scroll).toHaveBeenLastCalledWith({ top: 2 * unit, behavior: 'instant' })
      key('Home')
      expect(scroll).toHaveBeenLastCalledWith({ top: 0, behavior: 'instant' })
      const side = document.body.appendChild(document.createElement('div'))
      side.className = 'bm-drop'
      side.dispatchEvent(new WheelEvent('wheel', { deltaY: 90, bubbles: true, cancelable: true }))
      side.remove()
      dispose()
      key('End')
      expect(scroll).toHaveBeenCalledTimes(2)
    } finally { dispose(); vi.restoreAllMocks() }
  })
  it('正反拖动均只激活当前幕，减效还原题字', () => {
    const stage = document.createElement('div')
    stage.innerHTML = '<section><h2 class="bm-title"><img></h2></section>'.repeat(6) + '<div class="bm-flight"></div>'
    for (const at of [0, 1, 2, 3, 4, 5, 3, 0]) {
      paint(stage, true, false, at)
      expect(stage.querySelectorAll('section:not([hidden])')).toHaveLength(1)
      expect(stage.children[at].getAttribute('aria-hidden')).toBe('false')
    }
    paint(stage, true, false, 4.3)
    expect(stage.lastElementChild).not.toHaveAttribute('hidden')
    paint(stage, true, true, 4.6)
    expect(stage.lastElementChild).toHaveAttribute('hidden')
    expect(stage.children[5].querySelector('img')?.style.opacity).toBe('1')
  })
})
