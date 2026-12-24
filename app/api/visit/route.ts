/**
 * POST /api/visit — 자체 방문 집계 수신 (components/visit-tracker.tsx 가 호출).
 *
 * 응답은 항상 204. 집계는 부가 기능이라 실패해도 사용자 흐름에 영향이 없어야 하고,
 * 어떤 요청이 걸러졌는지 외부에 알려줄 이유도 없다.
 *
 * 저장은 `record_visit` RPC 한 번 (service_role 전용). IP·UA 는 해시 계산에만 쓰고 버린다.
 */
import 'server-only'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  classifySource,
  isBotUserAgent,
  isLocalHost,
  kstDay,
  normalizePath,
  visitorHash,
} from '@/lib/visit-analytics'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const bodySchema = z.object({
  path: z.string().min(1).max(512),
  referrerHost: z.string().max(255).optional(),
  utmSource: z.string().max(100).optional(),
  utmMedium: z.string().max(100).optional(),
  gclid: z.boolean().optional(),
})

const NO_CONTENT = () => new Response(null, { status: 204 })

function hostOf(url: string | null): string {
  try {
    return url ? new URL(url).host : ''
  } catch {
    return ''
  }
}

export async function POST(req: Request) {
  try {
    const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
    const ua = req.headers.get('user-agent')
    const vercelEnv = process.env.VERCEL_ENV
    // 로컬 개발·프리뷰 배포·봇·타 사이트발 요청은 세지 않는다.
    if (isLocalHost(host) || (vercelEnv && vercelEnv !== 'production')) return NO_CONTENT()
    if (isBotUserAgent(ua)) return NO_CONTENT()
    if (hostOf(req.headers.get('origin')) !== host) return NO_CONTENT()

    const parsed = bodySchema.safeParse(await req.json())
    if (!parsed.success) return NO_CONTENT()
    const path = normalizePath(parsed.data.path)
    if (!path) return NO_CONTENT()

    // ponytail: 별도 salt 환경변수 대신 service_role 키를 HMAC 키로 쓴다. 키를 교체한 날은 방문자가 한 번 더 세질 수 있다.
    const secret = process.env.SUPABASE_SERVICE_ROLE
    if (!secret) return NO_CONTENT()
    const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim()
    const day = kstDay()

    const { error } = await createAdminClient().rpc('record_visit', {
      p_day: day,
      p_hash: visitorHash(day, ip, ua ?? '', secret),
      p_path: path,
      p_source: classifySource({ ...parsed.data, siteHost: host }),
    })
    if (error) console.error('[visit] record_visit 실패:', error.message)
  } catch (error) {
    console.error('[visit] 집계 실패:', error)
  }
  return NO_CONTENT()
}
