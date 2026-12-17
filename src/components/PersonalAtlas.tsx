import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  MapPinned,
  Route,
  Search,
  X,
  Trash2,
} from 'lucide-react'
import { AccountMenu } from '../Account'
import type { Viewer } from '../data/userJournal'
import type { Country } from '../domain/model'
import type { UserJournal } from '../domain/journal'
import { countryView, findCountries, unknownColor, type Mark } from '../domain/countries'
import { useCountryMarks } from '../hooks/useCountryMarks'
import { Dialog } from './Dialog'

export interface AtlasMap {
  countryColors: Map<string, string>
  mark?: (code: string) => void
}

function Years({
  mark,
  change,
  back,
}: {
  mark: Mark
  change: (country: Country, years?: number[]) => void
  back: () => void
}) {
  const { country, years } = mark
  const [editing, setEditing] = useState<number>()
  const [value, setValue] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  function edit(year?: number) {
    setEditing(year)
    setValue(year?.toString() ?? '')
    setError('')
    input.current?.focus()
  }
  function remove() {
    change(country)
    back()
  }
  const now = new Date().getUTCFullYear()
  return (
    <div className="visit-years">
      <button className="country-back" onClick={back}>
        <ChevronLeft size={17} /> Countries
      </button>
      <h2>{country.name}</h2>
      <p>Years visited</p>
      <div className="year-chips">
        {!years.length && <span>Year unknown</span>}
        {years.map((year) => (
          <div key={year}>
            <button aria-label={'Edit ' + year} onClick={() => edit(year)}>
              {year}
            </button>
            <button
              aria-label={'Remove ' + year}
              onClick={() => {
                change(
                  country,
                  years.filter((y) => y !== year),
                )
                edit()
              }}
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const year = Number(value)
          if (!/^\d{1,4}$/.test(value) || year < 1 || year > now)
            return setError('Enter a year between 1 and ' + now + '.')
          if (years.includes(year) && year !== editing)
            return setError('This year is already on your list.')
          change(country, [...years.filter((y) => y !== editing), year])
          edit()
        }}
      >
        <input
          ref={input}
          aria-label="Visit year"
          placeholder="Year"
          inputMode="numeric"
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setError('')
          }}
        />
        <button className="start-primary">{editing ? 'Save year' : 'Add year'}</button>
        {editing && (
          <button type="button" onClick={() => edit()}>
            Cancel
          </button>
        )}
      </form>
      {error && <p role="alert">{error}</p>}
      <button
        className="country-remove"
        onClick={() => (years.length ? setConfirm(true) : remove())}
      >
        <Trash2 size={16} /> Remove country
      </button>
      {confirm && (
        <Dialog title="Remove country" close={() => setConfirm(false)} className="start-preview">
          <h2>Remove {country.name}?</h2>
          <p>This clears your mark and all its years. Your journeys will stay in your atlas.</p>
          <button className="start-primary" onClick={remove}>
            Remove country
          </button>
          <button className="country-back" onClick={() => setConfirm(false)}>
            Cancel
          </button>
        </Dialog>
      )}
    </div>
  )
}

