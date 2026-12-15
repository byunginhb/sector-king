import type { SectorDetail } from '@/lib/sector-server'

interface StockSearchIntent {
  sectorId?: string
  listingChange?: { name: string; nameEn: string; formerName: string; date: string; sourceUrl: string }
}

// Targets selected from November 2026 Search Console page impressions.
export const stockSearchIntents: ReadonlyMap<string, StockSearchIntent> = new Map<string, StockSearchIntent>([
  ['000660.KS', { sectorId: 'hbm' }],
  ['010140.KS', { sectorId: 'korea_shipbuilding' }],
  ['ALB', { sectorId: 'lithium' }],
  ['079550.KS', {
    listingChange: {
      name: 'LIG디펜스앤에어로스페이스',
      nameEn: 'LIG Defense&Aerospace',
      formerName: 'LIG넥스원',
      date: '2026-04-14',
      sourceUrl: 'https://kind.krx.co.kr/external/2026/04/09/000841/20260409002002/68155.htm',
    },
  }],
])

export function getStockSectorComparison(
  sector: Pick<SectorDetail, 'id' | 'name' | 'date' | 'companies'> | null,
  ticker: string,
) {
  if (!sector?.date) return null

  // getSectorDetail supplies one snapshot date and market caps already converted to USD.
  const ranked = sector.companies.filter((company) => (company.marketCapUsd ?? 0) > 0)
  const stock = ranked.find((company) => company.ticker === ticker)
  if (!stock?.marketCapUsd || ranked.length < 2) return null

  const { marketCapUsd } = stock
  return {
    sectorId: sector.id,
    sectorName: sector.name,
    date: sector.date,
    rank: 1 + ranked.filter((company) => (company.marketCapUsd ?? 0) > marketCapUsd).length,
    rankedCount: ranked.length,
    trackedCount: sector.companies.length,
    peers: ranked.filter((company) => company.ticker !== ticker).slice(0, 3),
  }
}
