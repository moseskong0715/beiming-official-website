import { ROUTES as R } from '../../../constants/routes'

export const chapters = [
  { key: 'A', title: '北冥', place: '一格成桥', text: '山水之间，自有江湖', links: [['查看服务器状态', R.SERVER_STATUS], ['新手入门', R.GUIDES]] },
  { key: 'B', title: '初来', place: '雪巷拾级', text: '循着灯火进巷。\n选好原版群组服或整合包，跟着指南出发。', links: [['新手指南', R.GUIDES], ['资源下载', R.RESOURCES]] },
  { key: 'C', title: '同游', place: '海下有鲲', text: '港口的灯，一盏一盏都是人点的。', links: [['认识成员', R.MEMBERS], ['走进社区', R.BOARDS]] },
  { key: 'D', title: '共建', place: '匠人舆图', text: '一人筑屋，百人成城。\n沿着矿轨，为你的第一块方石找个落脚处。', links: [['世界地图', R.MAP], ['活动日程', R.CALENDAR]] },
  { key: 'E', title: '叩关', place: '山门初开', text: '白日走到尽头的路，入夜又开了一扇门。', links: [['近期活动', R.ACTIVITIES], ['公告', R.ANNOUNCEMENTS]] },
  { key: 'F', title: '归舟', place: '灯下归舟', text: '桥上少的那一格，\n等你明天来补。', links: [['回到石桥', '#status'], ['走进社区', R.BOARDS]] },
] as const

export const getStoryScenes = (night: boolean) => chapters.slice(0, night ? 6 : 4)
export const STEP = 1.16
export const clamp = (value: number) => Math.max(0, Math.min(1, value))
export function ease(value: number) { const t = clamp(value); return t * t * (3 - 2 * t) }

export function getBeijingSunWindow(date: Date) {
  const local = new Date(date.getTime() + 8 * 3600000)
  const year = local.getUTCFullYear()
  const first = Date.UTC(year, 0, 1)
  const offset = Date.UTC(year, local.getUTCMonth(), local.getUTCDate()) - first
  const g = 2 * Math.PI * offset / (Date.UTC(year + 1, 0, 1) - first)
  const { sin, cos } = Math
  const rad = Math.PI / 180
  const lat = 39.9042 * rad
  const eq = 229.18 * (0.000075 + 0.001868 * cos(g) - 0.032077 * sin(g) - 0.014615 * cos(2 * g) - 0.040849 * sin(2 * g))
  const dec = 0.006918 - 0.399912 * cos(g) + 0.070257 * sin(g) - 0.006758 * cos(2 * g) + 0.000907 * sin(2 * g) - 0.002697 * cos(3 * g) + 0.00148 * sin(3 * g)
  const half = 4 * Math.acos((cos(90.833 * rad) - sin(lat) * sin(dec)) / (cos(lat) * cos(dec))) / rad
  const noon = 720 - 4 * 116.4074 - eq + 480
  const sunrise = Math.round(noon - half)
  const sunset = Math.round(noon + half)
  const minute = local.getUTCHours() * 60 + local.getUTCMinutes()
  return { sunrise, sunset, minute, dark: minute < sunrise || minute >= sunset }
}

export const keepNight = (wasNight: boolean, dark: boolean, progress: number) => wasNight && !dark && progress > 3
export function frame(raw: number, night: boolean, reduced: boolean) {
  const progress = Math.max(0, Math.min(night ? 5 : 3, raw))
  const active = Math.round(progress)
  const flight = reduced || progress <= 4 || progress >= 5 ? 0 : clamp((progress - 4.06) / 0.9)
  return { progress, active, chapters: night && progress >= 2.93 ? 6 : 4, flight }
}

export function mask(index: number, value: number) {
  if (value >= 1) return 'none'
  const hidden = (1 - value) * 100
  switch (index) {
    case 1: return `inset(0 ${hidden}% 0 0)`
    case 2: return `circle(${value * 135}vmax at 50% 95%)`
    case 3: {
      const steps = Array.from({ length: 20 }, (_, item) => {
        const height = 100 * (1 - clamp(value * 1.25 - ((item * 7) % 6) / 20))
        return `${5 * item}% ${height}%,${5 * (item + 1)}% ${height}%`
      })
      return `polygon(0 100%,${steps.join(',')},100% 100%)`
    }
    case 4: return `inset(0 ${hidden / 2}% 0 ${hidden / 2}%)`
    default: return 'none'
  }
}
