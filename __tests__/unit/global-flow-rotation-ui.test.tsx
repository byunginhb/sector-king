import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { RotationChart } from '@/components/global-flow/rotation-chart'

vi.mock('recharts', async (importOriginal) => ({
  ...await importOriginal<typeof import('recharts')>(),
  ResponsiveContainer: () => null,
}))

it.each([
  ['2026-11-27', false],
  ['2026-12-02', true],
] as const)('마지막 그래프 관측일 %s와 주중 집계 여부를 표시한다', (date, midweek) => {
  const html = renderToStaticMarkup(
    <RotationChart
      assets={[{
        id: 'kr_equity',
        name: '한국 주식',
        group: 'equity',
        quadrant: 'leading',
        tail: [{ date: '2026-11-20', x: 92, y: 105 }, { date, x: 102, y: 123 }],
      }]}
      focusId={null}
      onFocus={() => {}}
    />,
  )

  expect(html).toContain('주간 상대 강도 판정')
  expect(html).toContain(`<time dateTime="${date}"`)
  expect(html.includes('주중 집계')).toBe(midweek)
})
