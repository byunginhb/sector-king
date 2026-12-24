import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { SectorKingLogo } from '@/components/logo'
import { OgSectorMap } from './og-sector-map'
import { OG_SIZE } from './og-metadata'

export { OG_SIZE, OG_CONTENT_TYPE } from './og-metadata'

// 빌드와 동적 이미지 모두 같은 로컬 글꼴을 사용한다. Satori는 WOFF2를 지원하지 않는다.
const fonts = Promise.all([
  readFile(join(process.cwd(), 'node_modules/pretendard/dist/web/static/woff/Pretendard-Bold.woff')),
  readFile(
    join(process.cwd(), 'node_modules/@fontsource/fraunces/files/fraunces-latin-700-normal.woff')
  ),
])

interface OgImageOptions {
  eyebrow?: string
  title: string
  subtitle?: string
  tags?: string[]
}

export async function renderOgImage({ eyebrow, title, subtitle, tags = [] }: OgImageOptions) {
  const [pretendard, fraunces] = await fonts
  const lines = title.trim().split('\n')
  const length = Math.max(...lines.map((line) => Array.from(line).length))
  // 짧은 종목명은 한 줄에, 긴 리포트 제목은 최대 세 줄에 맞춘다.
  const fontSize = length > 28 ? 39 : length > 14 ? 51 : Math.min(88, Math.floor(660 / length))
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        padding: '52px 68px',
        backgroundColor: '#0c121c',
        color: '#f6f4ed',
        fontFamily: 'Pretendard',
        fontWeight: 700,
      }}
    >
      <OgSectorMap />
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: '#f5b84a' }}>
        <SectorKingLogo size={52} />
        <div
          style={{
            display: 'flex',
            fontFamily: 'Fraunces',
            fontSize: 40,
            letterSpacing: -1.6,
            color: '#f6f4ed',
          }}
        >
          Sector King
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          flex: 1,
          width: 570,
        }}
      >
        {eyebrow && (
          <div
            style={{
              display: 'flex',
              fontSize: 24,
              letterSpacing: 2,
              color: '#f5b84a',
              marginBottom: 18,
            }}
          >
            {eyebrow}
          </div>
        )}
        {lines.map((line, index) => (
          <div
            key={index}
            style={{
              display: 'flex',
              fontSize,
              letterSpacing: '-0.045em',
              lineHeight: 1.15,
              lineClamp: 3,
            }}
          >
            {line}
          </div>
        ))}
        {subtitle && (
          <div
            style={{
              display: 'flex',
              fontSize: 29,
              letterSpacing: -1,
              lineHeight: 1.35,
              marginTop: 22,
              color: '#becada',
            }}
          >
            {subtitle}
          </div>
        )}
      </div>
      <div
        style={{
          display: 'flex',
          fontSize: 24,
          color: '#92a5bb',
          letterSpacing: -0.4,
          width: 610,
          lineClamp: 1,
        }}
      >
        {tags.length ? tags.join('  ·  ') : 'sector-king.com'}
      </div>
    </div>,
    {
      ...OG_SIZE,
      fonts: [
        { name: 'Pretendard', data: pretendard, weight: 700 },
        { name: 'Fraunces', data: fraunces, weight: 700 },
      ],
    }
  )
}
