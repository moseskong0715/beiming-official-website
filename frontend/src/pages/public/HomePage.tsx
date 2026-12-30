import { useEffect, useMemo, useRef, useState } from 'react'
import * as pub from '../../api/modules/public'
import { PublicNav } from '../../components/layout/PublicNav'
import { useRequest } from '../../hooks/useRequest'
import type { ServerStatusSummary } from '../../types/domain'
import { HomeStoryStage } from './homeStory/HomeStoryStage'
import { readHomeStory } from './homeStory/homeConfig'

export function HomePage() {
  const { data: homeData, run: loadHome } = useRequest<unknown>()
  const { data: serverData, run: loadServer } = useRequest<ServerStatusSummary>()
  const [copiedAddress, setCopiedAddress] = useState(false)
  const copyTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    void loadHome(() => pub.getHome())
    void loadServer(() => pub.getServerOverview())
    return () => window.clearTimeout(copyTimer.current)
  }, [loadHome, loadServer])

  // 配置只补充画卷内容，等待和失败都不切换页面。
  const story = useMemo(() => {
    if (!homeData || typeof homeData !== 'object') return null
    const envelope = homeData as { data?: unknown }
    return readHomeStory(envelope.data ?? homeData)
  }, [homeData])
  const lines = serverData?.lines?.filter((item) => item.address?.trim()) ?? []
  const address = (lines.find((item) => item.primary) ?? lines.find((item) => item.online) ?? lines[0])?.address?.trim()
  const copyStoryAddress = async () => {
    if (!address) return
    try {
      await navigator.clipboard.writeText(address)
      setCopiedAddress(true)
      window.clearTimeout(copyTimer.current)
      copyTimer.current = window.setTimeout(() => setCopiedAddress(false), 1800)
    } catch {
      window.prompt('复制服务器地址', address)
    }
  }

  return (
    <div className="paper-light bm-home">
      <a href="#main-content" className="skip-link">跳到主内容</a>
      <PublicNav />
      <main id="main-content" tabIndex={-1}>
        <HomeStoryStage story={story} server={serverData} address={address} copied={copiedAddress} onCopyAddress={copyStoryAddress} />
      </main>
    </div>
  )
}
