// openGraph를 직접 지정하는 하위 페이지에서는 상위 레이아웃의 images가 상속되지 않는다.
export const OG_SIZE = { width: 1200, height: 630 }
export const OG_CONTENT_TYPE = 'image/png'

export const homeImage = {
  url: '/opengraph-image',
  alt: 'Sector King — 시장의 돈이 어디로 흐르는가. 한국·미국 주식의 섹터별 시가총액 변화',
  ...OG_SIZE,
}

export function industryImage(id: string, name: string) {
  return { url: `/${id}/opengraph-image`, alt: `Sector King — ${name} 패권 지도`, ...OG_SIZE }
}
