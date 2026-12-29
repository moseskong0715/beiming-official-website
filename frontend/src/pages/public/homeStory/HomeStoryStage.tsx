import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ROUTES } from '../../../constants/routes'
import { selectCaptions, type HomeStory, type HomeStoryEntry, type SelectedCaptions, STORY_SCENES } from './storyConfig'
import { STEP, getBeijingSunWindow, getStoryScenes, keepNight } from './homeStory'
import { paint } from './storyMotion'
import { bindPageTurn } from './pageTurn'
import './homeStory.css'

const assetFiles = import.meta.glob<string>('../../../img/home-scroll/*', { eager: true, query: '?url', import: 'default' })
const images = Object.fromEntries(Object.entries(assetFiles).map(([path, url]) => [path.split('/').pop()?.split('.')[0], url]))

const imagesByScene = { A: ['A0', 'A1', 'Ad', 'An'], B: ['B0', 'B1', 'Bd', 'Bn'], C: ['C0', 'C1', 'Cd', 'Cn'], D: ['D0', 'D1', 'Dd', 'Dn'], E: ['E0', 'E1', 'En', 'En'], F: ['F0', 'F1', 'Fn', 'Fn'] } as const
const quick = [['状态', ROUTES.SERVER_STATUS], ['公告', ROUTES.ANNOUNCEMENTS], ['指南', ROUTES.GUIDES], ['资源', ROUTES.RESOURCES], ['成员', ROUTES.MEMBERS]] as const

const captionFor = (selected: SelectedCaptions, scene: string): HomeStoryEntry | undefined => {
  if (!STORY_SCENES.includes(scene as typeof STORY_SCENES[number])) return undefined
  return selected[scene as typeof STORY_SCENES[number]][0]
}

function seedFor(story: HomeStory): number {
  const key = `beiming.home-story.${story.edition}`
  try {
    const stored = window.sessionStorage.getItem(key)
    if (stored) return Number(stored)
    const seed = Math.floor(Math.random() * 0xffffffff)
    window.sessionStorage.setItem(key, String(seed))
    return seed
  } catch {
    return 467
  }
}

function routeLink(label: string, path: string) {
  return <Link key={label} to={path} className="bm-story-link">{label} ↗</Link>
}

