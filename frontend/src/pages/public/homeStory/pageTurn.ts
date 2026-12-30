import { ease, STEP } from './homeStory'

export function bindPageTurn(stage: HTMLElement, last: number, reduced: boolean) {
  const track = stage.parentElement!
  let raf = 0
  let previous = -Infinity
  let pending = 0
  let latched = false
  let touchStart: number | undefined
  let touchMoved = false
  let touchScrolled = false
  let released = false
  let settleTimer: number | undefined
  function stop() {
    window.clearTimeout(settleTimer)
    touchStart = undefined
    touchMoved = false
    touchScrolled = false
    released = false
    cancelAnimationFrame(raf)
    raf = 0
    pending = 0
    latched = false
    previous = -Infinity
  }
  function animate(from: number, to: number, duration: number) {
    const start = performance.now()
    const tick = (now: number) => {
      const progress = (now - start) / duration
      window.scrollTo({ top: from + (to - from) * ease(progress), behavior: 'instant' })
      raf = progress < 1 ? requestAnimationFrame(tick) : 0
    }
    if (reduced) window.scrollTo({ top: to, behavior: 'instant' })
    else raf = requestAnimationFrame(tick)
  }
  function blocked(event: KeyboardEvent | WheelEvent) {
    return event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
      document.querySelector('dialog[open],[aria-modal="true"]') ||
      (event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable],[data-native-scroll],.bm-drop,.bm-nav'))
  }
  function key(event: KeyboardEvent) {
    if (blocked(event)) return
    const unit = stage.clientHeight * STEP
    const offset = -track.getBoundingClientRect().top
    if (!unit || offset < -1 || offset > last * unit + 1) return
    const current = Math.round(offset / unit)
    const keys: Record<string, number> = {
      Home: 0, End: last, ArrowLeft: current - 1, ArrowUp: current - 1, PageUp: current - 1,
      ArrowRight: current + 1, ArrowDown: current + 1, PageDown: current + 1,
    }
    if (!Object.hasOwn(keys, event.key)) return
    event.preventDefault()
    if (event.repeat) return
    stop()
    const target = Math.max(0, Math.min(last, keys[event.key]))
    animate(scrollY, scrollY - offset + unit * target, Math.max(current, target) === 5 ? 1520 : 760)
  }
  // Leave native inertia alone. Only align after the last touch scroll event.
  function touch(event: TouchEvent) {
    stop()
    if (document.querySelector('dialog[open],[aria-modal="true"]') ||
        (event.target instanceof Element && event.target.closest('.bm-drop,.bm-nav,[data-native-scroll]'))) return
    touchStart = -track.getBoundingClientRect().top
  }
  function move() {
    if (touchStart === undefined) return
    touchMoved = true
    if (Math.abs(-track.getBoundingClientRect().top - touchStart) > 1) touchScrolled = true
  }
  function settle() {
    if (touchStart !== undefined && touchMoved && Math.abs(-track.getBoundingClientRect().top - touchStart) > 1) touchScrolled = true
    if (!released || !touchMoved || !touchScrolled || touchStart === undefined) return
    window.clearTimeout(settleTimer)
    settleTimer = window.setTimeout(() => {
      const unit = stage.clientHeight * STEP
      const offset = -track.getBoundingClientRect().top
      if (!unit || touchStart === undefined) return
      const delta = offset - touchStart
      const page = Math.round(touchStart / unit)
      const desired = Math.abs(delta) > unit * 0.14 ? page + Math.sign(delta) : page
      const target = Math.max(0, Math.min(last, desired))
      stop()
      if (Math.abs(offset - target * unit) > 1) {
        animate(scrollY, scrollY - offset + target * unit, target === 5 ? 820 : 380)
      }
    }, 140)
  }
  function release() { if (!touchMoved) { stop(); return }; released = true; settle() }
  function wheel(event: WheelEvent) {
    if (blocked(event) || !event.cancelable || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
    const copy = event.target instanceof Element ? event.target.closest<HTMLElement>('.bm-copy') : null
    if (copy && copy.scrollHeight > copy.clientHeight) return
    const unit = stage.clientHeight * STEP
    if (!unit) return
    const offset = -track.getBoundingClientRect().top
    if (offset < -1 || offset > last * unit + 1) return
    const now = performance.now()
    const direction = Math.sign(event.deltaY)
    if (now - previous > 155) { pending = 0; latched = false }
    previous = now
    if (raf || latched) { event.preventDefault(); latched = true; return }
    if ((direction < 0 && offset <= 1) || (direction > 0 && offset >= last * unit - 1)) return
    event.preventDefault()
    if (pending * direction < 0) pending = 0
    pending += event.deltaY * (event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? unit : 1)
    if (Math.abs(pending) < 22) return
    latched = true
    pending = 0
    const page = offset / unit
    const target = direction > 0 ? Math.floor(page + 0.002) + 1 : Math.ceil(page - 0.002) - 1
    const destination = Math.min(last, Math.max(0, target))
    const long = last === 5 && (destination === 5 || page > 4.01)
    animate(scrollY, scrollY - offset + unit * destination, long ? 1520 : 760)
  }
  window.addEventListener('touchstart', touch, { passive: true })
  window.addEventListener('touchmove', move, { passive: true })
  window.addEventListener('touchend', release, { passive: true })
  window.addEventListener('touchcancel', stop)
  window.addEventListener('scroll', settle, { passive: true })
  window.addEventListener('wheel', wheel, { passive: false, capture: true })
  window.addEventListener('pointerdown', stop, true)
  window.addEventListener('keydown', key)
  window.addEventListener('resize', stop)
  return () => {
    stop()
    window.removeEventListener('touchstart', touch)
    window.removeEventListener('touchmove', move)
    window.removeEventListener('touchend', release)
    window.removeEventListener('touchcancel', stop)
    window.removeEventListener('scroll', settle)
    window.removeEventListener('wheel', wheel, true)
    window.removeEventListener('pointerdown', stop, true)
    window.removeEventListener('keydown', key)
    window.removeEventListener('resize', stop)
  }
}