interface Props {
  viewer: Viewer
  journal: UserJournal
  catalog: Country[]
  openJourney: () => void
  onMap: (map?: AtlasMap) => void
}
export function PersonalAtlas({ viewer, journal, catalog, openJourney, onMap }: Props) {
  const { marks, change, saving, failed, conflicts, dismiss } = useCountryMarks(journal.countries)
  const [editing, setEditing] = useState(false)
  const [selected, select] = useState<string>()
  const [year, setYear] = useState<number>()
  const [query, search] = useState('')
  const [visited, showVisited] = useState(false)
  const [folded, fold] = useState(false)
  const [last, setLast] = useState<string>()
  const filter = editing ? undefined : year
  const view = useMemo(
    () => countryView([...marks.values()], journal.trips, filter),
    [marks, journal.trips, filter],
  )
  const empty = !view.list.length
  const detail = selected ? marks.get(selected) : undefined
  const toggle = useRef<HTMLButtonElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  function update(country: Country, years?: number[]) {
    setLast(country.name)
    change(country, years)
  }
  function pick(country: Country) {
    if (marks.has(country.code)) {
      select(country.code)
      fold(false)
    } else {
      update(country, [])
      select(undefined)
    }
  }
  const pickRef = useRef(pick)
  useLayoutEffect(() => {
    pickRef.current = pick
  })
  useLayoutEffect(() => {
    onMap({
      countryColors: view.colors,
      mark: editing
        ? (code) => {
            const country = catalog.find((c) => c.code === code)
            if (country) pickRef.current(country)
          }
        : undefined,
    })
  }, [onMap, view.colors, editing, catalog])
  useLayoutEffect(() => () => onMap(undefined), [onMap])
  useLayoutEffect(() => {
    if (editing) heading.current?.focus({ preventScroll: true })
  }, [editing, selected])
  function done() {
    if (year && !view.years.includes(year)) setYear(undefined)
    setLast(undefined)
    setEditing(false)
    select(undefined)
    showVisited(false)
    search('')
    fold(false)
    requestAnimationFrame(() => toggle.current?.focus({ preventScroll: true }))
  }
  const stats = (
    <div className="country-stats">
      <span>
        <strong>{view.list.length}</strong> Countries &amp; territories
      </span>
      <span>
        <strong>{view.continents}</strong> Continents
      </span>
    </div>
  )
  const actions = (
    <div className="start-choices">
      <button ref={toggle} onClick={() => setEditing(true)}>
        <MapPinned size={25} />
        <span>Mark countries{empty && <small>Color in the places you’ve been.</small>}</span>
        <ArrowRight size={19} />
      </button>
      <button onClick={openJourney} aria-haspopup="dialog">
        <Route size={25} />
        <span>Add a journey{empty && <small>Tell the story of a trip.</small>}</span>
        <ArrowRight size={19} />
      </button>
    </div>
  )
  const errors = (
    <>
      {failed.map(({ country, years }) => (
        <div role="alert" key={country.code}>
          Changes to {country.name} aren’t saved.{' '}
          <button onClick={() => change(country, years)}>Try again</button>
        </div>
      ))}
      {!!conflicts.length && (
        <div role="alert">
          {conflicts.map((e) => e.country.name).join(', ')} changed on another device. Showing the
          latest version. <button onClick={dismiss}>Dismiss</button>
        </div>
      )}
    </>
  )
  const owner = (
    <div className="atlas-owner">
      <span className="mono">My atlas</span>
      <AccountMenu viewer={viewer} />
    </div>
  )
  if (!editing && empty)
    return (
      <>
        {owner}
        <h1>
          Your world
          <br />
          starts <em>here.</em>
        </h1>
        <p>Where have you been?</p>
        {errors}
        {actions}
      </>
    )
  const visible = new Set(view.list.map((m) => m.country.code))
  const results = editing
    ? findCountries(catalog, query).filter((c) => !visited || visible.has(c.code))
    : []
  return (
    <div className={'country-panel' + (editing ? ' marking' : '') + (folded ? ' folded' : '')}>
      {!editing && owner}
      <div className="country-title">
        <h1 tabIndex={-1} ref={heading}>
          {editing ? 'Mark countries' : 'Your travels'}
        </h1>
        {editing && (
          <>
            <button
              className="fold-countries round"
              aria-label={folded ? 'Expand list' : 'Collapse list'}
              onClick={() => fold(!folded)}
            >
              {folded ? <ChevronUp /> : <ChevronDown />}
            </button>
            <button className="start-primary" onClick={done} disabled={saving || !!failed.length}>
              Done
            </button>
          </>
        )}
      </div>
      {stats}
      {errors}
      {editing ? (
        <>
          <div className="mark-status" role="status">
            {saving
              ? 'Saving…'
              : failed.length || conflicts.length
                ? ''
                : last
                  ? 'Saved · ' + last
                  : 'Select a country on the globe or in the list.'}
          </div>
          {detail ? (
            <Years
              key={detail.country.code}
              mark={detail}
              change={update}
              back={() => select(undefined)}
            />
          ) : (
            <div className="country-picker">
              <div className="country-search">
                <Search size={18} />
                <input
                  type="search"
                  aria-label="Find a country"
                  placeholder="Find a country or territory"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                {query && (
                  <button aria-label="Clear search" onClick={() => search('')}>
                    <X size={17} />
                  </button>
                )}
              </div>
              <div className="country-tabs">
                <button aria-pressed={!visited} onClick={() => showVisited(false)}>
                  All
                </button>
                <button aria-pressed={visited} onClick={() => showVisited(true)}>
                  Visited
                </button>
                <span>
                  {results.length} {results.length === 1 ? 'result' : 'results'}
                </span>
              </div>
              <ul className="country-list" key={query + visited}>
                {!results.length && (
                  <li className="no-countries">
                    {visited && !query
                      ? 'No countries marked yet.'
                      : 'No matches. Try another name or code.'}
                  </li>
                )}
                {results.map((country) => {
                  const mark = marks.get(country.code)
                  const marked = visible.has(country.code)
                  return (
                    <li key={country.code}>
                      <button onClick={() => pick(country)} aria-pressed={marked}>
                        <span className="country-tick">{marked && <Check size={16} />}</span>
                        <span>{country.name}</span>
                        {marked && (
                          <small>
                            {mark ? mark.years.join(', ') || 'Year unknown' : 'From journey'}
                          </small>
                        )}
                        {mark && <ChevronRight size={16} />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </>
      ) : (
        <>
          {!!view.years.length && (
            <div className="country-timeline" role="group" aria-label="Visit years">
              <button aria-pressed={!view.year} onClick={() => setYear(undefined)}>
                All time
              </button>
              {view.years.map((y) => (
                <button key={y} aria-pressed={y === view.year} onClick={() => setYear(y)}>
                  {y}
                </button>
              ))}
            </div>
          )}
          {!view.year && (
            <div className="country-legend">
              {!!view.years.length && (
                <span>
                  <i className="memory-scale" />
                  Recent to older
                </span>
              )}
              {view.list.some((m) => !m.years.length) && (
                <span>
                  <i style={{ background: unknownColor }} />
                  Year unknown
                </span>
              )}
            </div>
          )}
          <ul className="country-list summary-list">
            {view.list.map(({ country, years }) => (
              <li key={country.code}>
                <button
                  onClick={() => {
                    setEditing(true)
                    if (marks.has(country.code)) select(country.code)
                    else search(country.name)
                  }}
                >
                  <i style={{ background: view.colors.get(country.code) }} />
                  {country.name}
                  <small>{years.join(', ') || 'Year unknown'}</small>
                  <ChevronRight size={16} />
                </button>
              </li>
            ))}
            {view.trips.map((trip) => (
              <li key={trip.id} className="country-trip">
                {trip.title} · {trip.startDate}
                <small>{trip.stops.map((stop) => stop.place.name).join(' → ')}</small>
              </li>
            ))}
          </ul>
          {actions}
        </>
      )}
    </div>
  )
}
