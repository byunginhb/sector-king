import { and, gt, gte, inArray, lt } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { dailySnapshots } from '@/drizzle/schema'
import { getDb } from '@/lib/db'
import { createAdminClient } from '@/lib/supabase/admin'
import { dateBefore, getRecentEvidence, getResultDrivers } from '@/lib/weekly-match/evidence'
import { roundSchema } from '@/lib/weekly-match/validation'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const headers = { 'Cache-Control': 'no-store' }

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(id)) {
    return NextResponse.json({ success: false, error: '대진을 찾을 수 없습니다' }, { status: 404, headers })
  }

  try {
    const admin = createAdminClient()
    const [roundResult, settlementResult] = await Promise.all([
      admin.from('weekly_match_rounds').select('audit').eq('id', id).maybeSingle(),
      admin.from('weekly_match_settlements').select('version,audit,outcome,left_return,right_return,settled_at')
        .eq('round_id', id).order('version', { ascending: false }).limit(1).maybeSingle(),
    ])
    if (roundResult.error) throw new Error('ROUND_READ_FAILED')
    if (!roundResult.data) {
      return NextResponse.json({ success: false, error: '대진을 찾을 수 없습니다' }, { status: 404, headers })
    }
    const parsed = roundSchema.safeParse(roundResult.data.audit)
    if (!parsed.success || parsed.data.id !== id) {
      return NextResponse.json({ success: true, data: { recent: null, drivers: null, settlementVersion: null } }, { headers })
    }

    const round = parsed.data
    let recent: ReturnType<typeof getRecentEvidence> = null
    try {
      const { ticker, date, price, volume } = dailySnapshots
      const tickers = [...round.left.tickers, ...round.right.tickers].map(({ ticker }) => ticker)
      const snapshots = getDb().select({ ticker, date, price }).from(dailySnapshots)
        .where(and(inArray(ticker, tickers), gte(date, dateBefore(round.baseDate, 21)),
          lt(date, round.baseDate), gt(price, 0), gt(volume, 0))).all()
      recent = getRecentEvidence(round, snapshots)
    } catch {
      // Archived rounds may lack a complete market snapshot.
    }
    const drivers = getResultDrivers(round, settlementResult.error ? null : settlementResult.data)
    return NextResponse.json({ success: true, data: { recent, drivers, settlementVersion: drivers ? settlementResult.data?.version ?? null : null } }, { headers })
  } catch {
    return NextResponse.json({ success: false, error: '비교 근거를 불러올 수 없습니다' }, { status: 503, headers })
  }
}
