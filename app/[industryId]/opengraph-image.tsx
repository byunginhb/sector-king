import { getAllIndustries } from '@/lib/industry'
import { renderOgImage, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og-image'

export const runtime = 'nodejs'
export const alt = 'Sector King — 산업별 패권 지도'
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export default async function OgImage({ params }: { params: Promise<{ industryId: string }> }) {
  const { industryId } = await params
  const industries = await getAllIndustries()
  const industry = industries.find((i) => i.id === industryId)

  return renderOgImage({
    eyebrow: 'INDUSTRY',
    title: `${industry?.name ?? '산업별'} 패권 지도`,
    subtitle: '섹터별 시가총액과 시장 점유율 비교',
    tags: ['시가총액', '자금 흐름', '가격 변화율'],
  })
}
