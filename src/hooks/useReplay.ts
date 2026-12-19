import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react'
import { useReducedMotion } from 'motion/react'
import type { Trip, Camera, PrototypeTheme } from '../domain/model'
import { capabilities } from '../domain/signature'
import { decodePhoto } from '../domain/atlas'
import type { Controls } from '../globe/World'

export interface ReplayState {
  index: number
  speed: number
  playing: boolean
}
type Phase = 'opening' | 'flying' | 'drawing' | 'memory' | 'finished'
export function useReplay(trips: Trip[], theme: PrototypeTheme, map: RefObject<Controls | null>) {
  const [replay, setReplay] = useState<ReplayState>()
  const [phase, setPhase] = useState<Phase>('opening')
  const saved = useRef<Camera | undefined>(undefined)
  const reduced = useReducedMotion()
  const trip = replay ? trips[replay.index] : undefined
  const cursor = replay?.index
  const speed = replay?.speed ?? 1
  const routeDuration = reduced ? 1 : Math.round(1400 / speed)
  function pause() {
    if (!replay?.playing) return
    if (phase === 'flying') map.current?.stop()
    setReplay({ ...replay, playing: false })
  }
  function changeReplay(next?: ReplayState) {
    if (replay?.playing && next && !next.playing && next.index === cursor && phase === 'flying')
      map.current?.stop()
    if (!replay && next) saved.current = map.current?.read()
    if (!next && saved.current) map.current?.fly(saved.current)
    if (next?.playing && phase === 'finished' && next.index === cursor)
      next = { ...next, index: -1 }
    if (next?.index !== cursor || !next) setPhase(next && next.index >= 0 ? 'flying' : 'opening')
    setReplay(next)
  }
  // Speed changes affect the next flight without replaying the current one.
  const beginFlight = useEffectEvent((target: Trip) => map.current?.travel(target, theme, speed))
  const drawingTime = useEffectEvent(() => routeDuration)
  // Moving the cursor always seeks, even when playback is paused.
  useEffect(() => {
    if (cursor === undefined) return
    if (!trip) {
      map.current?.reset()
      return
    }
    let canceled = false
    const ready = decodePhoto(trip.cover, '42vw')
    const fly = beginFlight(trip)
    const delay = drawingTime()
    Promise.resolve(fly).then(async () => {
      if (canceled) return
      if (!reduced) setPhase('drawing')
      await Promise.all([
        ready,
        new Promise((resolve) => {
          timer = window.setTimeout(resolve, delay)
        }),
      ])
      if (!canceled) setPhase('memory')
    })
    let timer: number
    return () => {
      canceled = true
      clearTimeout(timer)
    }
  }, [trip, cursor, map, reduced])
  useReplayClock(
    replay,
    phase === 'opening'
      ? 1100
      : phase === 'memory'
        ? capabilities(theme).photoStories
          ? 4600
          : 3400
        : undefined,
    trips.length,
    (current) => {
      if (current.index === trips.length - 1) {
        setPhase('finished')
        map.current?.reset()
        setReplay({ ...current, playing: false })
      } else {
        setPhase('flying')
        setReplay({ ...current, index: current.index + 1 })
      }
    },
  )
  return { replay, setReplay, changeReplay, pause, phase, routeDuration }
}

// A change of cursor, speed or phase invalidates the pending advance in either atlas.
export function useReplayClock<T extends ReplayState>(
  state: T | undefined,
  duration: number | undefined,
  count: number,
  advance: (current: T) => void,
) {
  const tick = useEffectEvent(advance)
  useEffect(() => {
    if (!state?.playing || duration === undefined || !count) return
    const timer = setTimeout(() => tick(state), duration / state.speed)
    return () => clearTimeout(timer)
  }, [state, duration, count])
}
