import { ageBuckets, visitColor } from './history'
import type { ColoringMode } from './model'
export const plannedColor = '#6675bd'
export const atlasLand = (dark: boolean) => (dark ? '#38565a' : '#e9e6d8')
export const mutedVisit = (dark: boolean) => (dark ? '#395456' : '#c7cebf')

export function legendScale(
  mode: ColoringMode,
  year: number,
  colors: ReadonlySet<string>,
  years: number[] = [],
) {
  const entries =
    mode === 'Year Colors'
      ? [...new Set(years)].sort((a, b) => b - a).map((y) => ({ label: String(y), year: y }))
      : ageBuckets.map((age, i) => {
          const end = year - age
          const next = ageBuckets[i + 1]
          const start = year - next + 1
          return {
            label:
              next === undefined ? '≤ ' + end : start === end ? String(end) : start + '–' + end,
            year: end,
          }
        })
  return entries
    .map((item) => ({ ...item, color: visitColor(mode, 'signature-atlas', item.year, year) }))
    .filter((item) => colors.has(item.color))
}
