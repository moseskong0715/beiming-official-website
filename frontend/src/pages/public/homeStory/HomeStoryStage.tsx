import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ROUTES } from '../../../constants/routes'
import { useCaptions } from './useCaptions'
import type { HomeStory } from './storyConfig'
import { STEP, getBeijingSunWindow, getStoryScenes, keepNight } from './homeStory'
import { paint } from './storyMotion'
import { bindPageTurn } from './pageTurn'
import { WaterDropSidebar } from '../../../components/layout/WaterDropSidebar'
import type { ServerStatusSummary } from '../../../types/domain'
import { StoryOrb } from './StoryOrb'
import { moonPhase, orbitProgress } from './sky'
import { StoryBook } from './StoryBook'
import './homeStory.css'

const assetFiles = import.meta.glob<string>('../../../img/home-scroll/*', { eager: true, query: '?url', import: 'default' })
const images = Object.fromEntries(Object.entries(assetFiles).map(([path, url]) => [path.split('/').pop()?.split('.')[0], url]))

const imagesByScene = { A: ['A0', 'A1', 'Ad', 'An'], B: ['B0', 'B1', 'Bd', 'Bn'], C: ['C0', 'C1', 'Cd', 'Cn'], D: ['D0', 'D1', 'Dd', 'Dn'], E: ['E0', 'E1', 'En', 'En'], F: ['F0', 'F1', 'Fn', 'Fn'] } as const
interface StageProps {
  story: HomeStory | null
  server: ServerStatusSummary | null
  address?: string
  copied: boolean
  onCopyAddress: () => void
}

function statusLine(server: ServerStatusSummary | null) {
  if (!server) return '暂无数据'
  if (!server.online && !server.statusKnown) return server.degradeReasons?.includes('NO_REACHABLE_TARGET')
    ? '无法确认状态 · 探测未连通' : '实时状态待采集'
  return server.online ? `${server.playerCount} / ${server.maxPlayers} 人在线${server.version ? ` · ${server.version}` : ''}` : '当前离线'
}

