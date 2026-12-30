export const STORY_SCENES = ['B', 'C', 'D', 'E', 'F', 'S'] as const
export const STORY_KINDS = ['M', 'N', 'T', 'L', 'S'] as const
export const STORY_MARKS = ['sun', 'moon', 'book'] as const

export type StoryScene = (typeof STORY_SCENES)[number]
export type StoryKind = (typeof STORY_KINDS)[number]
export type StoryMark = (typeof STORY_MARKS)[number]

export type HomeStoryEntryRaw = {
  id?: unknown
  scene?: unknown
  kind?: unknown
  topic?: unknown
  text?: unknown
  numbered?: unknown
}

export type HomeStoryEncounterOptionRaw = {
  id?: unknown
  label?: unknown
  correct?: unknown
}

export type HomeStoryEncounterRaw = {
  id?: unknown
  mark?: unknown
  title?: unknown
  question?: unknown
  options?: unknown
  wrongFeedback?: unknown
  correctFeedback?: unknown
  note?: unknown
  seal?: unknown
  routeKeys?: unknown
}

export type HomeStoryRaw = {
  schemaVersion?: unknown
  enabled?: unknown
  edition?: unknown
  titles?: unknown
  entries?: unknown
  encounters?: unknown
}

export type HomeStoryEntry = {
  id: string
  scene: StoryScene
  kind: StoryKind
  topic: string
  text: string
  numbered: boolean
}

export type HomeStoryEncounterOption = {
  id: string
  label: string
  correct?: boolean
}

export type HomeStoryEncounter = {
  id: string
  mark: StoryMark
  title: string
  question: string
  options: HomeStoryEncounterOption[]
  wrongFeedback: string
  correctFeedback: string
  note: string
  seal: string
  routeKeys: string[]
}

export type HomeStory = {
  schemaVersion: 1
  enabled: true
  edition: string
  titles: Record<'A' | StoryScene, string>
  entries: HomeStoryEntry[]
  encounters: HomeStoryEncounter[]
}

export type SelectedCaptions = Record<StoryScene, HomeStoryEntry[]>

const TITLE_KEYS = ['A', ...STORY_SCENES] as const
const HTML_OR_URL = /<[^>]*>|(?:javascript|data|vbscript):|https?:\/\//i
const MAX_ENTRIES = 168
const MAX_ENCOUNTERS = 8
const MAX_TEXT_LENGTH = 80

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const text = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0 && !HTML_OR_URL.test(value)

const textMap = (value: unknown, keys: readonly string[]): Record<string, string> | null => {
  if (!isRecord(value)) return null
  const result: Record<string, string> = {}
  for (const key of keys) {
    if (!text(value[key])) return null
    result[key] = String(value[key]).trim()
  }
  return result
}

const isStoryScene = (value: unknown): value is StoryScene =>
  typeof value === 'string' && (STORY_SCENES as readonly string[]).includes(value)

const isStoryKind = (value: unknown): value is StoryKind =>
  typeof value === 'string' && (STORY_KINDS as readonly string[]).includes(value)

const isStoryMark = (value: unknown): value is StoryMark =>
  typeof value === 'string' && (STORY_MARKS as readonly string[]).includes(value)

function parseEntries(value: unknown): HomeStoryEntry[] | null {
  if (!Array.isArray(value) || value.length > MAX_ENTRIES) return null
  const ids = new Set<string>()
  const entries: HomeStoryEntry[] = []

  for (const raw of value) {
    if (!isRecord(raw)) return null
    const entry = raw as HomeStoryEntryRaw
    if (
      !text(entry.id) || ids.has(entry.id.trim()) ||
      !isStoryScene(entry.scene) || !isStoryKind(entry.kind) ||
      (entry.scene === 'S') !== (entry.kind === 'S') ||
      !text(entry.topic) || !text(entry.text) || entry.text.length > MAX_TEXT_LENGTH ||
      typeof entry.numbered !== 'boolean'
    ) return null
    ids.add(entry.id.trim())
    entries.push({
      id: entry.id.trim(),
      scene: entry.scene,
      kind: entry.kind,
      topic: entry.topic.trim(),
      text: entry.text.trim(),
      numbered: entry.numbered,
    })
  }
  return entries
}

