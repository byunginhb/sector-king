/** 공유 카드용 섹터 지도 일러스트. 블록의 높이와 색상은 시세 데이터와 무관하다. */
const blocks = [
  // 열, 행, 너비, 깊이, 높이, 색상
  [0, 0, 2, 1, 105, 'steel'],
  [2, 0, 1, 1, 156, 'ice'],
  [3, 0, 2, 1, 75, 'steel'],
  [5, 0, 1, 2, 126, 'ice'],
  [0, 1, 1, 2, 155, 'ice'],
  [1, 1, 2, 2, 266, 'amber'],
  [3, 1, 2, 2, 130, 'steel'],
  [5, 2, 1, 1, 66, 'steel'],
  [0, 3, 1, 1, 67, 'steel'],
  [1, 3, 1, 1, 104, 'steel'],
  [2, 3, 1, 2, 68, 'ice'],
  [3, 3, 1, 1, 94, 'ice'],
  [4, 3, 2, 1, 37, 'ice'],
  [0, 4, 2, 2, 40, 'steel'],
  [2, 5, 1, 1, 36, 'steel'],
  [3, 4, 2, 2, 60, 'steel'],
  [5, 4, 1, 2, 84, 'amber'],
] as const

const palette = {
  amber: ['#ffda84', '#f4ac39', '#a95511'],
  ice: ['#c2d4e1', '#6685a0', '#314762'],
  steel: ['#607892', '#324962', '#18293c'],
}

export function OgSectorMap() {
  // 등각 투영의 두 축. 오른쪽으로 뻗는 격자 위에 뒤쪽 블록부터 그린다.
  const dx = 42
  const dy = 22
  const x = 909
  const y = 288
  return (
    <svg
      width="1200"
      height="630"
      viewBox="0 0 1200 630"
      style={{ position: 'absolute', top: 0, left: 0 }}
    >
      <defs>
        <linearGradient id="grid">
          <stop stopColor="#34465c" stopOpacity="0" />
          <stop offset="1" stopColor="#34465c" />
        </linearGradient>
        <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#050e1f" stopOpacity="0" />
          <stop offset="1" stopColor="#050e1f" stopOpacity=".56" />
        </linearGradient>
      </defs>
      {Array.from({ length: 19 }, (_, i) => (
        <path
          key={i}
          d={`M573 ${y + (i - 14) * dy * 2} l630 330 M573 ${y + (i - 6) * dy * 2} l630 -330`}
          stroke="url(#grid)"
          strokeWidth="1"
          fill="none"
        />
      ))}
      {blocks.map(([col, row, w, d, h, color]) => {
        const [top, left, right] = palette[color]
        const a = dx * w - 3
        const b = dy * w - 1.5
        const c = dx * d - 3
        const e = dy * d - 1.5
        const ribs = Array.from({ length: 6 * d - 1 }, (_, index) => {
          const t = (index + 1) / (6 * d)
          return `M${a - c * t} ${b + e * t}v${h}`
        }).join('')
        const front = `M${-c} ${e}l${a} ${b} ${c} ${-e}v${h}l${-c} ${e} ${-a} ${-b}Z`
        return (
          <g
            key={`${col}-${row}`}
            transform={`translate(${x + (col - row) * dx} ${y + (col + row) * dy - h})`}
          >
            <path fill={left} d={`M${-c} ${e}l${a} ${b}v${h}l${-a} ${-b}Z`} />
            <path fill={right} d={`M${a} ${b}l${-c} ${e}v${h}l${c} ${-e}Z`} />
            <path fill="url(#shade)" d={front} />
            <path d={ribs} stroke="#050e1f" strokeOpacity=".32" strokeWidth="1.5" />
            <path fill={top} d={`M0 0l${a} ${b} ${-c} ${e} ${-a} ${-b}Z`} />
            <path
              fill="none"
              stroke="#fff"
              strokeOpacity=".34"
              d={`M${-c} ${e}l${a} ${b} ${c} ${-e}M${a - c} ${b + e}v${h}`}
            />
          </g>
        )
      })}
    </svg>
  )
}
