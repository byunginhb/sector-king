import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  classifySource,
  isBotUserAgent,
  isLocalHost,
  kstDay,
  normalizePath,
  visitorHash,
} from '@/lib/visit-analytics'

const rpc = vi.fn()
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ rpc }) }))

const CHROME =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

describe('kstDay', () => {
  it('UTC 15시부터 한국은 다음 날이다', () => {
    expect(kstDay(new Date('2026-12-23T14:59:59Z'))).toBe('2026-12-23')
    expect(kstDay(new Date('2026-12-23T15:00:00Z'))).toBe('2026-12-24')
  })
})

describe('normalizePath', () => {
  it('쿼리·해시를 떼고 동적 id 를 :id 로 묶는다', () => {
    expect(normalizePath('/')).toBe('/')
    expect(normalizePath('/stock/005930.KS?utm_source=x#top')).toBe('/stock/:id')
    expect(normalizePath('/sectors/semiconductor/')).toBe('/sectors/:id')
    expect(normalizePath('/news/3f2c1a9e-1111-4222-8333-abcdefabcdef')).toBe('/news/:id')
    expect(normalizePath('/analysts/42')).toBe('/analysts/:id')
    expect(normalizePath('/news/rss.xml')).toBe('/news/rss.xml')
    expect(normalizePath('/tech/money-flow')).toBe('/tech/money-flow')
    expect(normalizePath('/foo/%ED%95%9C%EA%B8%80')).toBe('/foo/:id')
  })

  it('/admin·/api·비정상 입력은 집계하지 않는다', () => {
    expect(normalizePath('/admin')).toBeNull()
    expect(normalizePath('/admin/news/12')).toBeNull()
    expect(normalizePath('/api/visit')).toBeNull()
    expect(normalizePath('https://evil.example/x')).toBeNull()
    expect(normalizePath('/' + 'a/'.repeat(10))).toBeNull()
  })
})

describe('classifySource', () => {
  const siteHost = 'sector-king.com'
  it('gclid·유료 medium 은 ad (referrer 보다 우선)', () => {
    expect(classifySource({ gclid: true, referrerHost: 'www.google.com', siteHost })).toBe('ad')
    for (const utmMedium of ['cpc', 'paid', 'ads', 'paid_social', 'CPC']) {
      expect(classifySource({ utmMedium, siteHost })).toBe('ad')
    }
  })
  it('검색엔진 referrer 는 search', () => {
    for (const referrerHost of ['www.google.com', 'google.co.kr', 'search.naver.com', 'm.search.naver.com', 'search.daum.net', 'www.bing.com']) {
      expect(classifySource({ referrerHost, siteHost })).toBe('search')
    }
  })
  it('그 밖의 외부 referrer·utm_source 는 referral', () => {
    expect(classifySource({ referrerHost: 'blog.naver.com', siteHost })).toBe('referral')
    expect(classifySource({ referrerHost: 'notgoogle.com', siteHost })).toBe('referral')
    expect(classifySource({ utmSource: 'newsletter', utmMedium: 'email', siteHost })).toBe('referral')
  })
  it('referrer 없음·내부 이동은 direct', () => {
    expect(classifySource({ siteHost })).toBe('direct')
    expect(classifySource({ referrerHost: 'www.sector-king.com', siteHost })).toBe('direct')
  })
})

describe('isBotUserAgent / isLocalHost', () => {
  it('봇·빈 UA 를 걸러낸다', () => {
    expect(isBotUserAgent(CHROME)).toBe(false)
    expect(isBotUserAgent(null)).toBe(true)
    expect(isBotUserAgent('curl/8.4.0')).toBe(true)
    expect(isBotUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')).toBe(true)
    expect(isBotUserAgent(CHROME.replace('Chrome', 'HeadlessChrome'))).toBe(true)
  })
  it('로컬 호스트를 알아본다', () => {
    expect(isLocalHost('localhost:3000')).toBe(true)
    expect(isLocalHost('127.0.0.1:3000')).toBe(true)
    expect(isLocalHost(null)).toBe(true)
    expect(isLocalHost('sector-king.com')).toBe(false)
  })
})

describe('visitorHash', () => {
  it('같은 날 같은 방문자는 같고, 날짜가 바뀌면 달라지며, 원문을 담지 않는다', () => {
    const a = visitorHash('2026-12-23', '203.0.113.7', CHROME, 's')
    expect(a).toBe(visitorHash('2026-12-23', '203.0.113.7', CHROME, 's'))
    expect(a).not.toBe(visitorHash('2026-12-24', '203.0.113.7', CHROME, 's'))
    expect(a).not.toBe(visitorHash('2026-12-23', '203.0.113.8', CHROME, 's'))
    expect(a).toMatch(/^[0-9a-f]{64}$/)
    expect(a).not.toContain('203.0.113.7')
  })
})

describe('POST /api/visit', () => {
  const post = async (body: unknown, headers: Record<string, string> = {}) => {
    const { POST } = await import('@/app/api/visit/route')
    return POST(
      new Request('https://sector-king.com/api/visit', {
        method: 'POST',
        body: JSON.stringify(body),
        headers: {
          host: 'sector-king.com',
          origin: 'https://sector-king.com',
          'user-agent': CHROME,
          'x-forwarded-for': '203.0.113.7, 10.0.0.1',
          ...headers,
        },
      })
    )
  }

  beforeEach(() => {
    rpc.mockReset().mockResolvedValue({ error: null })
    vi.stubEnv('SUPABASE_SERVICE_ROLE', 'test-secret')
    vi.stubEnv('VERCEL_ENV', 'production')
  })
  afterEach(() => vi.unstubAllEnvs())

  it('정상 방문은 정규화된 경로·유입·해시로 한 번 기록한다', async () => {
    const res = await post({ path: '/stock/NVDA', referrerHost: 'www.google.com', gclid: false })
    expect(res.status).toBe(204)
    expect(rpc).toHaveBeenCalledTimes(1)
    const [fn, args] = rpc.mock.calls[0]
    expect(fn).toBe('record_visit')
    expect(args).toMatchObject({ p_day: kstDay(), p_path: '/stock/:id', p_source: 'search' })
    expect(args.p_hash).toBe(visitorHash(kstDay(), '203.0.113.7', CHROME, 'test-secret'))
    // IP·UA 원문은 DB 로 넘어가지 않는다.
    expect(JSON.stringify(args)).not.toMatch(/203\.0\.113\.7|Mozilla/)
  })

  it.each([
    ['봇 UA', { path: '/' }, { 'user-agent': 'Googlebot/2.1 (+http://www.google.com/bot.html)' }],
    ['로컬 호스트', { path: '/' }, { host: 'localhost:3000', origin: 'http://localhost:3000' }],
    ['타 사이트 origin', { path: '/' }, { origin: 'https://evil.example' }],
    ['/admin 경로', { path: '/admin/users' }, {}],
    ['잘못된 본문', { path: 123 }, {}],
  ])('%s 은 기록하지 않고 204', async (_name, body, headers) => {
    const res = await post(body, headers as Record<string, string>)
    expect(res.status).toBe(204)
    expect(rpc).not.toHaveBeenCalled()
  })

  it('프리뷰 배포는 기록하지 않는다', async () => {
    vi.stubEnv('VERCEL_ENV', 'preview')
    await post({ path: '/' })
    expect(rpc).not.toHaveBeenCalled()
  })

  it('DB 오류여도 204 로 끝난다', async () => {
    rpc.mockResolvedValue({ error: { message: 'boom' } })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await post({ path: '/' })).status).toBe(204)
  })
})
