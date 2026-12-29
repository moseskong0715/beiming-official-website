import { describe, expect, it } from 'vitest'
import {
  parseHomeStory,
  selectCaptions,
} from './storyConfig'

const validStory = {
  schemaVersion: 1,
  enabled: true,
  edition: 'C',
  titles: { A: '北冥', B: '入巷', C: '同渡', D: '阡陌', E: '夜行', F: '归舟', S: '补桥' },
  entries: [
    { id: 'B01', scene: 'B', kind: 'M', topic: '融雪', text: '檐下怎么少了一层雪？方块光照达到12，雪层就会融。', numbered: true },
    { id: 'B02', scene: 'B', kind: 'N', topic: '指南', text: '进服前先看北冥指南里的对应章节。', numbered: false },
    { id: 'C01', scene: 'C', kind: 'T', topic: '渡口', text: '桥面先搭一跨，坐船从底下过一回。', numbered: false },
    { id: 'E01', scene: 'E', kind: 'M', topic: '月相', text: '方月也有阴晴圆缺。', numbered: false },
    { id: 'F01', scene: 'F', kind: 'L', topic: '归家', text: '那张床留给每次都说我就上线看一眼的人。', numbered: false },
    { id: 'S01', scene: 'S', kind: 'S', topic: '补桥', text: '桥通了，今晚只管坐船看月亮。', numbered: false },
  ],
  encounters: [],
}

describe('首页绘卷 storyConfig', () => {
  it('接受合法配置并收窄为只读模型', () => {
    const story = parseHomeStory(validStory)!
    expect(story.entries).toHaveLength(6)
    expect(story.entries[0]).toEqual(validStory.entries[0])
  })

  it('缺失、关闭或未知版本时返回空配置', () => {
    expect(parseHomeStory(undefined)).toBeNull()
    expect(parseHomeStory({ ...validStory, enabled: false })).toBeNull()
    expect(parseHomeStory({ ...validStory, schemaVersion: 2 })).toBeNull()
  })

  it('拒绝重复 ID、非法幕号、HTML 和 A 幕字幕', () => {
    expect(parseHomeStory({ ...validStory, entries: [...validStory.entries, { ...validStory.entries[0], id: 'B01' }] })).toBeNull()
    expect(parseHomeStory({ ...validStory, entries: [{ ...validStory.entries[0], scene: 'A' }] })).toBeNull()
    expect(parseHomeStory({ ...validStory, entries: [{ ...validStory.entries[0], text: '<script>alert(1)</script>' }] })).toBeNull()
  })

  it('同一 seed 选择稳定字幕，换 seed 才允许换结果', () => {
    const story = parseHomeStory(validStory)!

    const first = selectCaptions(story, 467)
    const second = selectCaptions(story, 467)
    const samples = Array.from({ length: 4096 }, (_, index) => selectCaptions(story, index + 1))

    expect(first).toEqual(second)
    expect(first.B).toHaveLength(1)
    expect(first.C).toHaveLength(1)
    expect(first.E).toHaveLength(1)
    expect(first.F).toHaveLength(1)
    expect(first.S).toHaveLength(1)
    expect(new Set(samples.map((selection) => selection.B[0]?.id))).toEqual(new Set(['B01', 'B02']))
  })

  it('接受公开响应中已隔离正确答案的 encounter 选项', () => {
    const publicStory = {
      ...validStory,
      encounters: [{
        id: 'sun-sign',
        mark: 'sun',
        title: '指路印',
        question: '手里该拿什么？',
        options: [{ id: 'sign', label: '告示牌' }, { id: 'trapdoor', label: '橡木活板门' }],
        wrongFeedback: '再想想。',
        correctFeedback: '答对了。',
        note: '把路写给后来的人。',
        seal: '指路',
        routeKeys: ['GUIDES'],
      }],
    }

    expect(parseHomeStory(publicStory)?.encounters[0]?.options).toEqual(publicStory.encounters[0].options)
  })
})