export function HomeStoryStage({ story, onCopyAddress, address, copied = false, onLogin, isAuthenticated = false }: { story: HomeStory; onCopyAddress?: () => void; address?: string; copied?: boolean; onLogin?: () => void; isAuthenticated?: boolean }) {
  const stageRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDialogElement>(null)
  const [reduced, setReduced] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
  const [mode, setMode] = useState(0)
  const [sun, setSun] = useState(() => getBeijingSunWindow(new Date()))
  const [night, setNight] = useState(() => getBeijingSunWindow(new Date()).dark)
  const [active, setActive] = useState(0)
  const [chapterCount, setChapterCount] = useState(4)
  const [selected] = useState<SelectedCaptions>(() => selectCaptions(story, seedFor(story)))
  const [encounterOpen, setEncounterOpen] = useState(false)
  const [encounterResult, setEncounterResult] = useState<boolean | null>(null)
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null)

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(media?.matches ?? false)
    onChange()
    media?.addEventListener?.('change', onChange)
    return () => media?.removeEventListener?.('change', onChange)
  }, [])

  useEffect(() => {
    const timer = window.setInterval(() => setSun(getBeijingSunWindow(new Date())), 15000)
    return () => window.clearInterval(timer)
  }, [])

  useLayoutEffect(() => {
    const node = stageRef.current
    if (!node) return
    const track = node.parentElement
    if (!track) return
    let raf = 0
    const draw = () => {
      raf = 0
      const unit = node.clientHeight * STEP || 1
      const raw = Math.max(0, -track.getBoundingClientRect().top / unit)
      const automaticNight = mode === 2 || (mode === 0 && (sun.dark || keepNight(night, sun.dark, raw)))
      if (automaticNight !== night && mode !== 1) { setNight(automaticNight); return }
      const result = paint(node, night, reduced, raw)
      setActive(result.active)
      setChapterCount(result.chapters)
    }
    const resize = () => { track.style.height = `${node.clientHeight * (1.14 + (night ? 5 : 3) * STEP)}px`; draw() }
    const queue = () => { if (!raf) raf = requestAnimationFrame(draw) }
    resize()
    const unbind = bindPageTurn(node, night ? 5 : 3, reduced)
    window.addEventListener('scroll', queue, { passive: true })
    window.addEventListener('resize', resize)
    return () => { cancelAnimationFrame(raf); unbind(); window.removeEventListener('scroll', queue); window.removeEventListener('resize', resize) }
  }, [mode, night, reduced, sun.dark])

  const visibleScenes = getStoryScenes(night)
  const go = (index: number) => {
    const node = stageRef.current
    if (!node) return
    window.scrollTo({ top: node.parentElement!.getBoundingClientRect().top + window.scrollY + node.clientHeight * STEP * index, behavior: reduced ? 'instant' : 'smooth' })
  }
  const encounter = story.encounters[0]
  const setSceneMode = (nextMode: number) => { setMode(nextMode); if (nextMode === 1) setNight(false); if (nextMode === 2) setNight(true) }

  return (
    <div className={`bm-story ${night ? 'bm-night' : ''}`} data-testid="home-scroll-story" data-motion={reduced ? 'reduced' : 'full'}>
      <div className="bm-top" role="navigation" aria-label="绘卷目录">
        <div className="bm-story-mark">
          <button className="bm-story-brand-mark" onClick={() => go(0)} aria-label="北冥，回到卷首"><img src={images[night ? 'light' : 'mark']} alt="" /></button>
          <button className="bm-story-brand" onClick={() => go(0)} aria-label="北冥，回到卷首">北冥<small>BEIMING</small></button>
        </div>
        <nav className="bm-story-quick-nav">{quick.map(([label, path]) => <Link key={label} to={path}>{label}</Link>)}</nav>
        <div className="bm-tools">
        {['自动', '日景', '夜景'].map((label, index) => <button key={label} onClick={() => setSceneMode(index)} aria-pressed={mode === index}>{label}</button>)}
        <button className="bm-menu" onClick={() => menuRef.current?.showModal()}>目录</button>
          <button onClick={() => setReduced((value) => !value)} aria-pressed={reduced}>{reduced ? '恢复动效' : '减少动效'}</button>
          {encounter && <button onClick={() => { setEncounterResult(null); setSelectedOptionId(null); setEncounterOpen(true) }}>手记</button>}
          {!isAuthenticated && onLogin && <button className="bm-story-login" onClick={onLogin}>登录</button>}
        </div>
      </div>
      <div className="bm-track" ref={stageRef}>
        <div className="bm-stage">
          {visibleScenes.map((scene, index) => {
            const caption = captionFor(selected, scene.key)
            const title = story.titles[scene.key as keyof typeof story.titles] ?? scene.title
            const imageSet = imagesByScene[scene.key]
            return (
              <section key={scene.key} data-testid={`home-story-scene-${scene.key}`} data-art={scene.key === 'A' ? 'landscape' : scene.key.toLowerCase()} className={`bm-scene bm-${scene.key} ${active === index ? 'is-active' : 'is-away'}`} aria-hidden={active !== index}>
                <div className="bm-art" aria-hidden="true"><img src={images[imageSet[night ? 3 : 2]]} alt="" /></div>
                <div className="bm-wash" aria-hidden="true" />
                {scene.key === 'A' && <>
                  <span data-testid="home-story-bridge" aria-hidden="true" />
                  <span data-testid="home-story-traveller" aria-hidden="true" />
                  <span data-testid="home-story-seal" aria-hidden="true" />
                </>}
                <button className="bm-orb" aria-label={night ? '方月，翻开夜间手记' : '方日，翻开白日手记'} onClick={() => { setEncounterResult(null); setSelectedOptionId(null); setEncounterOpen(true) }}><img src={images[night ? 'moon' : 'sun']} alt="" /></button>
                {scene.key === 'B' && <div className="bm-snow" aria-hidden="true">{Array.from({ length: 42 }, (_, item) => <i key={item} style={{ left: `${(37 * item) % 99}%`, top: `${(53 * item) % 100}%`, width: 2 + item % 4, opacity: 0.35 + 0.13 * (item % 5) }} />)}</div>}
                {scene.key === 'C' && <div className="bm-waves" aria-hidden="true" />}
                <div className="bm-copy">
                  <div className="bm-kicker">{index === 0 ? '北冥群组服' : scene.place}</div>
                  {index === 0 ? <h1 className="bm-title" aria-label={title}>{[...title].map((char, item) => <img key={`${char}-${item}`} src={images[imageSet[item]]} alt={char} />)}<span aria-hidden="true">北冥</span></h1> : <h2 className="bm-title" aria-label={title}>{[...title].map((char, item) => <img key={`${char}-${item}`} src={images[imageSet[item]]} alt={char} />)}</h2>}
                  <p className="bm-text">{scene.key === 'A' ? scene.text : caption?.text ?? scene.text}</p>
                  {index === 0 && address && <button className="bm-story-address" onClick={onCopyAddress}>{copied ? '地址已复制' : `复制地址，加入服务器 · ${address}`}</button>}
                  <div className="bm-links">{scene.links.map(([label, path]) => routeLink(label, path))}</div>
                </div>
              </section>
            )
          })}
          <nav className="bm-dots" aria-label="切换章节">
            {visibleScenes.slice(0, chapterCount).map((scene, index) => <button key={scene.key} aria-label={scene.place} aria-current={active === index} onClick={() => go(index)} />)}
          </nav>
          <div className="bm-foot"><span>{'壹贰叁肆伍陆'[active]}&emsp;{visibleScenes[active]?.place}</span><button onClick={() => go(Math.min(active + 1, visibleScenes.length - 1))}>向下展卷&emsp;↓</button><a href="#status">常用入口</a></div>
        </div>
      </div>
      {night && <div className="bm-flight" hidden aria-hidden="true"><img src={images.sky} className="bm-sky" alt="" /><img src={images.kun} className="bm-kun" alt="" /><img src={images.peng} className="bm-peng" alt="" /><img src={images.mist} className="bm-bank" alt="" /></div>}
      <dialog ref={menuRef} className="bm-drawer" aria-label="卷中目录"><button onClick={() => menuRef.current?.close()}>关闭 ×</button><h2>卷中目录</h2>{visibleScenes.map((scene, index) => <button key={scene.key} onClick={() => { menuRef.current?.close(); go(index) }}>{story.titles[scene.key as keyof typeof story.titles] ?? scene.title}&emsp;·&emsp;{scene.place}</button>)}<button onClick={() => setReduced((value) => !value)}>{reduced ? '恢复动效' : '减少动效'}</button><p>北京 · {sun.dark ? '夜景' : '日景'}<br />{mode === 0 ? '随日出日落换景' : '手动预览'}</p></dialog>
      {encounterOpen && encounter && (
        <div className="bm-note-scrim" role="dialog" aria-modal="true" aria-labelledby="home-story-note-title">
          <div className="bm-note">
            <button className="bm-note-close" onClick={() => setEncounterOpen(false)} aria-label="收起手记">×</button>
            <p className="bm-kicker">北冥手记 / {encounter.mark}</p>
            <h2 id="home-story-note-title">{encounter.title}</h2>
            <p>{encounter.question}</p>
            {encounterResult === null && selectedOptionId === null ? (
              <div className="bm-note-options">{encounter.options.map((option) => <button key={option.id} onClick={() => {
                setSelectedOptionId(option.id)
                if (typeof option.correct === 'boolean') setEncounterResult(option.correct)
              }}>{option.label}</button>)}</div>
            ) : encounterResult === null ? (
              <div className="bm-note-result" aria-live="polite">
                <p>这一步已经记下了。</p>
                <p className="bm-note-note">答案留在北冥手记里，沿着这一幕继续走吧。</p>
                <button className="bm-note-retry" onClick={() => setSelectedOptionId(null)}>重新选择</button>
              </div>
            ) : (
              <div className="bm-note-result" aria-live="polite">
                <p>{encounterResult ? encounter.correctFeedback : encounter.wrongFeedback}</p>
                <p className="bm-note-note">{encounter.note}</p>
                <button className="bm-note-retry" onClick={() => setEncounterResult(null)}>{encounterResult ? encounter.seal : '再想想'}</button>
              </div>
            )}
            <small>本次浏览留念 · 不计入服内进度</small>
          </div>
        </div>
      )}
    </div>
  )
}
