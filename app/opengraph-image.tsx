import { homeImage } from '@/lib/og-metadata'
import { renderOgImage, OG_SIZE, OG_CONTENT_TYPE } from '@/lib/og-image'

export const runtime = 'nodejs'
export const alt = homeImage.alt
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export default function OgImage() {
  return renderOgImage({
    title: '시장의 돈이\n어디로 흐르는가.',
    subtitle: '한국·미국 주식의 섹터별 시가총액 변화',
  })
}
