import { describe, expect, it } from 'vitest'
import { readHomeConfig, readHomeStory } from './homeConfig'

const story = {
  schemaVersion: 1,
  enabled: true,
  edition: 'C',
  titles: { A: '北冥', B: '入巷', C: '同渡', D: '阡陌', E: '夜行', F: '归舟', S: '补桥' },
  entries: [],
  encounters: [],
}

describe('首页公开配置读取', () => {
  it('只从 HERO 区块读取已发布 story', () => {
    const config = readHomeConfig({
      homeConfigId: 'home-1',
      version: 7,
      sections: [
        { type: 'SERVER_ENTRY', story },
        { type: 'HERO', story },
      ],
      degraded: false,
    })

    expect(config?.homeConfigId).toBe('home-1')
    expect(config?.version).toBe(7)
    expect(readHomeStory(config)).toMatchObject({ edition: 'C' })
    expect(readHomeStory({ sections: [{ type: 'HERO', story }] })).toMatchObject({ edition: 'C' })
  })

  it('坏响应和关闭绘卷都安静降级', () => {
    expect(readHomeStory({ sections: [{ type: 'HERO', enabled: false, story }] })).toBeNull()
    expect(readHomeConfig(undefined)).toBeNull()
    expect(readHomeStory({ sections: [{ type: 'HERO', story: { ...story, enabled: false } }] })).toBeNull()
    expect(readHomeStory({ sections: [{ type: 'HERO', story: { ...story, schemaVersion: 99 } }] })).toBeNull()
  })
})
