import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { selectCaptions, STORY_SCENES, type HomeStory, type SelectedCaptions } from './storyConfig'

type History = Partial<Record<string, string[]>>
const storageKey = 'beiming.read-captions.v1'
const visits = new Map<string, { pool: string; selected: SelectedCaptions }>()
let memory: History = {}

function history(): History {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(storageKey) ?? '{}')
    const safe: History = {}
    for (const scene of STORY_SCENES) {
      const ids = parsed[scene]
      if (Array.isArray(ids)) safe[scene] = ids.filter(id => typeof id === 'string').slice(0, 2)
    }
    return safe
  } catch { return memory }
}

export function useCaptions(story: HomeStory | null, active: number, bridge: boolean) {
  const { key } = useLocation()
  const [seed] = useState(() => Math.floor(Math.random() * 0xffffffff))
  const visit = useMemo(() => {
    if (!story) return null
    const pool = JSON.stringify([story.edition, story.entries])
    const cached = visits.get(key)
    if (cached?.pool === pool) return cached
    const seen = history()
    const recent = STORY_SCENES.flatMap(scene => seen[scene] ?? [])
    const selected = selectCaptions(story, seed, recent)
    return { pool, selected }
  }, [key, story, seed])
  useEffect(() => {
    if (!visit) return
    visits.set(key, visit)
    if (visits.size > 12) visits.delete(visits.keys().next().value!)
  }, [key, visit])
  useEffect(() => {
    if (!visit || active === 0) return
    const scene = bridge && active === 5 ? 'S' : STORY_SCENES[active - 1]
    const id = visit.selected[scene]?.[0]?.id
    if (!id) return
    const timer = window.setTimeout(() => {
      const seen = history()
      seen[scene] = [id, ...(seen[scene] ?? []).filter(old => old !== id)].slice(0, 2)
      memory = seen
      try { sessionStorage.setItem(storageKey, JSON.stringify(seen)) } catch { /* private browsing */ }
    }, 850)
    return () => window.clearTimeout(timer)
  }, [active, bridge, visit])
  return visit?.selected
}
