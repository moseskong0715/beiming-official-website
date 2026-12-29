import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ROUTES } from '../../../constants/routes'
import { selectCaptions, type HomeStory, type HomeStoryEntry, type SelectedCaptions, STORY_SCENES } from './storyConfig'
import './homeStory.css'

const scenes = [
  { key: 'A', title: '北冥', place: '一格成桥', text: '把一格石头，搭成回家的路。', links: [['服务器状态', ROUTES.SERVER_STATUS], ['入服指南', ROUTES.GUIDES]] },
  { key: 'B', title: '入巷', place: '雪巷拾级', links: [['新手指南', ROUTES.GUIDES], ['资源下载', ROUTES.RESOURCES]] },
  { key: 'C', title: '同渡', place: '海下有鲲', links: [['成员名录', ROUTES.MEMBERS], ['逛逛社区', ROUTES.BOARDS]] },
  { key: 'D', title: '阡陌', place: '匠人舆图', links: [['世界地图', ROUTES.MAP], ['活动日程', ROUTES.CALENDAR]] },
  { key: 'E', title: '夜行', place: '山门初开', links: [['近期活动', ROUTES.ACTIVITIES], ['服务器公告', ROUTES.ANNOUNCEMENTS]] },
  { key: 'F', title: '归舟', place: '灯下归舟', links: [['逛逛社区', ROUTES.BOARDS], ['回到状态', ROUTES.SERVER_STATUS]] },
] as const
type StorySceneView = { key: string; title: string; place: string; text?: string; links: readonly (readonly [string, string])[] }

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

export function HomeStoryStage({ story, onCopyAddress, address, copied = false }: { story: HomeStory; onCopyAddress?: () => void; address?: string; copied?: boolean }) {
  const stageRef = useRef<HTMLDivElement>(null)
  const [reduced, setReduced] = useState(false)
  const [night, setNight] = useState(false)
  const [active, setActive] = useState(0)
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
    const onScroll = () => {
      const node = stageRef.current
      if (!node) return
      const unit = Math.max(1, window.innerHeight * 1.16)
      const progress = Math.max(0, Math.min(5, (window.scrollY - node.offsetTop) / unit))
      setActive(Math.round(progress))
      setNight(progress >= 2.93)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll) }
  }, [])

  const visibleScenes = useMemo(() => scenes.slice(0, night ? 6 : 4), [night])
  const go = (index: number) => {
    const node = stageRef.current
    if (!node) return
    const unit = window.innerHeight * 1.16
    window.scrollTo({ top: node.offsetTop + unit * index, behavior: reduced ? 'instant' : 'smooth' })
  }
  const encounter = story.encounters[0]

  return (
    <div className={`bm-story ${night ? 'bm-night' : ''}`} data-testid="home-scroll-story" data-motion={reduced ? 'reduced' : 'full'}>
      <div className="bm-top" role="navigation" aria-label="绘卷目录">
        <button className="bm-story-brand" onClick={() => go(0)} aria-label="北冥，回到卷首">北冥<small>BEIMING</small></button>
        <nav>{visibleScenes.map((scene, index) => <button key={scene.key} onClick={() => go(index)} aria-current={active === index}>{scene.title}</button>)}</nav>
        <div className="bm-tools">
          <button onClick={() => setReduced((value) => !value)} aria-pressed={reduced}>{reduced ? '恢复动效' : '减少动效'}</button>
          {encounter && <button onClick={() => { setEncounterResult(null); setSelectedOptionId(null); setEncounterOpen(true) }}>手记</button>}
        </div>
      </div>
      <div className="bm-track" ref={stageRef} style={{ height: `${visibleScenes.length * 116}svh` }}>
        <div className="bm-stage">
          {visibleScenes.map((scene: StorySceneView, index) => {
            const caption = captionFor(selected, scene.key)
            const title = story.titles[scene.key as keyof typeof story.titles] ?? scene.title
            return (
              <section key={scene.key} className={`bm-scene bm-${scene.key} ${active === index ? 'is-active' : 'is-away'}`} aria-hidden={active !== index}>
                <div className="bm-art" aria-hidden="true"><span className="bm-pixel-landscape" /></div>
                <div className="bm-copy">
                  <div className="bm-kicker">{index === 0 ? '北冥' : scene.place}</div>
                  {index === 0 ? <h1 className="bm-title">{title}<i>印</i></h1> : <h2 className="bm-title">{title}</h2>}
                  <p className="bm-text">{index === 0 ? scene.text ?? '把一格石头，搭成回家的路。' : caption?.text ?? '这一幕还没有字幕，先沿着画面走。'}</p>
                  {index === 0 && address && <button className="bm-story-address" onClick={onCopyAddress}>{copied ? '地址已复制' : `复制地址，加入服务器 · ${address}`}</button>}
                  <div className="bm-links">{scene.links.map(([label, path]) => routeLink(label, path))}</div>
                </div>
              </section>
            )
          })}
          <nav className="bm-dots" aria-label="切换章节">
            {visibleScenes.map((scene, index) => <button key={scene.key} aria-label={scene.place} aria-current={active === index} onClick={() => go(index)} />)}
          </nav>
          <div className="bm-foot"><span>{'壹贰叁肆伍陆'[active]} {visibleScenes[active]?.place}</span><button onClick={() => go(Math.min(active + 1, visibleScenes.length - 1))}>向下展卷 ↓</button><a href="#status">常用入口</a></div>
        </div>
      </div>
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
