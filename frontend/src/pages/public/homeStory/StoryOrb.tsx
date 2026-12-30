import { useEffect, useLayoutEffect, useRef } from 'react'
import type { moonPhase } from './sky'

interface OrbProps {
  night: boolean
  image: string
  phase: ReturnType<typeof moonPhase>
  weather: string
  progress: number
  reduced: boolean
  onSwitch: () => void
  onOpen: () => void
}

export function StoryOrb({ night, image, phase, weather, progress, reduced, onSwitch, onOpen }: OrbProps) {
  const orb = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    const node = orb.current!
    const previous = node.style.getPropertyValue('--bm-orbit')
    node.style.setProperty('--bm-orbit', String(progress))
    // Interpolate clock ticks only. Never sweep backwards at sunset or on wake.
    if (!previous || reduced || !node.animate || Math.abs(Number(previous) - progress) > .002) return
    const drift = node.animate([{ '--bm-orbit': previous }, { '--bm-orbit': String(progress) }], 5000)
    return () => drift.cancel()
  }, [progress, reduced])

  useLayoutEffect(() => {
    if (reduced || !orb.current?.animate) return
    const rise = orb.current.animate([
      { '--bm-lift': '1', opacity: 0 }, { '--bm-lift': '0', opacity: 1 },
    ], { duration: 1350, easing: 'cubic-bezier(.32,0,.16,1)' })
    return () => rise.cancel()
  }, [night, reduced])
  const timer = useRef<number | undefined>(undefined)
  const start = useRef({ x: 0, y: 0 })
  const suppress = useRef(false)
  function clear() {
    window.clearTimeout(timer.current)
    timer.current = undefined
  }
  function cancel() {
    clear()
    suppress.current = true
  }
  useEffect(() => clear, [])
  const label = `${night ? phase.name : weather}，轻点打开手记，长按切换${night ? '日景' : '夜景'}`
  return (
    <button ref={orb} className="bm-orb" aria-label={label} title={label} aria-haspopup="dialog"
      onContextMenu={event => event.preventDefault()}
      onPointerDown={event => {
        if (event.button > 0 || event.isPrimary === false) return
        clear()
        suppress.current = false
        start.current = { x: event.clientX, y: event.clientY }
        timer.current = window.setTimeout(() => { cancel(); onSwitch() }, 580)
      }}
      onPointerMove={event => {
        if (timer.current !== undefined && Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y) > 10) cancel()
      }}
      onPointerLeave={() => { if (timer.current !== undefined) cancel() }}
      onPointerUp={clear} onPointerCancel={cancel} onBlur={cancel}
      onKeyDown={() => { suppress.current = false }}
      onClick={() => {
        clear()
        if (!suppress.current) onOpen()
        suppress.current = false
      }}>
      <img alt="" src={image} draggable={false} />
      {night ? <svg viewBox="0 0 16 16" aria-hidden="true" shapeRendering="crispEdges" style={{ maskImage: `url("${image}")` }}><path d={phase.shadow} /></svg>
        : weather !== '晴天' && <span className="bm-cloud" aria-hidden="true" />}
    </button>
  )
}
