import { tr, quantity, language } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, History, Play } from 'lucide-react'
import type { TimelineProps } from './Timeline'
import { formatDate, yearOf } from '../domain/history'
import { changes } from '../domain/atlas'
import { Picture } from './Memory'
import type { Trip } from '../domain/model'

interface Props extends TimelineProps {
  photographic: boolean
  monthly: boolean
  canReplay?: boolean
  month: number
  selected?: Trip
  setMonth: (m: number) => void
  choose: (t: Trip) => void
}
export function AtlasTimeline({
  photographic,
  monthly,
  canReplay = true,
  years,
  year,
  onlyYear,
  available,
  selectYear,
  toggle,
  change,
  month,
  setMonth,
  choose,
  selected,
}: Props) {
  const months = Array.from({ length: 12 }, (_, i) =>
    new Date(2020, i, 1).toLocaleDateString(language(), { month: 'short' }),
  )
  const [expanded, setExpanded] = useState(false)
  const [hover, setHover] = useState<Trip>()
  const [small, setSmall] = useState(false)
  const rail = useRef<HTMLElement>(null)
  const current = available.filter((t) => yearOf(t.startDate) === year)
  const { first, returning } = changes(available, year, month)
  useEffect(() => {
    const node = rail.current
    if (!node || small) return
    const center = () =>
      node.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
    const observer = new ResizeObserver(center)
    observer.observe(node)
    return () => observer.disconnect()
  }, [year, small])
  useEffect(() => {
    if (!expanded) return
    const outside = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('.atlas-time')) setExpanded(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false)
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [expanded])
  const jump = (direction: number) => {
    const next = years[years.indexOf(year) + direction]
    if (next) selectYear(next)
  }
  return (
    <footer className={'atlas-time ' + (small ? 'compact' : '')}>
      <button
        className="replay"
        disabled={!available.length || !canReplay}
        onClick={() => change({ index: -1, playing: true, speed: 1 })}
      >
        <Play fill="currentColor" size={14} />
        {tr('atlas.replayJourneys')}
      </button>
      <nav
        ref={rail}
        aria-label={tr('atlas.timeline')}
        onMouseLeave={() => setHover(undefined)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault()
            jump(e.key === 'ArrowRight' ? 1 : -1)
            requestAnimationFrame(() =>
              rail.current?.querySelector<HTMLButtonElement>('[aria-current]')?.focus(),
            )
          }
        }}
      >
        {years.map((y) => {
          const trips = available.filter((t) => yearOf(t.startDate) === y)
          const cover = (trips.find((t) => t.id === selected?.id) ?? trips.at(-1))?.cover
          return (
            <button
              aria-label={String(y)}
              title={quantity('journeys', trips.length) + ' ' + tr('common.inYear') + ' ' + y}
              aria-expanded={expanded && y === year}
              key={y}
              aria-current={y === year ? 'date' : undefined}
              className={trips.length ? 'recorded' : ''}
              onClick={() => {
                selectYear(y)
                setExpanded(y !== year || !expanded)
                setHover(undefined)
              }}
              onFocus={() => setHover(trips.at(-1))}
              onBlur={() => setHover(undefined)}
              onPointerMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect()
                setHover(trips[Math.floor(((e.clientX - rect.x) / rect.width) * trips.length)])
              }}
            >
              {photographic && cover && <Picture photo={cover} />}
              {!photographic && (
                <span className="ticks">
                  {months.map((m, i) => (
                    <i
                      key={m}
                      className={
                        trips.some((t) => +t.startDate.slice(5, 7) === i + 1) ? 'recorded' : ''
                      }
                    />
                  ))}
                </span>
              )}
              <span>{y}</span>
            </button>
          )
        })}
      </nav>
      {!expanded && hover && (
        <div
          className="time-peek"
          style={{
            left:
              18 + (64 * years.indexOf(yearOf(hover.startDate))) / (years.length - 1 || 1) + '%',
          }}
        >
          <Picture photo={hover.cover} />
          <div>
            {hover.title}
            <small>
              {formatDate(hover.startDate)} · {quantity('stops', hover.entries.length)}
            </small>
          </div>
        </div>
      )}
      <label className="range">
        <History size={16} />
        {onlyYear ? tr('atlas.singleYear') : tr('atlas.history')}
        <ChevronDown size={14} />
        <select
          aria-label={tr('atlas.timelineMode')}
          value={onlyYear ? 'single' : 'history'}
          onChange={(e) => {
            toggle(e.target.value === 'single')
            setExpanded(false)
          }}
        >
          <option value="history">{tr('atlas.history')}</option>
          <option value="single">{tr('atlas.singleYear')}</option>
        </select>
      </label>
      <button
        className="fold"
        aria-label={tr('atlas.toggleTimeline')}
        aria-expanded={!small}
        onClick={() => {
          setSmall(!small)
          setExpanded(false)
        }}
      >
        {small ? <ChevronUp /> : <ChevronDown />}
      </button>
      {expanded && (
        <section className="time-detail">
          <button
            className="close-detail"
            aria-label={tr('atlas.collapseYear')}
            onClick={() => setExpanded(false)}
          >
            <ChevronDown />
          </button>
          <div>
            <strong>{year}</strong> · {quantity('newCountries', first)} ·{' '}
            {tr('common.revisited', { count: returning })}
          </div>
          {monthly && (
            <div className="month-track">
              <div>
                {months.map((m, i) => (
                  <button
                    key={m}
                    aria-label={m + ' ' + year}
                    aria-pressed={i === month - 1}
                    onClick={() => setMonth(i + 1)}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <input
                aria-label={tr('atlas.month')}
                type="range"
                min="1"
                max="12"
                value={month}
                onChange={(e) => setMonth(+e.target.value)}
              />
            </div>
          )}
          <div className="year-trips">
            {current.length
              ? current.map((trip) => (
                  <button
                    key={trip.id}
                    onClick={() => {
                      choose(trip)
                      setExpanded(false)
                    }}
                  >
                    <Picture photo={trip.cover} />
                    <span>
                      {trip.title}
                      <small>{formatDate(trip.startDate)}</small>
                    </span>
                  </button>
                ))
              : tr('atlas.noJourneysInThisYear')}
          </div>
        </section>
      )}
    </footer>
  )
}
