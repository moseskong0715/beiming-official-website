import { describe, expect, it } from 'vitest'
import { parseHomeStory, selectCaptions, STORY_SCENES } from './storyConfig'

const entry = (id: string, scene: string, kind: string, topic: string, text: string) => ({ id, scene, kind, topic, text, numbered: /\d/.test(text) })

function fullStory() {
  return {
    schemaVersion: 1,
    enabled: true,
    edition: 'C',
    titles: { A: '北冥', B: '入巷', C: '同渡', D: '阡陌', E: '夜行', F: '归舟', S: '补桥' },
    entries: [
      entry('B01', 'B', 'M', '亮度', '方块光照达到12，雪层就会融。'),
      entry('B02', 'B', 'N', '初来', '刚到服务器，先认认指南里的世界和入口。'),
      entry('B03', 'B', 'T', '檐雪', '灵魂灯笼不融雪，给檐前留一层白。'),
      entry('B04', 'B', 'L', '白昼', '太阳升起来时，巷口多了一行脚印。'),
      entry('C01', 'C', 'M', '七格', '平地上，水从水源向外流7格。'),
      entry('C02', 'C', 'N', '世界名', '坐标前写上世界名，再约人去海边。'),
      entry('C03', 'C', 'T', '岸灯', '给屋顶换一格彩色陶瓦，回船时好认。'),
      entry('C04', 'C', 'L', '多停一站', '船头一拐，今天多停了一站。'),
      entry('D01', 'D', 'M', '八十格', '九乘九里，扣掉水源那格，最多80格耕地。'),
      entry('D02', 'D', 'N', '活动', '先看日历，再去活动页核对集合时间。'),
      entry('D03', 'D', 'T', '退一格', '院墙往院里收一格，小路就能并肩走。'),
      entry('D04', 'D', 'L', '井边', '井边留出一人站的位置，打水时就不挤。'),
      entry('E01', 'E', 'M', '蓝火', '灵魂灯笼发光等级10，比普通灯笼暗。'),
      entry('E02', 'E', 'N', '日历', '今晚有没有活动，先看看日历上的日期。'),
      entry('E03', 'E', 'T', '标路', '岔路口添块牌子，夜里回来更好认。'),
      entry('E04', 'E', 'L', '末班车', '末班矿车退回站台，山路上有人正往这边跑。'),
      entry('F01', 'F', 'M', '地图', '记下回家的坐标和世界名，再安心远行。'),
      entry('F02', 'F', 'N', '指南', '启动器卡住时，先核对指南里的游戏版本。'),
      entry('F03', 'F', 'T', '巷口灯', '把巷口那盏灯点亮，回来晚的人就不迷路。'),
      entry('F04', 'F', 'L', '留床', '屋里多了一张床，留给总说只看一眼的人。'),
      entry('S01', 'S', 'S', '领羊', '桥接上了。头一个过桥的，是那只总引不过来的羊。'),
      entry('S02', 'S', 'S', '补桥', '还差一块时，大家都等着最后一块方石。'),
      entry('S03', 'S', 'S', '相借', '如今隔着桥喊一声，借把斧子就听得见。'),
    ],
    encounters: [{
      id: 'sun-sign', mark: 'sun', title: '指路印', question: '朋友初来北冥，想在巷口写下去石桥的路。手里该拿什么？',
      wrongFeedback: '找一块能写字的木板。', correctFeedback: '落款的地方，还够画一条小鱼。', note: '告示牌能把路写给后来的人。', seal: '指路', routeKeys: ['GUIDES', 'MAP'],
      options: [{ id: 'sign', label: '告示牌', correct: true }, { id: 'trapdoor', label: '橡木活板门', correct: false }],
    }],
  }
}

