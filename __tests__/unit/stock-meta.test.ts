import { describe, expect, it } from 'vitest'
import { getKrwRate } from '@/lib/currency'
import { buildStockDescription } from '@/lib/stock-meta'
import type { StockServerFacts } from '@/lib/stock-server'
import type { SectorCompanyRow } from '@/lib/sector-server'
import { getStockSectorComparison, stockSearchIntents } from '@/lib/stock-search-intent'

const base = {
  name: 'AppLovin',
  nameKo: '앱러빈',
  date: '2026-10-02',
  priceChangePct: 1.5,
  week52HighUsd: null,
  week52LowUsd: null,
  sectors: [],
  industries: [],
} as unknown as StockServerFacts

describe('buildStockDescription', () => {
  it('US 종목은 달러로 주가·시총을 싣는다', () => {
    const d = buildStockDescription('앱러빈', { ...base, ticker: 'APP', priceUsd: 612.3, marketCapUsd: 2.07e11 })
    expect(d).toContain('주가 $612.30(+1.50%)')
    expect(d).toContain('시가총액 $207.00B')
    expect(d).toContain('2026-10-02 기준')
  })

  it('국내 종목은 원화로 표기한다 (USD 입력을 환산, raw 원값 아님)', () => {
    const d = buildStockDescription('삼성전자', { ...base, ticker: '005930.KS', priceUsd: 50, marketCapUsd: 3e11 })
    expect(d).toContain(`주가 ₩${Math.round(50 * getKrwRate()).toLocaleString()}`)
    expect(d).not.toContain('$')
  })

  it('수치가 없으면 숫자 문장을 생략한다', () => {
    const d = buildStockDescription('앱러빈', { ...base, ticker: 'APP', priceUsd: null, marketCapUsd: null })
    expect(d).not.toContain('주가 ')
    expect(d).not.toContain('기준')
  })

  it('변경상장 종목은 6자리 코드와 옛 회사명을 따로 표시한다', () => {
    const listing = stockSearchIntents.get('079550.KS')!.listingChange!
    const description = buildStockDescription(listing.name, {
      ...base, ticker: '079550.KS', priceUsd: 100, marketCapUsd: 9e9,
    }, { tickerLabel: '079550', detail: `이전 종목명은 ${listing.formerName}입니다.` })
    expect(description).toContain('LIG디펜스앤에어로스페이스(079550) 주가 ₩')
    expect(description).toContain('이전 종목명은 LIG넥스원입니다.')
    expect(description).not.toContain('079550.KS')
  })
})

describe('getStockSectorComparison', () => {
  const row = (ticker: string, marketCapUsd: number | null): SectorCompanyRow => ({
    ticker, marketCapUsd, name: ticker, nameKo: null,
    isKorean: ticker.endsWith('.KS'), priceUsd: null, priceChangePct: null,
  })
  const sector = {
    id: 'hbm', name: 'HBM', date: '2026-12-14',
    companies: [row('MU', 200), row('000660.KS', 100), row('005930.KS', 100), row('MISSING', null), row('ZERO', 0)],
  }

  it('이미 USD인 시총으로 공동 순위를 계산하고 시총 결측 종목을 제외한다', () => {
    const comparison = getStockSectorComparison(sector, '000660.KS')
    expect(comparison).toMatchObject({ rank: 2, rankedCount: 3, trackedCount: 5, date: '2026-12-14' })
    expect(comparison?.peers.map((peer) => peer.ticker)).toEqual(['MU', '005930.KS'])
  })

  it('날짜, 본인 시총 또는 비교 시총이 없으면 순위를 숨긴다', () => {
    expect(getStockSectorComparison(null, 'MU')).toBeNull()
    expect(getStockSectorComparison({ ...sector, date: null }, 'MU')).toBeNull()
    expect(getStockSectorComparison(sector, 'MISSING')).toBeNull()
    expect(getStockSectorComparison({ ...sector, companies: [row('MU', 200), row('ZERO', 0)] }, 'MU')).toBeNull()
  })
})
