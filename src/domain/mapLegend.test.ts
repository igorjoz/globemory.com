import { describe, expect, it } from 'vitest'
import { legendScale, plannedColor } from './mapLegend'
import { countryView, unknownColor } from './countries'
import { visitColor } from './history'
describe('Signature Atlas key', () => {
  it('follows the same age boundaries as the rendered countries', () => {
    const colors = new Set(
      Array.from({ length: 15 }, (_, age) =>
        visitColor('Memory Fade', 'signature-atlas', 2026 - age, 2026),
      ),
    )
    expect(legendScale('Memory Fade', 2026, colors).map((row) => row.label)).toEqual([
      '2026',
      '2024–2025',
      '2022–2023',
      '2019–2021',
      '≤ 2018',
    ])
  })
  it('uses the year of the displayed marks and excludes special swatches', () => {
    const country = { code: 'ITA', name: 'Italy', continent: 'Europe' }
    const view = countryView([{ country, years: [2010, 2024] }], [], 2010, 2026)
    expect(
      legendScale(
        'Memory Fade',
        2010,
        new Set([...view.colors.values(), unknownColor, plannedColor]),
      ).map((entry) => entry.label),
    ).toEqual(['2010'])
    expect(legendScale('Memory Fade', 2026, new Set([unknownColor, plannedColor]))).toEqual([])
  })
  it('deduplicates visible years and handles warm to cold', () => {
    const color = visitColor('Year Colors', 'signature-atlas', 2019, 2026)
    expect(
      legendScale('Year Colors', 2026, new Set([color]), [2019, 2019, 2018]).map(
        (entry) => entry.year,
      ),
    ).toEqual([2019])
    expect(
      legendScale(
        'Warm to Cold',
        2026,
        new Set([visitColor('Warm to Cold', 'signature-atlas', 2022, 2026)]),
      )[0].label,
    ).toBe('2022–2023')
  })
})
