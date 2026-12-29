import { ease, STEP } from './homeStory'

export function bindPageTurn(stage: HTMLElement, last: number, reduced: boolean) {
  const track = stage.parentElement!
  let raf = 0
  let previous = -Infinity
  let pending = 0
  let latched = false
  function stop() {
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
  function wheel(event: WheelEvent) {
    if (event.defaultPrevented || !event.cancelable || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return
    if (document.querySelector('dialog[open],[aria-modal="true"]') || (event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable],[data-native-scroll]'))) return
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
  window.addEventListener('wheel', wheel, { passive: false, capture: true })
  window.addEventListener('pointerdown', stop, true)
  window.addEventListener('keydown', stop, true)
  window.addEventListener('resize', stop)
  return () => {
    stop()
    window.removeEventListener('wheel', wheel, true)
    window.removeEventListener('pointerdown', stop, true)
    window.removeEventListener('keydown', stop, true)
    window.removeEventListener('resize', stop)
  }
}
