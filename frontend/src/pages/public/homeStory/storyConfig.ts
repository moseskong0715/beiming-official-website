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
      !text(entry.id) || ids.has(entry.id) ||
      !isStoryScene(entry.scene) || !isStoryKind(entry.kind) ||
      entry.scene === 'S' && entry.kind !== 'S' ||
      !text(entry.topic) || !text(entry.text) || entry.text.length > MAX_TEXT_LENGTH ||
      typeof entry.numbered !== 'boolean'
    ) return null
    ids.add(entry.id)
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

export function selectCaptions(story: HomeStory, seed: number): SelectedCaptions {
  const random = seededRandom(seed)
  const result = Object.fromEntries(STORY_SCENES.map((scene) => [scene, [] as HomeStoryEntry[]])) as SelectedCaptions
  for (const scene of STORY_SCENES) {
    const candidates = story.entries.filter((entry) => entry.scene === scene)
    result[scene] = shuffled(candidates, random).slice(0, 1)
  }
  return result
}
