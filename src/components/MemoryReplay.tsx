import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, X } from 'lucide-react'
import { memoryFrames } from '../domain/memories'
import type { UserTrip } from '../domain/journal'
import type { ReplayScope } from '../domain/model'
import { journeyName } from '../domain/journeys'
import { tr, quantity, countryName } from '../i18n'
import { useReplayClock, type ReplayState } from '../hooks/useReplay'

type Playback = ReplayState & { scope: ReplayScope }
export function useMemoryReplay(trips: UserTrip[]) {
  const [state, set] = useState<Playback>()
  const scope = state?.scope
  const frames = useMemo(() => (scope ? memoryFrames(trips, scope) : []), [trips, scope])
  const frame = state && frames[state.index]
  function start(scope: ReplayScope) {
    set({ scope, index: 0, playing: true, speed: 1 })
  }
  function pause() {
    set((old) => old && { ...old, playing: false })
  }
  function exit() {
    set(undefined)
  }
  useReplayClock(state, frame ? 4600 : undefined, frames.length, (current) => {
    set({ ...current, index: current.index + 1, playing: current.index + 1 < frames.length })
  })
  return { state, frames, frame, start, pause, exit, set }
}
export function MemoryReplay({
  player,
  exit,
  story,
  photo,
}: {
  player: ReturnType<typeof useMemoryReplay>
  exit: () => void
  story: (id: string) => void
  photo: (t: UserTrip, id: string) => void
}) {
  const { state, frame, frames, set } = player
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) exit()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [exit])
  if (!state) return null
  const { index, speed, playing, scope } = state
  const seek = (i: number, play = false) => set({ ...state, index: i, playing: play })
  return (
    <section className="memory-player">
      <button className="country-back" onClick={exit}>
        <X size={16} />
        {tr('tools.exitReplay')}
      </button>
      <div className="memory-tools">
        <button aria-label={tr('tools.restart')} onClick={() => seek(0, true)}>
          <RotateCcw />
        </button>
        <button
          disabled={!index}
          aria-label={tr('memories.previous')}
          onClick={() => seek(index - 1)}
        >
          <ChevronLeft />
        </button>
        <button
          aria-label={tr(playing ? 'tools.pause' : 'tools.play')}
          onClick={() => seek(frame ? index : 0, !playing)}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        <button disabled={!frame} aria-label={tr('memories.next')} onClick={() => seek(index + 1)}>
          <ChevronRight />
        </button>
        <select
          aria-label={tr('tools.playbackSpeed')}
          value={speed}
          onChange={(e) => set({ ...state, speed: Number(e.target.value) })}
        >
          {[0.5, 1, 2].map((n) => (
            <option key={n} value={n}>
              {n}×
            </option>
          ))}
        </select>
      </div>
      <progress
        max={frames.length || 1}
        value={Math.min(index + 1, frames.length)}
        aria-label={tr('atlas.nowPlaying')}
      />
      {frame ? (
        <div aria-live="polite">
          <small>
            {index + 1} / {frames.length} · {countryName(frame.stop.place.country)}
          </small>
          <h2>{scope.kind === 'journey' ? frame.stop.place.name : journeyName(frame.trip)}</h2>
          <button className="text-action" onClick={() => story(frame.trip.id)}>
            {tr('atlas.openStory')}
          </button>
          {frame.photo && (
            <button className="replay-print" onClick={() => photo(frame.trip, frame.photo)}>
              <img alt={frame.stop.place.name} src={'/api/v1/photos/' + frame.photo + '/display'} />
            </button>
          )}
          {frame.stop.note && <p>{frame.stop.note}</p>}
        </div>
      ) : (
        <div role="status">
          <h2>{tr('memories.finished')}</h2>
          <p>{quantity(scope.kind === 'journey' ? 'stops' : 'journeys', frames.length)}</p>
        </div>
      )}
    </section>
  )
}
