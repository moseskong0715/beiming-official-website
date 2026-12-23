// @vitest-environment node
/**
 * 标题里的 emoji 换图标：认得的换掉、认不得的保留、标题文字不许被吃掉。
 */
import { describe, it, expect } from 'vitest'
import { splitGuideTitle } from './guideTitle'

describe('splitGuideTitle', () => {
  it('把认得的 emoji 抽成图标，标题文字去掉 emoji 后不留空档', () => {
    expect(splitGuideTitle('🌊 北冥服务器准则')).toEqual({ marks: ['waves'], text: '北冥服务器准则' })
    expect(splitGuideTitle('🎮 服务器地址查询')).toEqual({ marks: ['gamepad'], text: '服务器地址查询' })
    expect(splitGuideTitle('🚀 如何使用多线程下载器')).toEqual({
      marks: ['rocket'],
      text: '如何使用多线程下载器',
    })
  })

  it('同一个符号写两遍只留一个图标，中间的正文完全不受影响', () => {
    expect(splitGuideTitle('🌟 生电服审核流程 🌟')).toEqual({
      marks: ['sparkles'],
      text: '生电服审核流程',
    })
  })

  it('没有 emoji 的标题原样返回，不做任何改写', () => {
    const plain = 'Java 发行版对比及 Minecraft 客户端适用性'
    expect(splitGuideTitle(plain)).toEqual({ marks: [], text: plain })
  })

  it('认不出的 emoji 保留 —— 宁可留着，也不能把作者写的信息吞掉', () => {
    expect(splitGuideTitle('🧪 实验服怎么进')).toEqual({ marks: [], text: '🧪 实验服怎么进' })
  })
})
