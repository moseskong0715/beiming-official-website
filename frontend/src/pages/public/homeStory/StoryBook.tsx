import { useState, type RefObject } from 'react'
import { Link } from 'react-router-dom'
import { ROUTES } from '../../../constants/routes'
import type { HomeStory, HomeStoryEncounter } from './storyConfig'
import type { getStoryScenes } from './homeStory'

interface BookProps {
  book: RefObject<HTMLDialogElement | null>
  story: HomeStory | null
  scenes: ReturnType<typeof getStoryScenes>
  active: number
  go: (index: number) => void
  night: boolean
  mode: string
  setMode: (value: string) => void
  weather: string
  setWeather: (value: string) => void
  phase: string
  reduced: boolean
  onMotion: () => void
  bridge: boolean
  onBridge: () => void
}

const paths = {
  MAP: ['世界地图', ROUTES.MAP],
  GUIDES: ['指南', ROUTES.GUIDES], RESOURCES: ['资源', ROUTES.RESOURCES],
  SERVER_STATUS: ['服务器状态', ROUTES.SERVER_STATUS], MEMBERS: ['成员', ROUTES.MEMBERS],
  BOARDS: ['社区', ROUTES.BOARDS], ANNOUNCEMENTS: ['公告', ROUTES.ANNOUNCEMENTS],
  ACTIVITIES: ['活动', ROUTES.ACTIVITIES], CALENDAR: ['日历', ROUTES.CALENDAR],
} as const

function Note({ entry, collect }: { entry: HomeStoryEncounter; collect: () => void }) {
  const [choice, setChoice] = useState<string>()
  const selected = entry.options.find(option => option.id === choice)
  const revealed = selected && selected.correct !== false
  return <div className="bm-note">
    <h3>{entry.title}</h3><p>{entry.question}</p>
    {entry.options.map(option => <button key={option.id} aria-pressed={choice === option.id} onClick={() => {
      setChoice(option.id)
      if (option.correct !== false) collect()
    }}>{option.label}</button>)}
    <p role="status">{selected?.correct === false ? entry.wrongFeedback : selected?.correct === true ? entry.correctFeedback : ''}</p>
    {revealed && <>
      <p>{entry.note} · {entry.seal}</p>
      {entry.routeKeys.map(key => {
        const name = key.toUpperCase().replaceAll('-', '_')
        if (!Object.hasOwn(paths, name)) return null
        const [text, to] = paths[name as keyof typeof paths]
        return <Link key={key} to={to}>{text} ↗</Link>
      })}
    </>}
  </div>
}

export function StoryBook(props: BookProps) {
  const { book, story, night, mode, weather, scenes, bridge } = props
  const [seals, setSeals] = useState({ sun: false, moon: false })
  const mark = night ? 'moon' : 'sun'
  const entry = story?.encounters.find(item => item.mark === mark) ?? story?.encounters.find(item => item.mark === 'book')
  const collect = () => setSeals(previous => ({ ...previous, [mark]: true }))
  const jump = (index: number) => { book.current?.close(); props.go(index) }
  const hasEnding = story?.entries.some(item => item.scene === 'S')
  return (
    <dialog ref={book} className="bm-book" aria-label="卷中手记" data-native-scroll="">
      <button className="bm-close" onClick={() => book.current?.close()}>合卷 ×</button>
      <h2>{night ? `月下 · ${props.phase}` : `日间 · ${weather}`}</h2>
      <div className="bm-options" role="group" aria-label="昼夜">
        {['自动', '日景', '夜景'].map(value => <button key={value} aria-pressed={mode === value} onClick={() => props.setMode(value)}>{value}</button>)}
        <button aria-pressed={props.reduced} onClick={props.onMotion}>{props.reduced ? '恢复动效' : '减少动效'}</button>
      </div>
      {!night && <div className="bm-options" role="group" aria-label="画中天色">
        {['晴天', '多云', '阴天'].map(value => <button key={value} aria-pressed={weather === value} onClick={() => props.setWeather(value)}>{value}</button>)}
      </div>}
      <p>长按日月换景，自动模式随北京日出日落。</p>
      <h3>卷中目录</h3>
      <div className="bm-index">
        {scenes.map((scene, index) => <button key={scene.key} aria-current={props.active === index} onClick={() => jump(index)}>
          {scene.title} · {story?.titles[scene.key] === scene.title ? scene.place : story?.titles[scene.key] || scene.place}
        </button>)}
      </div>
      {entry && <Note key={entry.id + mark} entry={entry} collect={collect} />}
      {hasEnding && <div className="bm-stamps">
        {[['sun', '日'], ['moon', '月']].map(([id, label]) => <span key={id} data-ink={seals[id as keyof typeof seals]}>{label}</span>)}
        {!entry && !seals[mark] && <button onClick={collect}>收下{night ? '月' : '日'}印</button>}
        {seals.sun && seals.moon && (night ? <button onClick={() => { props.onBridge(); jump(5) }}>{bridge ? '重看补桥' : '补上最后一格'}</button> : <p>入夜后，去归舟补桥。</p>)}
      </div>}
    </dialog>
  )
}
