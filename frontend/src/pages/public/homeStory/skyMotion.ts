import { ease } from './homeStory'

export function flightPose(value: number) {
  const cloud = ease((value - 0.015) / 0.24) * (1 - ease((value - 0.69) / 0.3))
  const kun = ease((value - 0.07) / 0.12) * (1 - ease((value - 0.33) / 0.12))
  const peng = ease((value - 0.46) / 0.106) * (1 - ease((value - 0.82) / 0.145))
  const bank = ease((value - 0.24) / 0.21) * (1 - ease((value - 0.46) / 0.29))
  return { kun, peng, cloud, bank }
}

export function fly(layer: HTMLElement, value: number) {
  layer.hidden = value <= 0 || value >= 1
  if (layer.hidden) return
  const { kun, peng, cloud, bank } = flightPose(value)
  const rise = ease(value / 0.47)
  const glide = ease((value - 0.46) / 0.48)
  const depart = ease((value - 0.68) / 0.29)
  const style = layer.style
  style.setProperty('--kun', String(kun))
  style.setProperty('--peng', String(peng))
  style.setProperty('--sky', String(cloud))
  style.setProperty('--bank', String(bank))
  style.setProperty('--sky-offset', `${3 - 6 * value}%`)
  style.setProperty('--bank-offset', `${52 - 86 * bank}%`)
  style.setProperty('--whale', `translate3d(${13 - 16 * rise}vw,${23 - 30 * rise}vh,0) scale(${0.6 + 0.53 * rise})`)
  style.setProperty('--roc', `translate3d(${4 - 13 * glide - 33 * depart}vw,${4 - 12 * glide - 32 * depart}vh,0) scale(${(0.76 + 0.31 * ease((value - 0.45) / 0.2)) * (1 - 0.93 * depart)})`)
}
