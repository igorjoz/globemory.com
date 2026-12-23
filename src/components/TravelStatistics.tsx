import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Info } from 'lucide-react'
import { countryName, label, language, locale, tr } from '../i18n'
import type { countryView } from '../domain/countries'
import type { CountryPlan, UserTrip } from '../domain/journal'
import type { Country } from '../domain/model'
import { journeyDate, journeyName } from '../domain/journeys'
import {
  historyStatistics,
  percentage,
  periodStatistics,
  type AnnualStatistics,
} from '../domain/statistics'
import '../styles/statistics.css'

type View = ReturnType<typeof countryView>
export interface StatsPage {
  section?: 'countries' | 'trips' | 'places' | 'photos' | 'unknown' | 'continent'
  continent?: string
  overviewScroll?: number
  group?: 'visited' | 'remaining' | 'planned'
}
interface Props {
  full: View
  view: View
  catalog: Country[]
  plans: CountryPlan[]
  page: StatsPage
  navigate: (page: StatsPage) => void
  year: (year?: number) => void
  country: (code?: string) => void
  trip: (id: string, photo?: string, stop?: string) => void
  edit: (trip?: UserTrip) => void
  wishlist: () => void
  scroll: { current: number }
}

function km(value: number) {
  return value.toLocaleString(locale(), { maximumFractionDigits: value < 1 ? 3 : 0 }) + ' km²'
}
function Bar({ ratio }: { ratio: number }) {
  return (
    <span className="travel-track">
      <i style={{ width: ratio * 100 + '%' }} />
    </span>
  )
}
function Charts({
  rows,
  selected,
  choose,
}: {
  rows: AnnualStatistics[]
  selected?: number
  choose: (year: number) => void
}) {
  const peak = Math.max(...rows.map((r) => r.visited))
  const total = rows.at(-1)!.cumulative
  const [hover, setHover] = useState<number>()
  const current = rows.find((r) => r.year === (hover ?? selected)) ?? rows.at(-1)!
  const describe = (r: AnnualStatistics) =>
    [
      r.year,
      tr('stats.new') + ' ' + r.discovered,
      tr('stats.returns') + ' ' + r.revisited,
      tr('stats.total') + ' ' + r.visited,
      tr('stats.until') + ' ' + r.cumulative,
    ].join(' · ')
  const column = 100 / rows.length
  const points = rows
    .map((r, i) => [(i + 0.5) * column, 96 - (r.cumulative / total) * 90].join(','))
    .join(' ')
  const strip = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const node = strip.current!
    const index = selected ? rows.findIndex((r) => r.year === selected) : rows.length - 1
    node.scrollLeft = (node.scrollWidth * (index + 0.5)) / rows.length - node.clientWidth / 2
  }, [selected, rows])
  return (
    <>
      <div className="travel-legend">
        <span>{tr('stats.new')}</span>
        <span>{tr('stats.returns')}</span>
      </div>
      <div className="travel-scroll" ref={strip}>
        <div style={{ minWidth: rows.length * 44 }}>
          <div className="travel-bars" onMouseLeave={() => setHover(undefined)}>
            {rows.map((r) => (
              <button
                key={r.year}
                aria-label={describe(r)}
                title={describe(r)}
                aria-pressed={selected === r.year}
                aria-disabled={!r.visited}
                tabIndex={r.visited ? 0 : -1}
                onMouseEnter={() => setHover(r.year)}
                onFocus={() => setHover(r.year)}
                onBlur={() => setHover(undefined)}
                onClick={() => r.visited && choose(r.year)}
              >
                <b>{r.visited}</b>
                <i style={{ height: (90 * r.revisited) / peak }} />
                <i style={{ height: (90 * r.discovered) / peak }} />
                <small>{r.year}</small>
              </button>
            ))}
          </div>
          <h3>{tr('stats.growth')}</h3>
          <div className="travel-line" onMouseLeave={() => setHover(undefined)}>
            <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
              <polygon points={points + ' ' + (100 - column / 2) + ',100 ' + column / 2 + ',100'} />
              <polyline points={points} vectorEffect="non-scaling-stroke" />
            </svg>
            {rows.map((r, i) => (
              <button
                key={r.year}
                title={describe(r)}
                aria-label={r.year + ' · ' + tr('stats.until') + ' ' + r.cumulative}
                aria-disabled={!r.visited}
                tabIndex={r.visited ? 0 : -1}
                aria-pressed={selected === r.year}
                onMouseEnter={() => setHover(r.year)}
                onFocus={() => setHover(r.year)}
                onBlur={() => setHover(undefined)}
                onClick={() => r.visited && choose(r.year)}
              >
                <i style={{ top: 96 - (r.cumulative / total) * 90 + '%' }}>
                  {(i === rows.length - 1 || current.year === r.year) && <b>{r.cumulative}</b>}
                </i>
                <small>{r.year}</small>
              </button>
            ))}
          </div>
        </div>
      </div>
      <p className="travel-caption">{describe(current)}</p>
    </>
  )
}

