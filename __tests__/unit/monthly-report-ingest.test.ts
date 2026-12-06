import { beforeEach, expect, it, vi } from 'vitest'
import { POST } from '@/app/api/news/ingest/route'
import { createAdminClient } from '@/lib/supabase/admin'
import example from '@/docs/news-payload.example.json'

vi.mock('@/lib/auth/require-api-key', () => ({ requireApiKey: () => ({ ok: true }) }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }))

const reportDate = '2026-11-30'
const publishedAt = '2026-12-02T00:00:00Z'
const submit = (status: 'draft' | 'published') => POST(new Request('http://localhost/api/news/ingest', {
  method: 'POST',
  body: JSON.stringify({ ...example, status, reportDate, coverKeywords: ['월간'] }),
}))

function setup(status: 'draft' | 'published' | 'archived' | null) {
  const published = { id: 'report', status: 'published', report_date: reportDate, published_at: publishedAt }
  const eq = vi.fn().mockReturnThis()
  const or = vi.fn().mockReturnThis()
  const update = vi.fn().mockReturnThis()
  const insert = vi.fn().mockReturnThis()
  const query = {
    select: vi.fn().mockReturnThis(), eq, or, update, insert,
    maybeSingle: vi.fn().mockResolvedValue({ data: status && { ...published, status } }),
    single: vi.fn().mockResolvedValue({ data: published }),
  }
  vi.mocked(createAdminClient).mockReturnValue({ from: () => query } as unknown as ReturnType<typeof createAdminClient>)
  return query
}

beforeEach(() => vi.resetAllMocks())

it.each(['published', 'archived'] as const)('재실행이 %s 상태의 원본을 덮어쓰지 않는다', async (status) => {
  const query = setup(status)
  for (const requested of ['draft', 'published'] as const) {
    const response = await submit(requested)
    expect(response.status).toBe(200)
    expect((await response.json()).data).toMatchObject({ action: 'skipped', status, publishedAt })
  }
  expect(query.or).toHaveBeenCalledWith('cover_keywords.cs.{월간},title.like.*월간*')
  expect(query.update).not.toHaveBeenCalled()
  expect(query.insert).not.toHaveBeenCalled()
})

it('기존 월간 초안은 본문을 보존하며 발행한다', async () => {
  const query = setup('draft')
  const response = await submit('published')
  expect(response.status).toBe(200)
  expect(query.eq).toHaveBeenCalledWith('status', 'draft')
  expect(query.update).toHaveBeenCalledWith({ status: 'published', published_at: expect.any(String) })
})

it('신규 월간 리포트는 발행 상태로 생성한다', async () => {
  const query = setup(null)
  const response = await submit('published')
  expect(response.status).toBe(201)
  expect(query.insert).toHaveBeenCalledWith(expect.objectContaining({ status: 'published', report_date: reportDate }))
})

it('동시 등록 충돌을 재시도 가능한 응답으로 반환한다', async () => {
  const query = setup(null)
  query.single.mockResolvedValue({ error: { code: '23505' } })
  expect((await submit('published')).status).toBe(409)
})
