import { getStockSummary } from '@/lib/stock-server'
import { stockSearchIntents } from '@/lib/stock-search-intent'
import { formatMarketCap } from '@/lib/format'
import { renderOgImage, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og-image'

export const runtime = 'nodejs'
export const alt = 'Sector King — 종목명과 티커, 시가총액'
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export default async function OgImage({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = await params
  const summary = await getStockSummary(ticker)
  if (!summary)
    return renderOgImage({ title: '종목 분석', subtitle: '한국·미국 주식의 시가총액과 섹터 순위' })

  const listingChange = stockSearchIntents.get(ticker)?.listingChange
  const hasMarketCap = summary.marketCapUsd != null && summary.marketCapUsd > 0
  return renderOgImage({
    eyebrow: summary.ticker,
    title: listingChange?.name ?? (summary.nameKo || summary.name),
    subtitle: hasMarketCap
      ? `시가총액 ${formatMarketCap(summary.marketCapUsd, 'KRW')}`
      : '주가와 섹터 순위',
    tags: hasMarketCap && summary.date ? [`${summary.date} 기준`] : [],
  })
}
