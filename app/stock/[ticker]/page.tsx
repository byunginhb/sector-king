import { cache } from 'react'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { getStockFacts, isValidTicker } from '@/lib/stock-server'
import { StockDetailPage } from '@/components/stock/stock-detail-page'
import { StockJsonLd } from '@/components/json-ld'
import { StockSeoFacts } from '@/components/seo/stock-seo-facts'
import { buildStockDescription } from '@/lib/stock-meta'
import { getSectorDetail } from '@/lib/sector-server'
import { getStockSectorComparison, stockSearchIntents } from '@/lib/stock-search-intent'
import { StockSectorComparison } from '@/components/stock/stock-sector-comparison'

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || 'https://sector-king.com'

export const revalidate = 3600 // 1시간 캐시 (company API와 동일)

const getStockPage = cache(async (ticker: string) => {
  const intent = stockSearchIntents.get(ticker)
  const [summary, sector] = await Promise.all([
    getStockFacts(ticker),
    intent?.sectorId ? getSectorDetail(intent.sectorId) : null,
  ])
  if (!summary) return null

  const listingChange = intent?.listingChange
  const tickerLabel = intent ? ticker.replace(/\.(KS|KQ)$/, '') : ticker
  const comparison = getStockSectorComparison(sector, ticker)

  return { summary, intent, listingChange, tickerLabel, comparison }
})

export async function generateMetadata({
  params,
}: {
  params: Promise<{ ticker: string }>
}): Promise<Metadata> {
  const { ticker } = await params

  if (!isValidTicker(ticker)) {
    return { title: '종목 없음' }
  }

  const page = await getStockPage(ticker)
  if (!page) {
    return { title: '종목 없음' }
  }

  const { summary, intent, listingChange, tickerLabel, comparison } = page
  const displayName = listingChange?.name ?? (summary.nameKo || summary.name)
  // 브랜드는 루트 layout 의 template('%s | Sector King')이 붙인다 — 여기서 또 붙이면 두 번 나온다.
  // Search Console 실측: 종목 페이지 노출의 대부분이 "{종목} 주가"·"{종목} 시총" 검색어인데
  // 제목에 "주가"가 없었다(순위 9~12위, CTR 0%대). 검색어를 제목에, 실제 수치를 설명에 싣는다.
  const title = `${displayName}(${tickerLabel}) 주가·시가총액${
    comparison ? `·${comparison.sectorName} 종목 비교` : intent ? '' : '·섹터 순위'
  }`
  const detail = listingChange
    ? `이전 종목명은 ${listingChange.formerName}입니다. 한국거래소 변경상장 공시와 주가 차트를 확인하세요.`
    : comparison
      ? `${comparison.sectorName} 추적 종목 내 시가총액 순위와 비교 종목을 확인하세요.`
      : undefined
  const description = buildStockDescription(displayName, summary, { tickerLabel, detail })
  const url = `${BASE_URL}/stock/${summary.ticker}`

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      title,
      description,
      url,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  }
}

export default async function StockPage({
  params,
}: {
  params: Promise<{ ticker: string }>
}) {
  const { ticker } = await params

  if (!isValidTicker(ticker)) {
    notFound()
  }

  const page = await getStockPage(ticker)
  if (!page) {
    notFound()
  }
  const { summary, listingChange, tickerLabel, comparison } = page

  return (
    <>
      <StockJsonLd
        ticker={summary.ticker}
        name={listingChange?.nameEn ?? summary.name}
        nameKo={listingChange?.name ?? summary.nameKo}
        marketCapUsd={summary.marketCapUsd}
      />
      {/* 페이지 전체를 Suspense로 감싸면 초기 본문이 스트리밍용 hidden 노드에 들어간다. */}
      <StockDetailPage
        ticker={summary.ticker}
        tickerLabel={tickerLabel}
        initialName={summary.name}
        initialNameKo={summary.nameKo}
        listingName={listingChange && { name: listingChange.name, nameEn: listingChange.nameEn }}
        listingNotice={listingChange && (
          <p className="mt-1 text-sm text-muted-foreground">
            이전 종목명 {listingChange.formerName} · <time dateTime={listingChange.date}>{listingChange.date}</time>{' '}
            <a href={listingChange.sourceUrl} className="text-info hover:underline">한국거래소 변경상장 공시</a>
          </p>
        )}
        sectorComparison={comparison && <StockSectorComparison comparison={comparison} />}
      >
        <StockSeoFacts
          facts={listingChange ? { ...summary, nameKo: listingChange.name } : summary}
          tickerLabel={tickerLabel}
        />
      </StockDetailPage>
    </>
  )
}
