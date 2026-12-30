import { ease, frame, mask } from './homeStory'
import { fly } from './skyMotion'

export function paint(stage: HTMLElement, night: boolean, reduced: boolean, position: number) {
  const { progress, active, chapters, flight } = frame(position, night, reduced)
  if (stage.dataset.active !== String(active)) stage.dataset.active = String(active)
  stage.querySelectorAll<HTMLElement>('section').forEach((panel, index) => {
    const distance = progress - index
    const hidden = reduced ? active !== index : Math.abs(distance) >= 0.999
    if (panel.hidden !== hidden) panel.hidden = hidden
    if (panel.inert !== (active !== index)) panel.inert = active !== index
    if (panel.getAttribute('aria-hidden') !== String(active !== index)) panel.setAttribute('aria-hidden', String(active !== index))
    if (panel.hidden) return
    const into = reduced ? 1 : ease((1 + distance - 0.1) / 0.76)
    const out = reduced ? 0 : ease((distance - 0.12) / 0.39)
    const text = reduced ? 1 : ease((distance + 0.58) / 0.43)
    panel.style.clipPath = index === 5 ? 'none' : mask(index, into)
    if (index === 5) panel.style.opacity = String(reduced ? 1 : ease((flight - 0.38) / 0.21) || Number(distance >= 0))
    panel.style.setProperty('--shift', String(reduced ? 0 : distance))
    panel.style.setProperty('--veil', String(out))
    panel.style.setProperty('--words', String((1 - out) * ease((text - 0.19) / 0.74)))
    panel.style.setProperty('--late', String((1 - out) * ease((text - 0.39) / 0.61)))
    panel.querySelectorAll<HTMLElement>('.bm-title img').forEach((glyph, order) => {
      const ink = reduced ? 1 : ease((distance + 0.63 - order * 0.11) / 0.39)
      glyph.style.opacity = String(ink)
      glyph.style.clipPath = `inset(0 0 ${(1 - ink) * 100}% 0)`
    })
  })
  const flightLayer = stage.querySelector<HTMLElement>('.bm-flight')
  if (flightLayer) fly(flightLayer, flight)
  return { active, chapters, progress }
}