describe('parseHomeStory', () => {
  it('拒绝重复、HTML、A 幕字幕和夹带补桥句的普通幕', () => {
    const story = fullStory()
    const first = story.entries[0]
    for (const entries of [[first, first], [{ ...first, text: '<b>字</b>' }], [{ ...first, scene: 'A' }], [{ ...first, kind: 'S' }]]) {
      expect(parseHomeStory({ ...story, entries })).toBeNull()
    }
  })

  it('接受已剥离判题信息的公开选项，不补答案', () => {
    const story = fullStory()
    const options = story.encounters[0].options.map(({ id, label }) => ({ id, label }))
    expect(parseHomeStory({ ...story, encounters: [{ ...story.encounters[0], options }] })?.encounters[0].options).toEqual(options)
  })
  it('保留有效的六幕 C 版绘卷', () => {
    const result = parseHomeStory(fullStory())
    expect(result?.titles.A).toBe('北冥')
    expect(result?.entries.map((item) => item.scene)).toEqual(['B', 'B', 'B', 'B', 'C', 'C', 'C', 'C', 'D', 'D', 'D', 'D', 'E', 'E', 'E', 'E', 'F', 'F', 'F', 'F', 'S', 'S', 'S'])
    expect(result?.encounters).toHaveLength(1)
  })

  it('忽略字段或内容不完整的配置', () => {
    expect(parseHomeStory({ schemaVersion: 1, enabled: false })).toBeNull()
    expect(parseHomeStory({ ...fullStory(), schemaVersion: 2 })).toBeNull()
  })
})

describe('selectCaptions', () => {
  it('归舟没有机制类时，叩关的提示、造景和小景也可抽到', () => {
    const story = parseHomeStory(fullStory())!
    story.entries = story.entries.filter(item => item.scene !== 'F' || item.kind === 'L')
    const kinds = new Set(Array.from({ length: 160 }, (_, i) => selectCaptions(story, i + 1).E[0].kind))
    expect(kinds).toEqual(new Set(['M', 'N', 'T', 'L']))
  })
  it('按日夜组合抽签，优先避开刚读过的同幕和重复题材，池空不跨幕', () => {
    const story = parseHomeStory(fullStory())!
    for (let seed = 1; seed <= 60; seed++) {
      const set = selectCaptions(story, seed, ['B01', 'B02'])
      const day = [set.B[0], set.C[0], set.D[0]]
      const night = [set.E[0], set.F[0]]
      expect(day.map(item => item.kind)).toEqual(expect.arrayContaining(['M', 'N']))
      expect(day.some(item => ['T', 'L'].includes(item.kind))).toBe(true)
      expect(night.some(item => item.kind === 'M')).toBe(true)
      expect([...day, ...night].filter(item => item.numbered).length).toBeLessThanOrEqual(2)
      expect(['B01', 'B02']).not.toContain(set.B[0].id)
    }
    const sparse = selectCaptions({ ...story, entries: story.entries.slice(0, 1) }, 1, ['B01'])
    expect(sparse.B[0].id).toBe('B01')
    expect(sparse.C).toEqual([])
  })

  it('普通幕不提前泄漏与补桥重复的正文，所有可替代的归舟句仍可抽到', () => {
    const story = parseHomeStory(fullStory())!
    story.entries.push({ ...story.entries.find(item => item.scene === 'S')!, scene: 'F', id: 'F99', kind: 'L' })
    const ids = new Set(Array.from({ length: 160 }, (_, i) => selectCaptions(story, i + 1).F[0].id))
    expect(ids).toEqual(new Set(['F01', 'F02', 'F03', 'F04']))
  })
  it('A 幕始终静默，B–F 每幕稳定选一条不同类型字幕，补桥彩蛋单独保留', () => {
    const story = parseHomeStory(fullStory())
    expect(story).not.toBeNull()
    if (!story) return
    const first = selectCaptions(story, 0x1234)
    expect(first).not.toHaveProperty('A')
    expect(first.S).toHaveLength(1)
    for (const scene of STORY_SCENES) {
      expect(first[scene]).toHaveLength(1)
      expect(first[scene][0].scene).toBe(scene)
      expect(first[scene][0].id).toBe(selectCaptions(story, 0x1234)[scene][0].id)
      expect(selectCaptions(story, 0x5678)[scene]).toHaveLength(1)
    }
  })
})
