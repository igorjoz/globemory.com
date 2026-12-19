import { numberText, tr, label, countryName, quantity, locale } from '../i18n'
import { Heart, Check } from 'lucide-react'
import type { Trip, Filters, PrototypeTheme, ColoringMode } from '../domain/model'
import { ageBuckets, formatDate, statistics, unique, visitColor } from '../domain/history'
import { Picture } from './Memory'
export function Journeys({ trips, choose }: { trips: Trip[]; choose: (t: Trip) => void }) {
  const stats = statistics(trips)
  return (
    <>
      <h2>{tr('atlas.journeys')}</h2>
      <p className="mt-2 text-sm">{tr('tools.fictionalTravelJournalDotDemoData')}</p>
      <dl className="stats">
        {Object.entries(stats).map(([key, value]) => (
          <div key={key}>
            <dt>{label(key)}</dt>
            <dd>{numberText(value)}</dd>
          </div>
        ))}
      </dl>
      {trips.length === 0 && <p>{tr('tools.noJourneysMatchThisDateAnd')}</p>}
      {trips.map((t) => (
        <button className="trip-row" key={t.id} onClick={() => choose(t)}>
          <Picture photo={t.cover} />
          <div>
            <h3>{t.title}</h3>
            <small>
              {formatDate(t.startDate)} · {label(t.type)}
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
  const display = (key: string, v: string) =>
    key === 'country' ? countryName(countries.find((c) => c.code === v)) : label(v)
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
      <h2>{tr('atlas.filters')}</h2>
      <p className="my-4">{tr('tools.useTheTimelineToChangeThe')}</p>
      {(['continent', 'country', 'type'] as const).map((key) => (
        <label key={key} className="filter-field">
          {key === 'type'
            ? tr('tools.travelType')
            : key === 'country'
              ? tr('journey.country')
              : label(key)}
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
            <option value="">{tr('countries.all')}</option>
            {options[key]
              .sort((a, b) => display(key, a).localeCompare(display(key, b), locale()))
              .map((v) => (
                <option key={v} value={v}>
                  {display(key, v)}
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
        {tr('tools.favoritesOnly')}
      </label>
      <div className="flex items-center justify-between">
        <button onClick={reset}>{tr('tools.clearAll')}</button>
        <button className="primary" onClick={close}>
          {tr('auth.show')} {quantity('journeys', count)}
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
      <h2>{tr('atlas.mapColors')}</h2>
      <p className="my-5">
        {tr('tools.colorLegend')} {year}
        {tr('tools.dotsMarkRecordedPlaces')}
      </p>
      {(['Memory Fade', 'Warm to Cold', 'Year Colors'] as const).map((m) => (
        <button className="color-row" key={m} onClick={() => change(m)} aria-pressed={mode === m}>
          {label(m)}
          {mode === m && <Check size={18} />}
        </button>
      ))}
      <div className="legend">
        {(perYear ? years : ageBuckets).map((v, i) => (
          <span key={v}>
            <i style={{ background: visitColor(mode, theme, perYear ? v : year - v, year) }} />
            {perYear
              ? v
              : [
                  tr('tools.thisYear'),
                  tr('tools.1to2Years'),
                  tr('tools.3to4Years'),
                  tr('tools.5to7Years'),
                  tr('tools.8Years'),
                ][i]}
          </span>
        ))}
      </div>
      {theme === 'modern-atlas' && (
        <small className="block mt-5">
          Natural Earth ·{' '}
          <a className="underline" href="/licenses/terrain.md" target="_blank" rel="noreferrer">
            {tr('tools.mapzenTerrainCredits')}
          </a>
        </small>
      )}
    </>
  )
}
