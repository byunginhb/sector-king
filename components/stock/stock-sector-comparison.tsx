import Link from 'next/link'
import type { getStockSectorComparison } from '@/lib/stock-search-intent'

export function StockSectorComparison({
  comparison,
}: {
  comparison: NonNullable<ReturnType<typeof getStockSectorComparison>>
}) {
  const { sectorId, sectorName, date, rank, rankedCount, trackedCount, peers } = comparison

  return (
    <section aria-labelledby="stock-sector-comparison" className="sk-card space-y-3 p-4 sm:p-5">
      <h2 id="stock-sector-comparison" className="text-base font-semibold text-foreground">
        {sectorName} 종목 비교
      </h2>
      <p className="text-sm text-foreground">
        시가총액 <strong>{rank}위</strong> / 시총 확인 {rankedCount}종목
      </p>
      <p className="text-xs text-muted-foreground">
        <time dateTime={date}>{date}</time> 기준 · 추적 {trackedCount}종목 · USD 환산
      </p>
      <ul aria-label={`${sectorName} 비교 종목`} className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
        {peers.map((peer) => (
          <li key={peer.ticker}>
            <Link href={`/stock/${peer.ticker}`} className="text-info hover:underline">
              {peer.nameKo || peer.name}
            </Link>
          </li>
        ))}
      </ul>
      <Link href={`/sectors/${sectorId}`} className="inline-block text-sm font-medium text-info hover:underline">
        {sectorName} 전체 종목·시가총액 보기
      </Link>
    </section>
  )
}