export function HomeStoryStage({ story, server, address, copied, onCopyAddress }: StageProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const book = useRef<HTMLDialogElement>(null)
  const [clock, setClock] = useState(() => new Date())
  const [mode, setMode] = useState('自动')
  const [weather, setWeather] = useState('晴天')
  const [reduced, setReduced] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
  const [active, setActive] = useState(0)
  const [pastGate, setPastGate] = useState(false)
  const { hash } = useLocation()
  const navigate = useNavigate()
  const [bridge, setBridge] = useState(false)
  const selected = useCaptions(story, active, bridge)
  const dark = getBeijingSunWindow(clock).dark
  const night = mode === '夜景' || (mode === '自动' && (dark || pastGate))
  const phase = moonPhase(clock)
  const scenes = getStoryScenes(night)
  const last = scenes.length - 1

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const change = () => setReduced(media?.matches ?? false)
    media?.addEventListener?.('change', change)
    const sync = () => {
      if (!document.hidden) setClock(new Date())
    }
    const timer = window.setInterval(sync, 5000)
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('pageshow', sync)
    window.addEventListener('focus', sync)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('pageshow', sync)
      window.removeEventListener('focus', sync)
      media?.removeEventListener?.('change', change)
    }
  }, [])

  useLayoutEffect(() => {
    const track = trackRef.current
    const stage = stageRef.current
    if (!track || !stage) return
    let unit = 0
    const draw = () => {
      const raw = -track.getBoundingClientRect().top / unit
      const result = paint(stage, night, reduced, raw)
      setActive(result.active)
      // Record whether sunrise would interrupt a night-only scene.
      setPastGate(keepNight(night, false, raw))
    }
    const resize = () => {
      const height = stage.clientHeight || window.innerHeight
      const top = track.getBoundingClientRect().top
      const previous = unit || height * STEP
      unit = height * STEP
      track.style.height = `${height + last * unit}px`
      if (previous !== unit) {
        window.scrollTo({ top: scrollY + top + Math.max(0, Math.min(last, Math.round(-top / previous))) * unit, behavior: 'instant' })
      }
      draw()
    }
    resize()
    const unbind = bindPageTurn(stage, last, reduced)
    window.addEventListener('scroll', draw, { passive: true })
    window.addEventListener('resize', resize)
    return () => {
      unbind()
      window.removeEventListener('scroll', draw)
      window.removeEventListener('resize', resize)
    }
  }, [night, last, reduced])

  useLayoutEffect(() => {
    if (hash === '#announce') {
      void navigate(ROUTES.ANNOUNCEMENTS, { replace: true })
      return
    }
    const anchors: Record<string, number> = { '#status': 2, '#members': 2, '#guides': 1, '#resources': 1 }
    if (Object.hasOwn(anchors, hash)) {
      const height = stageRef.current?.clientHeight || window.innerHeight
      window.scrollTo({ top: height * STEP * anchors[hash], behavior: 'instant' })
    }
  }, [hash, navigate])

  function go(index: number) {
    const track = trackRef.current
    const stage = stageRef.current
    if (!track || !stage) return
    const origin = track.getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: origin + stage.clientHeight * STEP * index, behavior: reduced ? 'instant' : 'smooth' })
  }
  const open = () => book.current?.showModal()
  const end = active >= last
  const chapters = (
    <div className="bm-chapters" role="group" aria-label="切换章节">
      <button disabled={!active} onClick={() => go(active - 1)} aria-label="上一幕">⌃</button>
      <button onClick={open} aria-haspopup="dialog" aria-label="卷中目录">{'一二三四五六'[active]}</button>
      <button onClick={() => go(end ? 0 : active + 1)} aria-label={end ? '回到卷首' : '下一幕'}>{end ? '↶' : '⌄'}</button>
    </div>
  )

  return (
    <div className={`bm-story ${night ? 'bm-night' : ''}`} data-testid="home-scroll-story"
      data-motion={reduced ? 'reduced' : 'full'} data-weather={night ? undefined : weather}>
      <WaterDropSidebar chapters={chapters} />
      <div ref={trackRef} className="bm-track" data-testid="home-story-track">
        <div ref={stageRef} className="bm-stage">
          <StoryOrb night={night} image={images[night ? 'moon' : 'sun']} phase={phase} weather={weather}
            progress={orbitProgress(clock)} reduced={reduced}
            onOpen={open} onSwitch={() => setMode(night ? '日景' : '夜景')} />
          {scenes.map((scene, index) => {
            const key = scene.key
            const caption = key === 'A' ? null : selected?.[key === 'F' && bridge ? 'S' : key][0]
            const Heading = index === 0 ? 'h1' : 'h2'
            const art = imagesByScene[key]
            return (
              <section key={key} data-testid={`home-story-scene-${key}`} data-art={key === 'A' ? 'landscape' : key.toLowerCase()}
                className={`bm-scene bm-${key} ${active === index ? 'is-active' : 'is-away'}`} aria-label={scene.place} aria-hidden={active !== index}>
                <div className="bm-art" aria-hidden="true"><img src={images[art[night ? 3 : 2]]} alt="" fetchPriority={index === 0 ? 'high' : 'auto'} /></div>
                <div className="bm-wash" aria-hidden="true" />
                {key === 'B' && <div className="bm-snow" aria-hidden="true">{Array.from({ length: 42 }, (_, i) => (
                  <i key={i} style={{ left: `${(37 * i) % 99}%`, top: `${(53 * i) % 100}%`, width: 2 + i % 4, animationDelay: `${-i * .37}s` }} />
                ))}</div>}
                {key === 'C' && <div className="bm-waves" aria-hidden="true" />}
                <div className="bm-copy">
                  <div className="bm-kicker">{key === 'A' ? '北冥群组服' : scene.place}</div>
                  <Heading className="bm-title" aria-label={scene.title}>
                    {[...scene.title].map((char, i) => <img key={char} src={images[art[i]]} alt={char} />)}
                  </Heading>
                  {key === 'A' ? <p className="bm-motto">{scene.text}</p> : caption && <p className="bm-text" data-caption={caption.id}>{caption.text}</p>}
                  {key === 'B' && <Link className="bm-subtitle" to={ROUTES.GUIDES}>新手指南 ↗</Link>}
                  {key === 'C' && <Link className="bm-subtitle" to={ROUTES.SERVER_STATUS}>服务器状态 · {statusLine(server)} ↗</Link>}
                  {key === 'A' && address && <button className="bm-subtitle" onClick={onCopyAddress}>{copied ? '地址已复制' : `复制地址 · ${address}`}</button>}
                  {key === 'A' && !address && <Link className="bm-subtitle" to={ROUTES.SERVER_STATUS}>查看服务器状态 ↗</Link>}
                  <div className="bm-links">
                    {scene.links.map(([label, path]) => <Link key={path} to={path}>{label} ↗</Link>)}
                  </div>
                </div>
              </section>
            )
          })}
          {night && <div className="bm-flight" hidden aria-hidden="true">
            <img src={images.sky} className="bm-sky" alt="" />
            <img src={images.kun} className="bm-kun" alt="" />
            <img src={images.peng} className="bm-peng" alt="" />
            <img src={images.mist} className="bm-bank" alt="" />
          </div>}
          <div className="bm-foot">
            <span aria-live="polite">{scenes[active]?.place}</span>
            <button onClick={() => go(end ? 0 : active + 1)}>{end ? '回到石桥 ↑' : '向下展卷 ↓'}</button>
          </div>
        </div>
      </div>
      <StoryBook book={book} story={story} scenes={scenes} active={active} go={go} night={night}
        mode={mode} setMode={setMode} weather={weather} setWeather={setWeather} phase={phase.name}
        reduced={reduced} onMotion={() => setReduced(!reduced)} bridge={bridge} onBridge={() => setBridge(true)} />
    </div>
  )
}
