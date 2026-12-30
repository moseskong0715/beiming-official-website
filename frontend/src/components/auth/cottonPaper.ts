/**
 * 1 号「本白棉宣」纸材工具（花蝉 2026-12-27 01:28 定稿「选1吧」）。
 *
 * 纯函数、确定性随机种子：同参数输出完全一致，不随 React 重渲染闪动。
 * 视觉基准 = 线上真页注入材质图 .local-docs/ui-ink-rebuild/real-bg-m1.png。
 */

export interface CottonFiber {
  d: string
  color: string
  opacity: string
  strokeWidth: string
}

/** 确定性线性同余随机（Park-Miller，与概念小样同算法） */
function createRng(seed: number): () => number {
  let s = Math.floor(seed) % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

/**
 * 平滑自然棉宣纸边：角部包络衰减（不鼓尖角、不翘边），多频非周期微波起伏，
 * Catmull-Rom 转三次贝塞尔闭合曲线。
 * @param w 卡片宽 px
 * @param h 卡片高 px
 * @param amp 振幅档位（主纸 2.8，衬纸略小）
 * @param seed 固定随机种子
 * @param freqBase 主频
 */
export function organicPaperPath(w: number, h: number, amp = 2.8, seed = 202612, freqBase = 2.6): string {
  const width = Math.max(16, w)
  const height = Math.max(16, h)
  const rnd = createRng(seed)
  const ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28, rnd() * 6.28]
  const f1 = freqBase || 2.6
  const f2 = 6.5 + rnd() * 3.0
  const f3 = 15 + rnd() * 6
  const inset = 3.5
  const N = 40
  const pts: Array<[number, number]> = []

  const wave = (t: number, p: number) =>
    Math.sin(t * Math.PI * 2 * f1 + p) * 0.58 +
    Math.sin(t * Math.PI * 2 * f2 + p * 1.7) * 0.28 +
    Math.sin(t * Math.PI * 2 * f3 + p * 0.6) * 0.14
  const env = (t: number) => 0.35 + 0.65 * Math.sin(Math.PI * t)

  // 上（左→右）
  for (let i = 0; i < N; i += 1) {
    const t = i / N
    pts.push([10 + t * (width - 20), inset - (inset * 0.5 + wave(t, ph[0]!) * amp * env(t))])
  }
  // 右（上→下）
  for (let i = 0; i < N; i += 1) {
    const t = i / N
    pts.push([width - inset + (inset * 0.5 + wave(t, ph[1]!) * amp * env(t)), 10 + t * (height - 20)])
  }
  // 下（右→左）
  for (let i = 0; i < N; i += 1) {
    const t = i / N
    pts.push([width - 10 - t * (width - 20), height - inset + (inset * 0.5 + wave(t, ph[2]!) * amp * env(t))])
  }
  // 左（下→上）
  for (let i = 0; i < N; i += 1) {
    const t = i / N
    pts.push([inset - (inset * 0.5 + wave(t, ph[3]!) * amp * env(t)), height - 10 - t * (height - 20)])
  }

  const n = pts.length
  const p0of = (i: number): [number, number] => pts[((i - 1) % n + n) % n]!
  let d = `M${pts[0]![0].toFixed(2)},${pts[0]![1].toFixed(2)} `
  for (let i = 0; i < n; i += 1) {
    const p0 = p0of(i)
    const p1 = pts[i]!
    const p2 = pts[(i + 1) % n]!
    const p3 = pts[(i + 2) % n]!
    const c1x = p1[0] + (p2[0] - p0[0]) / 6
    const c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6
    const c2y = p2[1] - (p3[1] - p1[1]) / 6
    d += `C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)} `
  }
  return `${d}Z`
}

/**
 * 1 号本白棉宣短绒纤维：170 根 8~23px 微弯浅弧线（#DEDED9 灰绒 + #FFFFFF 白绒）。
 * 只铺纸面不遮字（外层 SVG pointer-events:none，且 z-index 低于 .bm-face）。
 */
export function createCottonFibers(count = 170, seed = 31): CottonFiber[] {
  const rnd = createRng(seed)
  const out: CottonFiber[] = []
  // 在固定参考盒（440×680）里均匀散布，用 viewBox preserveAspectRatio 自适应伸缩
  const bw = 440
  const bh = 680
  for (let k = 0; k < count; k += 1) {
    const x = rnd() * bw
    const y = rnd() * bh
    const len = 8 + rnd() * 15
    const ang = rnd() * 6.28
    const bend = (rnd() - 0.5) * 5
    const x2 = x + Math.cos(ang) * len
    const y2 = y + Math.sin(ang) * len
    const cx = (x + x2) / 2 - Math.sin(ang) * bend
    const cy = (y + y2) / 2 + Math.cos(ang) * bend
    const light = k % 2 === 1
    out.push({
      d: `M${x.toFixed(1)},${y.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`,
      color: light ? '#FFFFFF' : '#DEDED9',
      opacity: light ? (0.6 + rnd() * 0.25).toFixed(2) : (0.45 + rnd() * 0.2).toFixed(2),
      strokeWidth: '0.85',
    })
  }
  return out
}

/** 预生成常量：全应用复用同一份纤维数组，避免每次 render 重算 */
export const COTTON_FIBERS: readonly CottonFiber[] = createCottonFibers(170, 31)
