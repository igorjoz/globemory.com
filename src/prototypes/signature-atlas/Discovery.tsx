import { LanguagePicker } from '../../i18n/Language'
import { tr, label, countryName } from '../../i18n'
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
      <h2>{tr('atlas.searchTheAtlas')}</h2>
      <input
        className="atlas-search"
        type="search"
        aria-label={tr('atlas.searchJournal')}
        placeholder={tr('atlas.countryJourneyPlaceDateOrNote')}
        value={query}
        ref={input}
        onChange={(event) => setQuery(event.target.value)}
      />
      <p role="status">
        {countries.length + journeys.length + places.length
          ? tr('atlas.withinTheCurrentTimelineAndFilters')
          : tr('atlas.searchEmpty')}
      </p>
      {query && !countries.length && !journeys.length && !places.length && (
        <button
          className="back"
          onClick={() => {
            setQuery('')
            input.current?.focus()
          }}
        >
          {tr('countries.clearSearch')}
        </button>
      )}
      {!!countries.length && <h3 className="group-heading">{tr('countries.countries')}</h3>}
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
          {countryName(c)}
          <ArrowRight size={17} />
        </button>
      ))}
      {!!journeys.length && <h3 className="group-heading">{tr('atlas.journeys')}</h3>}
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
      {!!places.length && <h3 className="group-heading">{tr('journey.places')}</h3>}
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
              {countryName(p.place.country)} · {formatDate(p.date)}
            </small>
          </div>
          <ArrowRight size={17} />
        </button>
      ))}
    </>
  )
}

export function AtlasSettings({
  demo,
  settings,
  flat,
  toggle,
  filters,
  colors,
}: {
  demo: boolean
  settings: ReturnType<typeof useAtlasSettings>
  flat: boolean
  toggle: () => void
  filters: () => void
  colors: () => void
}) {
  return (
    <>
      <h2>{tr('atlas.atlasSettings')}</h2>
      <div className="atlas-preferences">
        {demo && <LanguagePicker />}
        <fieldset>
          <legend>{tr('atlas.lighting')}</legend>
          {(['Day', 'Blue hour', 'Automatic'] as const).map((mode) => (
            <button
              key={mode}
              aria-pressed={mode === settings.lighting}
              onClick={() => settings.changeLighting(mode)}
            >
              {label(mode)}
            </button>
          ))}
        </fieldset>
        <label>
          {tr('atlas.showPhotosOnMap')}{' '}
          <input
            type="checkbox"
            checked={settings.markers}
            onChange={(e) => settings.changeMarkers(e.target.checked)}
          />
        </label>
        <button onClick={toggle}>
          {tr('atlas.switchTo')} {flat ? tr('atlas.3dGlobe') : tr('atlas.2dMap')} <ArrowRight />
        </button>
        <button onClick={colors}>
          {tr('atlas.mapColors')} <ArrowRight />
        </button>
        <button onClick={filters}>
          {tr('atlas.filters')} <ArrowRight />
        </button>
      </div>
    </>
  )
}
