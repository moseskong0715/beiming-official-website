import { parseHomeStory, type HomeStory } from './storyConfig'

export type HomeStorySection = {
  sectionId?: string
  type?: string
  title?: string
  subtitle?: string
  enabled?: boolean
  story?: HomeStory
}

export type HomeConfigView = {
  homeConfigId?: string
  version?: number
  sections?: HomeStorySection[]
  degraded?: boolean
  degradeReasons?: string[]
  publishedAt?: string
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export function readHomeStory(data: unknown): HomeStory | null {
  if (!isRecord(data)) return null
  const sections = data.sections
  if (!Array.isArray(sections)) return null
  const hero = sections.find((section): section is Record<string, unknown> =>
    isRecord(section) && section.type === 'HERO' && section.enabled !== false,
  )
  if (!hero) return null
  return parseStory(hero.story) ?? null
}

export function readHomeConfig(data: unknown): HomeConfigView | null {
  if (!isRecord(data)) return null
  const sections = Array.isArray(data.sections)
    ? data.sections.filter(isRecord).map((section) => ({
        sectionId: typeof section.sectionId === 'string' ? section.sectionId : undefined,
        type: typeof section.type === 'string' ? section.type : undefined,
        title: typeof section.title === 'string' ? section.title : undefined,
        subtitle: typeof section.subtitle === 'string' ? section.subtitle : undefined,
        enabled: section.enabled !== false,
        story: parseStory(section.story),
      }))
    : []
  return {
    homeConfigId: typeof data.homeConfigId === 'string' ? data.homeConfigId : undefined,
    version: typeof data.version === 'number' ? data.version : undefined,
    sections,
    degraded: data.degraded === true,
    degradeReasons: Array.isArray(data.degradeReasons)
      ? data.degradeReasons.filter((reason): reason is string => typeof reason === 'string')
      : [],
    publishedAt: typeof data.publishedAt === 'string' ? data.publishedAt : undefined,
  }
}

function parseStory(value: unknown): HomeStory | undefined {
  return parseHomeStory(value) ?? undefined
}
