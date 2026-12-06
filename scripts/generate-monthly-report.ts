/**
 * 월간(/주간) 마켓 리포트 생성기 — #16.
 *
 * 파이프라인: SQLite 집계(결정론) → baseline 산문 → LLM 산문 override(옵션) →
 *   newsReportInputSchema 검증 → 파일 출력 또는 /api/news/ingest POST(멱등).
 *
 * 사용:
 *   pnpm tsx scripts/generate-monthly-report.ts --month=2026-06
 *   pnpm tsx scripts/generate-monthly-report.ts --month=2026-06 --no-llm
 *   pnpm tsx scripts/generate-monthly-report.ts --month=2026-06 --ingest [--publish]
 *
 * 플래그:
 *   --month=YYYY-MM   대상 월(필수, --start/--end 없을 때)
 *   --start=YYYY-MM-DD --end=YYYY-MM-DD   기간 직접 지정(주간 확장용)
 *   --db=path         SQLite 경로(기본 data/hegemony.db)
 *   --out=path        JSON 출력 경로(기본 _workspace/13_monthly_report/output/<reportDate>.json)
 *   --no-llm          LLM 산문 건너뛰고 결정론 baseline만
 *   --ingest          /api/news/ingest 로 POST (기본은 파일 출력만)
 *   --publish         status=published 로 발행(기본 draft)
 *
 * 환경변수:
 *   OPENROUTER_API_KEY   (선택, 없으면 결정론 baseline 산문으로 폴백)
 *   OPENROUTER_MODEL     (선택, 기본 anthropic/claude-sonnet-5)
 *   --ingest 시: NEWS_INGEST_API_KEY (필수) · INGEST_URL 또는 NEXT_PUBLIC_SITE_URL (기본 localhost:3000)
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { aggregateMonthly } from '../lib/reports/aggregate'
import { buildBaseline, buildMeta } from '../lib/reports/baseline'
import { generateProse, applyProse } from '../lib/reports/prose'
import { newsReportInputSchema } from '../lib/news/schema'

function parseArgs(argv: string[]): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {}
  for (const a of argv) {
    if (!a.startsWith('--')) continue
    const [k, v] = a.slice(2).split('=')
    out[k] = v === undefined ? true : v
  }
  return out
}

/** 월 문자열(YYYY-MM)로 [초일, 말일] 계산. */
function monthBounds(month: string): { start: string; end: string } {
  if (!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error(`잘못된 --month: ${month} (YYYY-MM 형식이어야 함)`)
  }
  const [y, m] = month.split('-').map(Number)
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const pad = (n: number) => String(n).padStart(2, '0')
  return { start: `${y}-${pad(m)}-01`, end: `${y}-${pad(m)}-${pad(lastDay)}` }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.supabase) throw new Error('리포트 적재는 --ingest를 사용하세요.')
  if (args.publish && (typeof args.month !== 'string' || args.start || args.end)) {
    throw new Error('월간 리포트를 발행하려면 --month=YYYY-MM을 사용하세요.')
  }

  let start: string
  let end: string
  if (typeof args.start === 'string' && typeof args.end === 'string') {
    start = args.start
    end = args.end
  } else if (typeof args.month === 'string') {
    ;({ start, end } = monthBounds(args.month))
  } else {
    console.error('사용법: --month=YYYY-MM (또는 --start=YYYY-MM-DD --end=YYYY-MM-DD)')
    process.exit(1)
    return
  }
  const reportDate = end
  const publishingMonth = Boolean(args.publish)
  const todayKst = new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10)
  if (publishingMonth && end >= todayKst) {
    throw new Error('종료되지 않은 월의 리포트는 발행할 수 없습니다.')
  }

  const dbPath = resolve(
    typeof args.db === 'string' ? args.db : 'data/hegemony.db'
  )

  console.log(`[report] 집계 ${start} ~ ${end} (db=${dbPath})`)
  const facts = aggregateMonthly(dbPath, start, end)
  const day = 86_400_000
  if (publishingMonth && (
    facts.tradingDays < 15 || !facts.firstSnapshotDate || !facts.lastSnapshotDate ||
    Date.parse(facts.firstSnapshotDate) - Date.parse(start) > 6 * day ||
    Date.parse(end) - Date.parse(facts.lastSnapshotDate) > 5 * day ||
    facts.marketFirstUsd <= 0 || facts.marketLastUsd <= 0
  )) {
    throw new Error(`월간 시장 데이터 부족: 거래일 ${facts.tradingDays}일, ${facts.firstSnapshotDate ?? '-'} ~ ${facts.lastSnapshotDate ?? '-'}`)
  }
  console.log(
    `[report] 거래일 ${facts.tradingDays}, 시장 ${facts.marketPct.toFixed(2)}%, ` +
      `유입 top=${facts.inflows[0]?.name ?? '-'}, 유출 top=${facts.outflows[0]?.name ?? '-'}, ` +
      `상승/하락 ${facts.breadthUp}/${facts.breadthDown}, KR ${facts.krStocks.length}`
  )

  const meta = buildMeta(facts, reportDate)
  meta.status = args.publish ? 'published' : 'draft'

  const baseline = buildBaseline(facts, meta)

  let report = baseline
  if (!args['no-llm']) {
    const prose = await generateProse(facts, baseline)
    report = applyProse(baseline, prose)
    console.log(`[report] LLM 산문: ${prose ? '적용됨' : '폴백(baseline)'}`)
  } else {
    console.log('[report] --no-llm: 결정론 baseline 사용')
  }

  // 검증 (.strict — 미지 키 0). 실패 시 상세 로그 후 종료.
  const parsed = newsReportInputSchema.safeParse(report)
  if (!parsed.success) {
    console.error('[report] 스키마 검증 실패:')
    for (const i of parsed.error.issues) {
      console.error(`  · ${i.path.join('.')}: ${i.message}`)
    }
    process.exit(1)
    return
  }
  const valid = parsed.data

  if (args.ingest) {
    const key = process.env.NEWS_INGEST_API_KEY
    if (!key) {
      console.error('[report] --ingest 에는 NEWS_INGEST_API_KEY 필요')
      process.exit(1)
      return
    }
    const base =
      process.env.INGEST_URL ??
      process.env.NEXT_PUBLIC_SITE_URL ??
      'http://localhost:3000'
    const newsUrl = `${base.replace(/\/$/, '')}/api/news`
    const url = `${newsUrl}/ingest`
    console.log(`[report] POST ${url} (status=${valid.status})`)
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(valid),
    })
    const json = (await res.json()) as {
      success: boolean
      data?: { id: string; action: string; status: string }
      error?: string
    }
    if (!res.ok || !json.success) {
      console.error(`[report] ingest 실패 (${res.status}):`, json.error ?? json)
      process.exit(1)
      return
    }
    console.log(
      `[report] ingest 성공: id=${json.data?.id} action=${json.data?.action}`
    )
    if (args.publish) {
      if (json.data?.action === 'skipped' && json.data.status === 'archived') {
        console.log('[report] 보관 처리된 리포트의 상태를 유지합니다.')
        return
      }
      if (!json.data?.id || json.data.status !== 'published') {
        throw new Error('발행 상태를 확인할 수 없습니다.')
      }
      const detail = await fetch(`${newsUrl}/${encodeURIComponent(json.data.id)}`)
      const published = await detail.json() as { success: boolean; data?: { status: string; reportDate: string } }
      if (!detail.ok || !published.success || published.data?.status !== 'published' || published.data.reportDate !== reportDate) {
        throw new Error('공개 API에서 발행된 리포트를 확인할 수 없습니다.')
      }
      console.log(`[report] 공개 상세 확인: ${reportDate}`)
    }
  } else {
    const outPath = resolve(
      typeof args.out === 'string'
        ? args.out
        : `_workspace/13_monthly_report/output/${reportDate}.json`
    )
    mkdirSync(dirname(outPath), { recursive: true })
    writeFileSync(outPath, JSON.stringify(valid, null, 2), 'utf8')
    console.log(`[report] 파일 출력: ${outPath}`)
    console.log('[report] (발행하려면 --ingest [--publish] 추가)')
  }
}

main().catch((err) => {
  console.error('[report] 치명적 오류:', err)
  process.exit(1)
})