function RecordRow({
  title,
  entries,
  empty,
}: {
  title: string
  entries: ReactNode[]
  empty: string
}) {
  const [expanded, toggle] = useState(false)
  return (
    <div className="travel-record">
      <span>{title}</span>
      {entries.length ? expanded ? entries : entries[0] : <small>{empty}</small>}
      {entries.length > 1 && (
        <button onClick={() => toggle(!expanded)} aria-expanded={expanded}>
          {expanded ? tr('stats.less') : tr('stats.more') + ' (' + entries.length + ')'}
        </button>
      )}
    </div>
  )
}

export function TravelStatistics({
  full,
  view,
  catalog,
  plans,
  page,
  navigate,
  year,
  country,
  trip,
  edit,
  wishlist,
  scroll,
}: Props) {
  const history = useMemo(
    () => historyStatistics(full, catalog, plans),
    [full, catalog, plans, language()],
  )
  const { continents, area, photos, places } = useMemo(
    () => periodStatistics(view, catalog, history),
    [view, catalog, history, language()],
  )
  const { annual, unknown, totalArea, records, open, completed } = history
  const { section, continent, group = 'visited' } = page
  const count = view.list.length
  const total = catalog.length
  const all = tr('countries.allTime')
  const container = useRef<HTMLDivElement>(null)
  function scroller() {
    return (
      container.current!.closest<HTMLElement>('.journal-body,.start-copy') ?? container.current!
    )
  }
  useLayoutEffect(() => {
    const host = scroller()
    const frame = requestAnimationFrame(() => {
      host.scrollTop = scroll.current
    })
    const remember = () => {
      scroll.current = host.scrollTop
    }
    host.addEventListener('scroll', remember)
    return () => {
      cancelAnimationFrame(frame)
      host.removeEventListener('scroll', remember)
    }
  }, [section, continent, scroll])
  function go(next: StatsPage) {
    scroll.current = 0
    navigate({ ...next, overviewScroll: scroller().scrollTop })
  }
  function selectYear(value?: number) {
    year(value)
    scroller().scrollTop = 0
  }
  const countries = (list: Country[]) =>
    list.length ? (
      list.map((c) => (
        <button className="travel-row" key={c.code} onClick={() => country(c.code)}>
          {countryName(c)}
          <ChevronRight size={16} />
        </button>
      ))
    ) : (
      <p>{tr('stats.empty')}</p>
    )
  const period = (
    <select
      aria-label={tr('stats.period')}
      value={view.year ?? ''}
      onChange={(e) => selectYear(Number(e.target.value) || undefined)}
    >
      <option value="">{all}</option>
      {[...full.years].reverse().map((y) => (
        <option key={y}>{y}</option>
      ))}
    </select>
  )
  const firstVisits = new Set(
    full.list.filter((m) => m.years[0] === view.year).map((m) => m.country.code),
  )
  const region = continents.find((c) => c.name === continent)
  const headings = {
    countries: tr('countries.territories'),
    continent: label(continent ?? ''),
    trips: tr('atlas.journeys'),
    places: tr('journey.places'),
    photos: tr('common.photos'),
    unknown: tr('stats.unknown'),
  }
  const recordYears = (rows: AnnualStatistics[], key: 'visited' | 'discovered') =>
    rows.map((r) => (
      <button key={r.year} onClick={() => selectYear(r.year)}>
        {r.year} · {r[key]}
      </button>
    ))
  const recordCountry = (c: Country, value: string | number) => (
    <button key={c.code} onClick={() => country(c.code)}>
      {countryName(c)} · {value}
    </button>
  )
  const noData = tr('stats.empty')
  const noArea = totalArea ? noData : tr('stats.missing')
  const trips = view.trips.filter(
    (t) => section !== 'photos' || t.stops.some((s) => s.photoIds.length),
  )
  return (
    <div className="travel-stats" ref={container}>
      {section ? (
        <>
          <button
            className="country-back"
            onClick={() => {
              scroll.current = page.overviewScroll ?? 0
              navigate({})
            }}
          >
            <ChevronLeft size={16} />
            {tr('stats.tab')}
          </button>
          <h2>{headings[section]}</h2>
          <p>
            {section === 'unknown'
              ? all
              : group === 'planned'
                ? tr('stats.plans')
                : (view.year ?? all)}
          </p>
          {section === 'countries' && countries(view.list.map((m) => m.country))}
          {region && (
            <>
              <div className="country-tabs">
                {(['visited', 'remaining', 'planned'] as const).map((g, i) => (
                  <button
                    key={g}
                    aria-pressed={group === g}
                    onClick={() => navigate({ ...page, group: g })}
                  >
                    {
                      [
                        tr('countries.visited'),
                        view.year ? tr('stats.outside') : tr('stats.remaining'),
                        tr('plans.wantToVisit'),
                      ][i]
                    }
                  </button>
                ))}
              </div>
              {countries(
                region.countries.filter((c) =>
                  group === 'planned'
                    ? open.has(c.code)
                    : view.colors.has(c.code) === (group === 'visited'),
                ),
              )}
            </>
          )}
          {section === 'unknown' && !unknown.length && <p role="status">{tr('stats.dated')}</p>}
          {section === 'unknown' &&
            unknown.map(({ country: c }) => {
              const undated = full.trips.filter(
                (t) => !journeyDate(t) && t.stops.some((s) => s.place.country.code === c.code),
              )
              return (
                <div key={c.code}>
                  <button className="travel-row" onClick={() => country(c.code)}>
                    {countryName(c)}
                    <ChevronRight size={16} />
                  </button>
                  {undated.map((t) => (
                    <button className="text-action" key={t.id} onClick={() => edit(t)}>
                      {tr('countries.edit')} · {journeyName(t)}
                    </button>
                  ))}
                </div>
              )
            })}
          {(section === 'trips' || section === 'places' || section === 'photos') && (
            <>
              {!trips.length && <p>{noData}</p>}
              {trips.map((t) => (
                <section key={t.id}>
                  <button className="travel-row" onClick={() => trip(t.id)}>
                    {journeyName(t)}
                    <ChevronRight size={16} />
                  </button>
                  {section === 'places' &&
                    t.stops.map((s) => (
                      <button
                        className="text-action"
                        key={s.id}
                        onClick={() => trip(t.id, undefined, s.id)}
                      >
                        {s.place.name} · {countryName(s.place.country)}
                      </button>
                    ))}
                  {section === 'photos' && (
                    <div className="photo-grid">
                      {t.stops.flatMap((s) =>
                        s.photoIds.map((id, i) => (
                          <button
                            key={id}
                            onClick={() => trip(t.id, id)}
                            aria-label={tr('photo.openAt', { name: s.place.name, index: i + 1 })}
                          >
                            <img
                              alt=""
                              loading="lazy"
                              src={'/api/v1/photos/' + id + '/thumbnail'}
                            />
                          </button>
                        )),
                      )}
                    </div>
                  )}
                </section>
              ))}
              <button className="text-action" onClick={() => edit()}>
                {tr('journey.add')}
              </button>
              {!photos && section === 'photos' && (
                <button
                  className="text-action"
                  onClick={() => navigate({ ...page, section: 'trips' })}
                >
                  {tr('atlas.journeys')}
                </button>
              )}
            </>
          )}
        </>
      ) : (
        <>
          <div className="travel-heading">
            <h2>{tr('stats.title')}</h2>
            {period}
          </div>
          <button className="travel-hero" onClick={() => go({ section: 'countries' })}>
            <strong>{percentage(count, total)}</strong>
            <span>
              {tr('countries.territories')}
              <ChevronRight size={16} />
            </span>
            <Bar ratio={total ? count / total : 0} />
            <span>
              {count} / {total}
              <span>
                {tr('stats.remaining')} · {total - count}
              </span>
            </span>
          </button>
          {view.year && (
            <div className="travel-year-list">
              {view.list.map(({ country: c }) => (
                <button
                  key={c.code}
                  onClick={() => country(c.code)}
                  data-first={firstVisits.has(c.code)}
                >
                  {countryName(c)}{' '}
                  <small>{tr(firstVisits.has(c.code) ? 'stats.first' : 'stats.repeat')}</small>
                </button>
              ))}
            </div>
          )}
          {!count && (
            <button className="text-action" onClick={() => country()}>
              {tr('countries.markCountries')}
            </button>
          )}
          <details className="travel-area">
            <summary title={tr('stats.method')}>
              {tr('stats.land')} <Info size={15} />
              <strong>{totalArea && area !== undefined ? percentage(area, totalArea) : '—'}</strong>
            </summary>
            <p>{tr('stats.explain')}</p>
          </details>
          {area !== undefined && totalArea ? (
            <>
              <Bar ratio={area / totalArea} />
              <small>{km(area)}</small>
            </>
          ) : (
            <p>{tr('stats.missing')}</p>
          )}
          <div className="travel-counts">
            <button
              onClick={() =>
                container
                  .current!.querySelector('.travel-continents')
                  ?.scrollIntoView({ block: 'nearest' })
              }
            >
              <strong>
                {view.continents}/{continents.length}
              </strong>
              {tr('countries.continents')}
            </button>
            {(['trips', 'places', 'photos'] as const).map((key, i) => (
              <button key={key} onClick={() => go({ section: key })}>
                <strong>{[view.trips.length, places, photos][i]}</strong>
                {headings[key]}
              </button>
            ))}
          </div>
          {!full.trips.length && (
            <button className="text-action" onClick={() => edit()}>
              {tr('journey.add')}
            </button>
          )}
          <section>
            <small>{all}</small>
            <h2>{tr('stats.activity')}</h2>
            {annual.length ? (
              <Charts rows={annual} selected={view.year} choose={selectYear} />
            ) : (
              <p>{tr('stats.dates')}</p>
            )}
            {!!unknown.length && (
              <button className="travel-unknown" onClick={() => go({ section: 'unknown' })}>
                {tr('stats.unknown')} · {unknown.length}
                <br />
                {tr('stats.fill')} →
              </button>
            )}
          </section>
          <section className="travel-continents">
            <small>{view.year ?? all}</small>
            <h2>{tr('countries.continents')}</h2>
            {continents.map(({ name, countries, visited, ratio }) => (
              <button key={name} onClick={() => go({ section: 'continent', continent: name })}>
                <span>
                  {label(name)}
                  <strong>{percentage(visited, countries.length)}</strong>
                </span>
                <span>
                  <Bar ratio={ratio} />
                  <small>
                    {visited} / {countries.length}
                  </small>
                </span>
              </button>
            ))}
          </section>
          <section>
            <small>{all}</small>
            <h2>{tr('stats.records')}</h2>
            <RecordRow
              title={tr('stats.active')}
              entries={recordYears(records.active, 'visited')}
              empty={tr('stats.dates')}
            />
            <RecordRow
              title={tr('stats.discoveries')}
              entries={recordYears(records.discoveries, 'discovered')}
              empty={tr('stats.dates')}
            />
            {(['largest', 'smallest'] as const).map((k) => (
              <RecordRow
                key={k}
                title={tr(k === 'largest' ? 'stats.largest' : 'stats.smallest')}
                entries={records[k].map((c) => recordCountry(c, km(history.size(c))))}
                empty={noArea}
              />
            ))}
            <RecordRow
              title={tr('stats.years')}
              entries={records.years.map((m) =>
                recordCountry(m.country, tr('stats.yearsWithVisits') + ' · ' + m.years.length),
              )}
              empty={tr('stats.dates')}
            />
            <RecordRow
              title={tr('stats.places')}
              entries={records.places.map((c) => recordCountry(c, history.places.get(c.code)!))}
              empty={tr('journey.add')}
            />
          </section>
          <section>
            <small>{tr('stats.plans')}</small>
            <h2>{tr('stats.wishlist')}</h2>
            <button className="travel-wish" onClick={wishlist}>
              {plans.length ? (
                <>
                  <span>
                    {tr('plans.completed')} · {completed} / {plans.length}
                    <strong>{percentage(completed, plans.length)}</strong>
                  </span>
                  <Bar ratio={completed / plans.length} />
                  <span>
                    {tr('plans.wantToVisit')} · {open.size}
                    <ChevronRight size={16} />
                  </span>
                  {tr('stats.projection', { value: percentage(history.projected, total) })}
                </>
              ) : (
                tr('stats.emptyPlans') + ' →'
              )}
            </button>
          </section>
        </>
      )}
    </div>
  )
}
