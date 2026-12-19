import { lazy, Suspense, useMemo } from 'react'
import { ChevronLeft, Heart, Images, Play, Search } from 'lucide-react'
import { tr, quantity, countryName, locale } from '../i18n'
import type { UserTrip } from '../domain/journal'
import type { ReplayScope } from '../domain/model'
import type { Mark } from '../domain/countries'
import { formatDate } from '../domain/history'
import { journeyName, journeyDate, countPlaces } from '../domain/journeys'
import { localStops, matches, memoryToday, ordered, type MemoryFilter } from '../domain/memories'

const Album = lazy(() => import('./MemoryPages').then((m) => ({ default: m.Album })))
export type Page =
  | { kind: 'search'; query: string }
  | { kind: 'album'; code?: string }
  | { kind: 'country'; code: string; expanded?: boolean }
export type Browse = { page?: Page; filter: MemoryFilter }
type Actions = {
  browse: Browse
  update: (next: Browse) => void
  visit: (page: Page) => void
  trips: UserTrip[]
  list: Mark[]
  play: (scope: ReplayScope) => void
}
export function MemoryTools({ browse, update, visit, trips, play }: Actions) {
  const { filter } = browse
  return (
    <nav className="memory-tools">
      <button onClick={() => visit({ kind: 'search', query: '' })}>
        <Search />
        {tr('atlas.search')}
      </button>
      <button onClick={() => visit({ kind: 'album' })}>
        <Images />
        {tr('atlas.album')}
      </button>
      <button
        aria-pressed={!!filter.favorite}
        aria-label={tr('tools.favoritesOnly')}
        title={tr('memories.favorites')}
        onClick={() => update({ ...browse, filter: { ...filter, favorite: !filter.favorite } })}
      >
        <Heart fill={filter.favorite ? 'currentColor' : 'none'} />
      </button>
      <button
        aria-label={tr('atlas.replayJourneys')}
        title={tr('atlas.replayJourneys')}
        disabled={!trips.length}
        onClick={() => play({ kind: 'world' })}
      >
        <Play />
        {tr('memories.play')}
      </button>
    </nav>
  )
}
export function Daily({ trips, story }: { trips: UserTrip[]; story: (id: string) => void }) {
  const today = useMemo(() => memoryToday(trips), [trips])
  if (!today) return null
  const { trip, delta } = today
  const stop =
    trip.stops.find((s) => trip.coverPhotoId && s.photoIds.includes(trip.coverPhotoId)) ??
    trip.stops[0]
  return (
    <button className="memory-daily" onClick={() => story(trip.id)}>
      {trip.coverPhotoId && (
        <img src={'/api/v1/photos/' + trip.coverPhotoId + '/thumbnail'} alt="" />
      )}
      <span>
        <small>
          {tr(
            delta === 0
              ? 'atlas.onThisDay'
              : delta <= 7
                ? 'atlas.aroundThisDay'
                : 'atlas.memoryOfTheDay',
          )}
        </small>
        <b>{stop.place.name}</b>
        {countryName(stop.place.country)}
        {journeyDate(trip) && ' · ' + formatDate(journeyDate(trip)!)}
      </span>
    </button>
  )
}
export function MemoryTimeline({
  years,
  year,
  choose,
  browse,
  update,
  all,
}: {
  years: number[]
  year?: number
  choose: (year?: number) => void
  browse: Browse
  update: (next: Browse) => void
  all: UserTrip[]
}) {
  const { filter } = browse
  const groups = useMemo(() => {
    const byYear = new Map<number, UserTrip[]>()
    for (const trip of all) {
      if (filter.favorite && !trip.favorite) continue
      const year = Number(journeyDate(trip)?.slice(0, 4) ?? 0)
      const group = byYear.get(year) ?? []
      group.push(trip)
      byYear.set(year, group)
    }
    return byYear
  }, [all, filter.favorite])
  const undated = groups.has(0) || filter.undated
  if (!years.length && !undated) return null
  function select(value?: number, unknown = false) {
    choose(value)
    update({
      ...browse,
      filter: {
        favorite: filter.favorite,
        undated: unknown,
        history: value ? filter.history : false,
      },
    })
  }
  return (
    <>
      <div className="country-timeline" role="group" aria-label={tr('countries.visitYears')}>
        <button aria-pressed={!year && !filter.undated} onClick={() => select()}>
          {tr('countries.allTime')}
        </button>
        {years.map((y) => {
          const group = groups.get(y) ?? []
          const photo = group.find((t) => t.coverPhotoId)?.coverPhotoId
          return (
            <button
              key={y}
              aria-label={String(y)}
              aria-pressed={year === y}
              onClick={() => select(y)}
            >
              {photo && (
                <img loading="lazy" src={'/api/v1/photos/' + photo + '/thumbnail'} alt="" />
              )}
              {y}
              {!!group.length && <small> · {group.length}</small>}
            </button>
          )
        })}
        {undated && (
          <button aria-pressed={!!filter.undated} onClick={() => select(undefined, true)}>
            {tr('memories.undated')}
          </button>
        )}
      </div>
      {year && !!all.length && (
        <div className="memory-tools">
          <button
            aria-pressed={!filter.history}
            onClick={() => update({ ...browse, filter: { ...filter, history: false } })}
          >
            {tr('atlas.singleYear')}
          </button>
          <button
            aria-pressed={!!filter.history}
            onClick={() => update({ ...browse, filter: { ...filter, history: true } })}
          >
            {tr('atlas.history')}
          </button>
          <select
            aria-label={tr('atlas.month')}
            value={filter.month ?? 0}
            onChange={(e) =>
              update({ ...browse, filter: { ...filter, month: Number(e.target.value) } })
            }
          >
            <option value={0}>{tr('memories.allMonths')}</option>
            {Array.from({ length: 12 }, (_, i) => (
              <option value={i + 1} key={i}>
                {new Date(2020, i, 1).toLocaleDateString(locale(), { month: 'long' })}
              </option>
            ))}
          </select>
        </div>
      )}
    </>
  )
}
export function MemoryBrowser({
  browse,
  update,
  visit,
  trips,
  list,
  play,
  back,
  open,
  photo,
  add,
  edit,
  reset,
  timeline,
}: Actions & {
  back: () => void
  open: (id: string, photo?: string, stop?: string) => void
  photo: (t: UserTrip, id: string) => void
  add: (code: string) => void
  edit: (code: string) => void
  reset: () => void
  timeline: React.ReactNode
}) {
  const page = browse.page!
  const countries = list.map((m) => m.country)
  const mark = page.kind === 'country' ? list.find((m) => m.country.code === page.code) : undefined
  const result = page.kind === 'search' ? matches(trips, list, page.query) : undefined
  const visits =
    page.kind === 'country' ? ordered(trips.filter((t) => localStops(t, page.code).length > 0)) : []
  const local =
    page.kind === 'country' ? visits.map((t) => ({ ...t, stops: localStops(t, page.code) })) : []
  const photos = local.flatMap((t) =>
    t.stops.flatMap((s) => s.photoIds.map((id) => ({ t, s, id }))),
  )

  return (
    <section className="memory-browser">
      <button className="country-back" onClick={back}>
        <ChevronLeft size={17} />
        {tr('memories.back')}
      </button>
      <h1>
        {mark
          ? countryName(mark.country)
          : tr(page.kind === 'search' ? 'atlas.searchJournal' : 'atlas.album')}
      </h1>
      {page.kind === 'album' && timeline}
      {page.kind !== 'country' && (
        <div className="memory-tools">
          <button
            aria-pressed={!!browse.filter.favorite}
            onClick={() =>
              update({ ...browse, filter: { ...browse.filter, favorite: !browse.filter.favorite } })
            }
          >
            <Heart />
            {tr('memories.favorites')}
          </button>
          <button onClick={reset}>{tr('atlas.resetFiltersAndYear')}</button>
        </div>
      )}
      {page.kind === 'search' && result && (
        <>
          <div className="country-search">
            <Search size={18} />
            <input
              autoFocus
              type="search"
              aria-label={tr('atlas.searchJournal')}
              placeholder={tr('atlas.countryJourneyPlaceDateOrNote')}
              value={page.query}
              onChange={(e) => update({ ...browse, page: { ...page, query: e.target.value } })}
            />
          </div>
          {!result.countries.length && !result.journeys.length && !result.places.length && (
            <p role="status">{tr('atlas.searchEmpty')}</p>
          )}
          {!!result.countries.length && <h3>{tr('countries.countries')}</h3>}
          {result.countries.map((c) => (
            <button
              key={c.code}
              className="memory-link"
              onClick={() => visit({ kind: 'country', code: c.code })}
            >
              {countryName(c)}
            </button>
          ))}
          {!!result.journeys.length && <h3>{tr('atlas.journeys')}</h3>}
          {result.journeys.map((t) => (
            <button key={t.id} className="memory-link" onClick={() => open(t.id)}>
              {journeyName(t)}
              <small>{journeyDate(t) && formatDate(journeyDate(t)!)}</small>
            </button>
          ))}
          {!!result.places.length && <h3>{tr('journey.places')}</h3>}
          {result.places.map(({ trip, stop }) => (
            <button
              key={stop.id}
              className="memory-link"
              onClick={() => open(trip.id, undefined, stop.id)}
            >
              {stop.place.name}
              <small>{journeyName(trip)}</small>
            </button>
          ))}
        </>
      )}
      {page.kind === 'album' && (
        <Suspense fallback={<p>{tr('atlas.openingAlbum')}</p>}>
          <Album
            trips={trips}
            countries={countries}
            code={page.code}
            filter={(code) =>
              update({ ...browse, page: { kind: 'album', code: code || undefined } })
            }
            open={open}
            photo={photo}
          />
        </Suspense>
      )}
      {mark && page.kind === 'country' && (
        <>
          <p>{mark.years.join(' · ') || tr('countries.yearUnknown')}</p>
          <p>
            {quantity('journeys', visits.length)} · {tr('journey.places')} {countPlaces(local)} ·{' '}
            {quantity('photos', photos.length)}
          </p>
          <div className="memory-tools">
            {!!visits.length && (
              <button onClick={() => play({ kind: 'country', code: page.code })}>
                <Play />
                {tr('atlas.replayThisCountry')}
              </button>
            )}
            <button onClick={() => add(page.code)}>{tr('journey.add')}</button>
            <button onClick={() => edit(page.code)}>{tr('memories.years')}</button>
          </div>
          {!!photos.length && (
            <>
              <button
                className="memory-link"
                onClick={() => visit({ kind: 'album', code: page.code })}
              >
                <Images size={18} />
                {tr('atlas.album')}
              </button>
              <div className="photo-grid">
                {photos.slice(0, page.expanded ? undefined : 6).map(({ t, s, id }) => (
                  <button key={id} onClick={() => photo(t, id)}>
                    <img
                      loading="lazy"
                      src={'/api/v1/photos/' + id + '/thumbnail'}
                      alt={s.place.name}
                    />
                  </button>
                ))}
              </div>
              {!page.expanded && photos.length > 6 && (
                <button
                  className="text-action"
                  onClick={() => update({ ...browse, page: { ...page, expanded: true } })}
                >
                  {quantity('photos', photos.length)}
                </button>
              )}
            </>
          )}
          {visits.map((t) => (
            <button className="memory-link" key={t.id} onClick={() => open(t.id)}>
              {journeyName(t)}
              <small>{journeyDate(t) && formatDate(journeyDate(t)!)}</small>
            </button>
          ))}
        </>
      )}
    </section>
  )
}
