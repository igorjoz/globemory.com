import { tr } from '../i18n'
import { Play, Pause, SkipForward, RotateCcw, X, History, ChevronDown } from 'lucide-react'
import type { ReplayState as Replay } from '../hooks/useReplay'
import type { Trip } from '../domain/model'
import { yearOf } from '../domain/history'
export interface TimelineProps {
  years: number[]
  year: number
  onlyYear: boolean
  available: Trip[]
  selectYear: (year: number) => void
  toggle: (only: boolean) => void
  replay?: Replay
  change: (next?: Replay) => void
}
export function Timeline({
  years,
  year,
  onlyYear,
  available,
  selectYear,
  toggle,
  replay,
  change,
}: TimelineProps) {
  const first = { index: -1, playing: true, speed: replay?.speed ?? 1 }
  const last = available.length - 1
  const activeYears = new Set(available.map((t) => yearOf(t.startDate)))
  return (
    <footer className="timeline">
      {replay ? (
        <div className="playback">
          <button
            className="round primary"
            aria-label={replay.playing ? tr('tools.pause') : tr('tools.play')}
            onClick={() => change({ ...replay, playing: !replay.playing })}
          >
            {replay.playing ? <Pause /> : <Play />}
          </button>
          <button
            aria-label={tr('tools.skipTrip')}
            disabled={replay.index === last}
            onClick={() => change({ ...replay, index: replay.index + 1 })}
          >
            <SkipForward />
          </button>
          <button
            aria-label={tr('tools.playbackSpeed')}
            onClick={() => change({ ...replay, speed: replay.speed === 4 ? 1 : replay.speed * 2 })}
          >
            {replay.speed}×
          </button>
          <button aria-label={tr('tools.restart')} onClick={() => change(first)}>
            <RotateCcw />
          </button>
          <span>
            {replay.index + 1} / {available.length}
          </span>
          <button aria-label={tr('tools.exitReplay')} onClick={() => change()}>
            <X />
          </button>
        </div>
      ) : (
        <button className="replay" disabled={last < 0} onClick={() => change(first)}>
          <Play size={15} fill="currentColor" /> {tr('atlas.replayJourneys')}
        </button>
      )}
      <nav aria-label={tr('atlas.timeline')}>
        {years.map((y) => (
          <button
            key={y}
            className={activeYears.has(y) ? 'has-trips' : ''}
            aria-current={year === y ? 'date' : undefined}
            disabled={replay && !activeYears.has(y)}
            onClick={() => selectYear(y)}
          >
            {y}
          </button>
        ))}
      </nav>
      {!replay && (
        <label className="range">
          <History size={16} />
          {onlyYear ? tr('atlas.singleYear') : tr('atlas.history')}
          <ChevronDown size={14} />
          <select
            aria-label={tr('atlas.timelineMode')}
            value={onlyYear ? 'single' : 'history'}
            onChange={(e) => toggle(e.target.value === 'single')}
          >
            <option value="history">{tr('atlas.history')}</option>
            <option value="single">{tr('atlas.singleYear')}</option>
          </select>
        </label>
      )}
    </footer>
  )
}
