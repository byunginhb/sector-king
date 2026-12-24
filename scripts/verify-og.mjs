// pnpm exec node scripts/verify-og.mjs http://127.0.0.1:3000
// standalone 서버에서도 실행해 동적 이미지의 글꼴 누락까지 확인한다.
import assert from 'node:assert/strict'
import { JSDOM } from 'jsdom'

const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:3000').origin
const headers = { 'User-Agent': 'Twitterbot/1.0' }

const pages = [
  '/', '/stock/000660.KS', '/stock/079550.KS', '/stock/010140.KS', '/stock/ALB',
  '/sectors/hbm', '/tech', '/tech/rankings', '/rankings', '/analysts', '/indices', '/market-size',
]
const fallback = [
  '/sectors', '/global-flow', '/data-sources', '/editorial-policy', '/weekly-match',
  '/guide/sector-rotation', '/guide/cross-asset-flow', '/guide/how-to-read-money-flow',
  '/guide/market-cap-change-vs-net-buying', '/about', '/news',
]
const industry = ['/tech/money-flow', '/tech/price-changes', '/tech/statistics']

async function check(page, expected) {
  const response = await fetch(origin + page, { headers })
  assert.equal(response.status, 200, page)
  const { document } = new JSDOM(await response.text()).window
  const images = document.querySelectorAll('meta[property="og:image"]')
  assert.equal(images.length, 1, page)
  const image = new URL(images[0].content)
  assert.equal(image.pathname, expected, page)
  assert.equal(document.querySelector('meta[name="twitter:image"]')?.content, image.href, page)
  assert.equal(document.querySelector('meta[name="twitter:card"]')?.content, 'summary_large_image', page)

  // metadataBase가 운영 도메인이어도 테스트 중인 서버에 요청한다.
  const png = await fetch(origin + image.pathname + image.search, { headers })
  assert.equal(png.status, 200, page)
  assert.equal(png.headers.get('content-type'), 'image/png', page)
  const data = Buffer.from(await png.arrayBuffer())
  assert.equal(data.toString('hex', 0, 8), '89504e470d0a1a0a', page)
  assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20)], [1200, 630], page)
  console.log(page, image.pathname, data.length)
}

for (const page of pages) await check(page, `${page === '/' ? '' : page}/opengraph-image`)
for (const page of fallback) await check(page, '/opengraph-image')
for (const page of industry) await check(page, '/tech/opengraph-image')
