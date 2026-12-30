import { ease, getBeijingSunWindow } from './homeStory'

const phases = ['新月', '蛾眉月', '上弦月', '盈凸月', '满月', '亏凸月', '下弦月', '残月']
const newMoon = Date.UTC(2000, 0, 6, 18, 14)
const lunation = 29.530588853 * 86400000

// Use the two actual endpoints of this Beijing night, even across New Year.
export function orbitProgress(date: Date) {
  const { sunrise, sunset, minute } = getBeijingSunWindow(date)
  const now = minute + (date.getTime() % 60000) / 60000
  let start = sunrise
  let end = sunset
  if (minute < sunrise) {
    start = getBeijingSunWindow(new Date(date.getTime() - 86400000)).sunset - 1440
    end = sunrise
  } else if (minute >= sunset) {
    start = sunset
    end = 1440 + getBeijingSunWindow(new Date(date.getTime() + 86400000)).sunrise
  }
  return ease((now - start) / (end - start))
}

// Mean synodic month, for illustration rather than an astronomical ephemeris.
export function moonPhase(date: Date) {
  const months = (date.getTime() - newMoon) / lunation
  const cycle = months - Math.floor(months)
  const name = phases[Math.round(cycle * 8) % 8]
  const terminator = Math.cos(cycle * Math.PI * 2)
  const side = cycle < 0.5 ? 1 : -1
  // Pixel rows keep the squared-off silhouette of the original moon.
  const rows = Array.from({ length: 16 }, (_, row) => {
    const y = (row - 7.5) / 8
    const edge = Math.round(8 + 8 * Math.sqrt(1 - y * y) * terminator * side)
    return side > 0 ? `M0 ${row}H${edge}v1H0Z` : `M16 ${row}H${edge}v1H16Z`
  })
  return { name, shadow: rows.join('') }
}
