import { Heart, Check } from 'lucide-react'
import type { Trip, Filters, PrototypeTheme, ColoringMode } from '../domain/model'
import { ageBuckets, formatDate, statistics, unique, visitColor } from '../domain/history'
import { Picture } from './Memory'
export function Journeys({ trips, choose }: { trips: Trip[]; choose: (t: Trip) => void }) {
  const stats = statistics(trips)
  return (
    <>
      <h2>Journeys</h2>
      <p className="mt-2 text-sm">Fictional travel journal · Demo data</p>
      <dl className="stats">
        {Object.entries(stats).map(([key, value]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {trips.length === 0 && <p>No journeys match this date and filters.</p>}
      {trips.map((t) => (
        <button className="trip-row" key={t.id} onClick={() => choose(t)}>
          <Picture photo={t.cover} />
          <div>
            <h3>{t.title}</h3>
            <small>
              {formatDate(t.startDate)} · {t.type}
            </small>
          </div>
          {t.favorite && <Heart size={16} fill="currentColor" />}
        </button>
      ))}
    </>
  )
}
export function FilterForm({
  trips,
  value,
  update,
  count,
  reset,
  close,
}: {
  trips: Trip[]
  value: Filters
  update: (v: Filters) => void
  count: number
  reset: () => void
  close: () => void
}) {
  const countries = trips.flatMap((t) => t.entries.map((e) => e.place.country))
  const options = {
    continent: unique(countries.map((c) => c.continent)),
    country: unique(
      countries
        .filter((c) => !value.continent || c.continent === value.continent)
        .map((c) => c.code),
    ),
    type: unique(trips.map((t) => t.type)),
  }
  return (
    <>
      <h2>Filters</h2>
      <p className="my-4">Use the timeline to change the year.</p>
      {(['continent', 'country', 'type'] as const).map((key) => (
        <label key={key} className="filter-field">
          {key === 'type' ? 'Travel type' : key}
          <select
            value={value[key]}
            onChange={(event) =>
              update({
                ...value,
                ...(key === 'continent' ? { country: '' } : {}),
                [key]: event.target.value,
              })
            }
          >
            <option value="">All</option>
            {options[key].sort().map((v) => (
              <option key={v} value={v}>
                {key === 'country' ? countries.find((c) => c.code === v)?.name : v}
              </option>
            ))}
          </select>
        </label>
      ))}
      <label className="flex items-center gap-3 my-6">
        <input
          type="checkbox"
          checked={value.favorite}
          onChange={() => update({ ...value, favorite: !value.favorite })}
        />
        Favorites only
      </label>
      <div className="flex items-center justify-between">
        <button onClick={reset}>Clear all</button>
        <button className="primary" onClick={close}>
          Show {count} {count === 1 ? 'journey' : 'journeys'}
        </button>
      </div>
    </>
  )
}
export function ColorPicker({
  mode,
  theme,
  years,
  year,
  change,
}: {
  mode: ColoringMode
  theme: PrototypeTheme
  years: number[]
  year: number
  change: (mode: ColoringMode) => void
}) {
  const perYear = mode === 'Year Colors'
  return (
    <>
      <h2>Map colors</h2>
      <p className="my-5">
        Countries reflect the latest visible visit up to {year}. Dots mark recorded places.
      </p>
      {(['Memory Fade', 'Warm to Cold', 'Year Colors'] as const).map((m) => (
        <button className="color-row" key={m} onClick={() => change(m)} aria-pressed={mode === m}>
          {m}
          {mode === m && <Check size={18} />}
        </button>
      ))}
      <div className="legend">
        {(perYear ? years : ageBuckets).map((v, i) => (
          <span key={v}>
            <i style={{ background: visitColor(mode, theme, perYear ? v : year - v, year) }} />
            {perYear ? v : ['This year', '1–2 years', '3–4 years', '5–7 years', '8+ years'][i]}
          </span>
        ))}
      </div>
      {theme === 'modern-atlas' && (
        <small className="block mt-5">
          Natural Earth ·{' '}
          <a className="underline" href="/licenses/terrain.md" target="_blank" rel="noreferrer">
            Mapzen terrain credits
          </a>
        </small>
      )}
    </>
  )
}
