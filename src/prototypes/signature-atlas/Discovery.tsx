import { useState, useEffect, useRef } from 'react'
import { ArrowRight, MapPin } from 'lucide-react'
import type { Trip } from '../../domain/model'
import { searchJournal } from '../../domain/signature'
import { formatDate } from '../../domain/history'
import { Picture } from '../../components/Memory'
import type { useAtlasNavigation } from '../../hooks/useAtlasNavigation'
import type { useAtlasSettings } from '../../hooks/useAtlasSettings'

export function SearchJournal({
  trips,
  nav,
  close,
}: {
  trips: Trip[]
  nav: ReturnType<typeof useAtlasNavigation>
  close: () => void
}) {
  const [query, setQuery] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => input.current?.focus(), [])
  const { countries, journeys, places } = searchJournal(trips, query)
  return (
    <>
      <h2>Search the atlas</h2>
      <input
        className="atlas-search"
        type="search"
        aria-label="Search journal"
        placeholder="Country, journey, place, date or note"
        value={query}
        ref={input}
        onChange={(event) => setQuery(event.target.value)}
      />
      <p role="status">
        {countries.length + journeys.length + places.length
          ? 'Within the current timeline and filters'
          : 'No matches. Try another term or widen the timeline.'}
      </p>
      {query && !countries.length && !journeys.length && !places.length && (
        <button
          className="back"
          onClick={() => {
            setQuery('')
            input.current?.focus()
          }}
        >
          Clear search
        </button>
      )}
      {!!countries.length && <h3 className="group-heading">Countries</h3>}
      {countries.map((c) => (
        <button
          className="trip-row"
          key={c.code}
          onClick={() => {
            close()
            nav.openCountry(c.code)
          }}
        >
          <MapPin size={19} />
          {c.name}
          <ArrowRight size={17} />
        </button>
      ))}
      {!!journeys.length && <h3 className="group-heading">Journeys</h3>}
      {journeys.map((t) => (
        <button
          className="trip-row"
          key={t.id}
          onClick={() => {
            close()
            nav.openTrip(t)
          }}
        >
          <Picture photo={t.cover} />
          <div>
            {t.title}
            <small>{formatDate(t.startDate)}</small>
          </div>
          <ArrowRight size={17} />
        </button>
      ))}
      {!!places.length && <h3 className="group-heading">Places</h3>}
      {places.map((p) => (
        <button
          className="trip-row"
          key={p.id}
          onClick={() => {
            close()
            nav.openPlace(p)
          }}
        >
          <Picture photo={p} />
          <div>
            {p.place.name}
            <small>
              {p.place.country.name} · {formatDate(p.date)}
            </small>
          </div>
          <ArrowRight size={17} />
        </button>
      ))}
    </>
  )
}

export function AtlasSettings({
  settings,
  flat,
  toggle,
  filters,
  colors,
}: {
  settings: ReturnType<typeof useAtlasSettings>
  flat: boolean
  toggle: () => void
  filters: () => void
  colors: () => void
}) {
  return (
    <>
      <h2>Atlas settings</h2>
      <div className="atlas-preferences">
        <fieldset>
          <legend>Lighting</legend>
          {(['Day', 'Blue hour', 'Automatic'] as const).map((mode) => (
            <button
              key={mode}
              aria-pressed={mode === settings.lighting}
              onClick={() => settings.changeLighting(mode)}
            >
              {mode}
            </button>
          ))}
        </fieldset>
        <label>
          Show photos on map
          <input
            type="checkbox"
            checked={settings.markers}
            onChange={(e) => settings.changeMarkers(e.target.checked)}
          />
        </label>
        <button onClick={toggle}>
          Switch to {flat ? '3D globe' : '2D map'} <ArrowRight />
        </button>
        <button onClick={colors}>
          Map colors <ArrowRight />
        </button>
        <button onClick={filters}>
          Filters <ArrowRight />
        </button>
      </div>
    </>
  )
}
