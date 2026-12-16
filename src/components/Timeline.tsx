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
            aria-label={replay.playing ? 'Pause' : 'Play'}
            onClick={() => change({ ...replay, playing: !replay.playing })}
          >
            {replay.playing ? <Pause /> : <Play />}
          </button>
          <button
            aria-label="Skip trip"
            disabled={replay.index === last}
            onClick={() => change({ ...replay, index: replay.index + 1 })}
          >
            <SkipForward />
          </button>
          <button
            aria-label="Playback speed"
            onClick={() => change({ ...replay, speed: replay.speed === 4 ? 1 : replay.speed * 2 })}
          >
            {replay.speed}×
          </button>
          <button aria-label="Restart" onClick={() => change(first)}>
            <RotateCcw />
          </button>
          <span>
            {replay.index + 1} / {available.length}
          </span>
          <button aria-label="Exit replay" onClick={() => change()}>
            <X />
          </button>
        </div>
      ) : (
        <button className="replay" disabled={last < 0} onClick={() => change(first)}>
          <Play size={15} fill="currentColor" /> Replay journeys
        </button>
      )}
      <nav aria-label="Timeline">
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
          {onlyYear ? 'Single year' : 'History'}
          <ChevronDown size={14} />
          <select
            aria-label="Timeline mode"
            value={onlyYear ? 'single' : 'history'}
            onChange={(e) => toggle(e.target.value === 'single')}
          >
            <option value="history">History</option>
            <option value="single">Single year</option>
          </select>
        </label>
      )}
    </footer>
  )
}