function parseEncounters(value: unknown): HomeStoryEncounter[] | null {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > MAX_ENCOUNTERS) return null
  const ids = new Set<string>()
  const marks = new Set<string>()
  const encounters: HomeStoryEncounter[] = []

  for (const raw of value) {
    if (!isRecord(raw)) return null
    const encounter = raw as HomeStoryEncounterRaw
    if (
      !text(encounter.id) || ids.has(encounter.id) ||
      !isStoryMark(encounter.mark) || marks.has(encounter.mark) ||
      !text(encounter.title) || !text(encounter.question) ||
      !text(encounter.wrongFeedback) || !text(encounter.correctFeedback) ||
      !text(encounter.note) || !text(encounter.seal) ||
      !Array.isArray(encounter.routeKeys) ||
      encounter.routeKeys.some((route) => typeof route !== 'string' || route.length === 0)
    ) return null
    if (!Array.isArray(encounter.options) || encounter.options.length < 2) return null

    const optionIds = new Set<string>()
    const options: HomeStoryEncounterOption[] = []
    for (const rawOption of encounter.options) {
      if (!isRecord(rawOption)) return null
      const option = rawOption as HomeStoryEncounterOptionRaw
      if (!text(option.id) || optionIds.has(option.id) || !text(option.label) ||
        (option.correct !== undefined && typeof option.correct !== 'boolean')) return null
      optionIds.add(option.id)
      options.push({
        id: option.id.trim(),
        label: option.label.trim(),
        ...(typeof option.correct === 'boolean' ? { correct: option.correct } : {}),
      })
    }

    ids.add(encounter.id)
    marks.add(encounter.mark)
    encounters.push({
      id: encounter.id.trim(),
      mark: encounter.mark,
      title: encounter.title.trim(),
      question: encounter.question.trim(),
      options,
      wrongFeedback: encounter.wrongFeedback.trim(),
      correctFeedback: encounter.correctFeedback.trim(),
      note: encounter.note.trim(),
      seal: encounter.seal.trim(),
      routeKeys: encounter.routeKeys.map((route) => route.trim()),
    })
  }
  return encounters
}

export function parseHomeStory(raw: unknown): HomeStory | null {
  if (!isRecord(raw)) return null
  const story = raw as HomeStoryRaw
  if (story.schemaVersion !== 1 || story.enabled !== true || !text(story.edition)) return null
  const titles = textMap(story.titles, TITLE_KEYS)
  const entries = parseEntries(story.entries)
  const encounters = parseEncounters(story.encounters)
  if (!titles || !entries || !encounters) return null

  return {
    schemaVersion: 1,
    enabled: true,
    edition: story.edition.trim(),
    titles: titles as HomeStory['titles'],
    entries,
    encounters,
  }
}

function seededRandom(seed: number): () => number {
  let state = (seed >>> 0) || 1
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 0x100000000
  }
}

function shuffled<T>(items: T[], random: () => number): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

// The order is random, the search is bounded. A short pool may relax variety,
// never the scene or the separation between ordinary and secret endings.
export function selectCaptions(story: HomeStory, seed: number, recent: string[] = []): SelectedCaptions {
  const random = seededRandom(seed)
  const secret = new Set(story.entries.filter(item => item.scene === 'S').map(item => item.text))
  const result = {} as SelectedCaptions
  const pools = STORY_SCENES.map(scene => {
    result[scene] = []
    return shuffled(story.entries.filter(item => item.scene === scene && (scene === 'S' || !secret.has(item.text))), random)
  })
  const ordinary = pools.slice(0, 5)
  const days = shuffled(['MNT', 'MTN', 'NMT', 'NTM', 'TMN', 'TNM'], random)
  // V2 has no F mechanism. A strict E/F pair would suppress most E lines forever.
  const limited = ordinary.slice(3).some(pool => !pool.some(item => item.kind === 'M'))
  const nights = limited && random() < 0.3 ? ['**'] : shuffled(['MT', 'MN', 'ML', 'NM', 'TM', 'LM', 'MM'], random)
  // T is the creative slot (造景 or 街坊) during the day.
  const matches = (item: HomeStoryEntry, slot: string, i: number) =>
    slot === '*' || item.kind === slot || (i < 3 && slot === 'T' && item.kind === 'L')
  const patterns = days.flatMap(day => nights.map(night => day + night))
  const ranked = patterns.map(pattern => {
    const score = ordinary.filter((pool, i) => pool.some(item => matches(item, pattern[i], i))).length
    return { pattern, score }
  }).sort((a, b) => b.score - a.score)
  const chosen: HomeStoryEntry[] = []
  let best = Infinity
  for (const { pattern, score } of ranked) {
    if (score < ranked[0].score || best === 0) break
    const trial: HomeStoryEntry[] = []
    let penalty = 0
    for (const [i, pool] of ordinary.entries()) {
      if (!pool.length) continue
      const typed = pool.filter(item => matches(item, pattern[i], i))
      const cost = (item: HomeStoryEntry) => Number(recent.includes(item.id)) +
        4 * Number(trial.some(other => other.topic === item.topic)) +
        8 * Number(item.numbered && trial.filter(other => other.numbered).length >= 2)
      const options = typed.length ? typed : pool
      const pick = options.reduce((a, b) => cost(b) < cost(a) ? b : a)
      penalty += cost(pick)
      trial.push(pick)
    }
    if (penalty < best) {
      best = penalty
      chosen.splice(0, chosen.length, ...trial)
    }
  }
  for (const item of chosen) result[item.scene] = [item]
  const endings = pools[5]
  const ending = endings.find(item => !recent.includes(item.id)) ?? endings[0]
  if (ending) result.S = [ending]
  return result
}
