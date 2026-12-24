/**
 * 자체 방문 집계 — 순수 함수 모음 (GA4 와 별개로 Supabase 일별 테이블에 쌓는다).
 *
 * 저장되는 것은 집계 숫자뿐이다. IP·UA 원문, 쿼리 문자열, referrer URL 은 저장하지 않는다.
 * 방문자는 `visitorHash` (날짜가 바뀌면 값도 바뀌는 HMAC) 로만 구분하고,
 * 그 해시도 DB 에서 하루가 지나면 지운다 (`record_visit` 함수).
 *
 * 테이블·조회 SQL: supabase/migrations/20261224033822_visit_analytics.sql
 */
import { createHmac } from 'node:crypto'

export type VisitSource = 'search' | 'direct' | 'referral' | 'ad'

/** Asia/Seoul 기준 YYYY-MM-DD. KST 는 서머타임이 없어 +9h 고정으로 충분하다. */
export function kstDay(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 3600_000).toISOString().slice(0, 10)
}

// 값이 곧 id 인 동적 라우트. app/ 의 [ticker]·[sectorId]·[id] 와 맞춘다.
const ID_PARENTS = new Set(['stock', 'sectors', 'news', 'analysts'])
// 동적 라우트 바로 아래의 정적 파일 (id 가 아님).
const STATIC_CHILDREN = new Set(['rss.xml'])
const ID_LIKE = /^(\d+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i
const SAFE_SEGMENT = /^[A-Za-z0-9._-]{1,64}$/

/**
 * 쿼리·해시 제거, 동적 id 는 `:id` 로 묶는다. 집계에서 뺄 경로(/admin, /api, 비정상 입력)는 null.
 * `/[industryId]/...` 의 industryId 는 9개뿐인 분류값이라 그대로 둔다.
 */
export function normalizePath(raw: string): string | null {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.length > 512) return null
  const segments = raw.split(/[?#]/)[0].split('/').filter(Boolean)
  if (segments.length > 6) return null
  if (segments[0] === 'admin' || segments[0] === 'api') return null
  const out = segments.map((seg, i) => {
    if (i > 0 && ID_PARENTS.has(segments[i - 1]) && !STATIC_CHILDREN.has(seg)) return ':id'
    // 숫자·UUID, 그리고 인코딩된 한글처럼 경로 조각으로 보기 어려운 값은 전부 :id.
    if (ID_LIKE.test(seg) || !SAFE_SEGMENT.test(seg)) return ':id'
    return seg.toLowerCase()
  })
  return '/' + out.join('/')
}

const AD_MEDIUM = /^(cpc|ppc|ads?|paid[a-z_-]*)$/i
const SEARCH_HOST =
  /(^|\.)(google\.[a-z.]{2,6}|search\.naver\.com|search\.daum\.net|bing\.com|search\.yahoo\.com|search\.yahoo\.co\.jp|duckduckgo\.com|baidu\.com|yandex\.[a-z]{2,3}|search\.zum\.com|ecosia\.org|search\.brave\.com)$/i

function bareHost(host: string | null | undefined): string {
  return (host ?? '').trim().toLowerCase().replace(/:\d+$/, '').replace(/^www\./, '')
}

export interface SourceInput {
  /** referrer 의 호스트만 (URL 전체 아님). */
  referrerHost?: string | null
  utmSource?: string | null
  utmMedium?: string | null
  gclid?: boolean
  /** 우리 사이트 호스트 — 내부 이동은 유입으로 치지 않는다. */
  siteHost?: string | null
}

export function classifySource(input: SourceInput): VisitSource {
  const medium = (input.utmMedium ?? '').trim()
  if (input.gclid || AD_MEDIUM.test(medium)) return 'ad'
  const ref = bareHost(input.referrerHost)
  const external = ref !== '' && ref !== bareHost(input.siteHost)
  if ((external && SEARCH_HOST.test(ref)) || /^organic$/i.test(medium)) return 'search'
  if (external || (input.utmSource ?? '').trim() !== '') return 'referral'
  return 'direct'
}

const BOT_UA =
  /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|monitor|pingdom|uptime|curl|wget|python|axios|node-fetch|undici|go-http|okhttp|java\/|scrapy|httpclient|facebookexternalhit|phantomjs|puppeteer|playwright|selenium/i

export function isBotUserAgent(ua: string | null | undefined): boolean {
  return !ua || ua.length < 20 || BOT_UA.test(ua)
}

export function isLocalHost(host: string | null | undefined): boolean {
  const h = (host ?? '').toLowerCase().replace(/:\d+$/, '')
  return (
    h === '' || h === 'localhost' || h === '[::1]' || h.endsWith('.local') ||
    h.endsWith('.localhost') || /^(127|10|192\.168)\./.test(h)
  )
}

/**
 * 날짜별로 바뀌는 방문자 해시. 같은 사람도 다음 날에는 다른 값이 되어 날짜를 넘는 추적이 불가능하다.
 * secret 없이는 IP 를 역산할 수 없도록 HMAC 을 쓴다.
 */
export function visitorHash(day: string, ip: string, ua: string, secret: string): string {
  return createHmac('sha256', secret).update(`${day}|${ip}|${ua}`).digest('hex')
}
