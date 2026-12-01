import { describe, expect, it } from 'vitest'
import { getRecentEvidence, getResultDrivers } from '@/lib/weekly-match/evidence'
import type { RoundInput } from '@/lib/weekly-match/validation'

const source = 'https://query1.finance.yahoo.com/'
const quotes = ['000001.KS', '000002.KS', '000003.KS'].map((ticker) => ({
  ticker, name: ticker, close: 100, priceDate: '2026-11-27', volume: 100, source,
  retrievedAt: '2026-11-27T09:05:00Z',
}))
const round: RoundInput = {
  id: 'kr-auto-2026-11-30', title: '은행 vs 조선', baseDate: '2026-11-27', endDate: '2026-12-04',
  opensAt: '2026-11-27T10:00:00Z', closesAt: '2026-11-30T00:00:00Z', endsAt: '2026-12-04T09:00:00Z',
  calendarSource: 'https://global.krx.co.kr/', calendarVerifiedAt: '2026-11-27T09:00:00Z',
  left: { id: 'bank', name: '은행', tickers: quotes.slice(0, 2) },
  right: { id: 'ship', name: '조선', tickers: quotes.slice(2) },
}
const snapshots = (date: string, prices: number[]) => prices.map((price, i) => ({ ticker: quotes[i].ticker, date, price }))

describe('weekly match comparison evidence', () => {
  it('uses the same pre-base start and end snapshot dates for every stock', () => {
    const evidence = getRecentEvidence(round, [
      ...snapshots('2026-11-19', [100, 200, 100]),
      ...snapshots('2026-11-26', [110, 240, 90]),
      ...snapshots('2026-11-27', [300, 300, 300]),
    ])
    expect(evidence).toMatchObject({ from: '2026-11-19', to: '2026-11-26' })
    expect(evidence?.left).toBeCloseTo(15)
    expect(evidence?.right).toBeCloseTo(-10)
  })

  it('withholds evidence if a shared pair is missing or stale', () => {
    expect(getRecentEvidence(round, [...snapshots('2026-11-19', [1, 2]), ...snapshots('2026-11-26', [2, 2, 2])])).toBeNull()
    expect(getRecentEvidence(round, [...snapshots('2026-11-11', [1, 2, 3]), ...snapshots('2026-11-18', [2, 2, 2])])).toBeNull()
  })

  it('selects the largest signed move by absolute impact only if the audited result matches', () => {
    const row = {
      audit: { operation: 'settle', roundId: round.id, prices: quotes.map(({ ticker }, i) => ({
        ticker, close: [110, 75, 95][i], volume: 100, source, priceDate: round.endDate,
        retrievedAt: '2026-12-04T09:05:00Z', corporateAction: false,
      })) },
      outcome: 'right', left_return: -7.5, right_return: -5, settled_at: '2026-12-04T09:10:00Z',
    }
    const drivers = getResultDrivers(round, row)
    expect(drivers?.left).toEqual({ name: '000002.KS', return: -25 })
    expect(drivers?.right.name).toBe('000003.KS')
    expect(drivers?.right.return).toBeCloseTo(-5)
    expect(getResultDrivers(round, { ...row, outcome: 'void' })).toBeNull()
    expect(getResultDrivers(round, { ...row, left_return: -8 })).toBeNull()
    expect(getResultDrivers(round, {
      ...row, audit: { ...row.audit, prices: row.audit.prices.slice(1) },
    })).toBeNull()
  })
})
