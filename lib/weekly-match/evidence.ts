import { calculateSettlement } from './settlement'
import { settleSchema, type RoundInput } from './validation'

type Snapshot = { ticker: string | null; date: string; price: number | null }
type SettlementRow = {
  audit: unknown
  outcome: string
  left_return: number | string | null
  right_return: number | string | null
  settled_at: string
}

export function dateBefore(date: string, days: number) {
  return new Date(Date.parse(date) - days * 86400_000).toISOString().slice(0, 10)
}

export function getRecentEvidence(round: RoundInput, rows: Snapshot[]) {
  const tickers = new Set([...round.left.tickers, ...round.right.tickers].map(({ ticker }) => ticker))
  const byDate = new Map<string, Map<string, number>>()
  const lowerBound = dateBefore(round.baseDate, 21)
  for (const { ticker, date, price } of rows) {
    if (!ticker || !tickers.has(ticker) || date < lowerBound || date >= round.baseDate ||
        price === null || !Number.isFinite(price) || price <= 0) continue
    const quotes = byDate.get(date) ?? new Map<string, number>()
    quotes.set(ticker, price)
    byDate.set(date, quotes)
  }
  const dates = [...byDate].filter(([, quotes]) => quotes.size === tickers.size)
    .map(([date]) => date).sort().reverse()
  const to = dates[0]
  if (!to || to < dateBefore(round.baseDate, 7)) return null
  const from = dates.find((date) => date <= dateBefore(to, 7))
  if (!from) return null
  const start = byDate.get(from)!
  const end = byDate.get(to)!
  const average = (quotes: RoundInput['left']['tickers']) => quotes.reduce(
    (sum, { ticker }) => sum + (end.get(ticker)! / start.get(ticker)! - 1) * 100, 0,
  ) / quotes.length
  const left = average(round.left.tickers)
  const right = average(round.right.tickers)
  return Number.isFinite(left) && Number.isFinite(right) ? { from, to, left, right } : null
}

export function getResultDrivers(round: RoundInput, row: SettlementRow | null) {
  if (!row || !['left', 'right', 'tie'].includes(row.outcome) ||
      row.left_return === null || row.right_return === null) return null
  const settlement = settleSchema.safeParse(row.audit)
  if (!settlement.success || settlement.data.roundId !== round.id) return null
  const settledAt = new Date(row.settled_at)
  if (!Number.isFinite(settledAt.getTime())) return null
  try {
    const result = calculateSettlement(round, settlement.data, settledAt)
    if (result.outcome !== row.outcome || result.leftReturn !== Number(row.left_return) ||
        result.rightReturn !== Number(row.right_return)) return null
  } catch {
    return null
  }
  const prices = new Map(settlement.data.prices.map(({ ticker, close }) => [ticker, close!]))
  // Equal weights make the largest absolute stock return the largest absolute contribution.
  const leader = (quotes: RoundInput['left']['tickers']) => quotes.map(({ ticker, name, close }) => ({
    name,
    return: (prices.get(ticker)! / close - 1) * 100,
  })).sort((a, b) => Math.abs(b.return) - Math.abs(a.return))[0]
  return { left: leader(round.left.tickers), right: leader(round.right.tickers) }
}
