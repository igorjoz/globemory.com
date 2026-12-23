import { useCallback, useEffect, useMemo, useState, type RefObject } from 'react'
import { useReducedMotion } from 'motion/react'
import type { Trip } from '../domain/model'
import type { Controls } from '../globe/World'

const stages = {
  a: [900, 950, 1100, 1300, 1450, 1100],
  b: [1150, 1150, 1250, 1300, 1450, 1300],
  c: [1300, 1400, 1450, 1400, 1550, 1500],
}
export type LandingVariant = keyof typeof stages
export function useLandingDemo(
  variant: LandingVariant | undefined,
  controls: RefObject<Controls | null>,
  ready: boolean,
  fixedPhase?: number,
) {
  const reduced = useReducedMotion()
  const [trips, setTrips] = useState<Trip[]>([])
  const [step, advance] = useState(0)
  const [stopped, stop] = useState(false)
  const phase = fixedPhase ?? (reduced ? 6 : step)
  const running = fixedPhase === undefined && !!variant && !stopped && phase < 6
  useEffect(() => {
    if (!variant) return
    let current = true
    import('../data/journal')
      .then((m) => m.demoJournal.listTrips())
      .then((all) => {
        if (current)
          setTrips(
            all.filter((t) =>
              ['2019-08-02', '2020-02-02', '2024-05-16', '2026-04-11'].includes(t.id),
            ),
          )
      })
      .catch(() => {
        if (current) stop(true)
      })
    return () => {
      current = false
      advance(0)
      stop(false)
      setTrips([])
    }
  }, [variant])
  const interrupt = useCallback(() => {
    if (!running) return
    stop(true)
    if (variant === 'b') controls.current?.stop()
  }, [running, variant, controls])
  useEffect(() => {
    if (!running || !variant || !ready || !trips.length) return
    // Keep a single visible-time clock. A slow render can skip a frame without
    // adding its delay to every subsequent step.
    const deadlines: number[] = []
    for (const delay of stages[variant]) deadlines.push((deadlines.at(-1) ?? 0) + delay)
    let elapsed = 0
    let start = performance.now()
    let timer: number
    function tick() {
      const current = elapsed + performance.now() - start
      const next = deadlines.findIndex((deadline) => deadline > current)
      if (next === -1) {
        advance(deadlines.length)
        return
      }
      advance(next)
      timer = window.setTimeout(tick, deadlines[next] - current)
    }
    const visibility = () => {
      clearTimeout(timer)
      if (document.hidden) {
        elapsed += performance.now() - start
        if (variant === 'b') controls.current?.stop()
      } else {
        start = performance.now()
        tick()
      }
    }
    if (!document.hidden) tick()
    document.addEventListener('visibilitychange', visibility)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [running, variant, ready, trips, controls])
  useEffect(() => {
    if (variant !== 'b' || !ready || !running || phase === 0) return
    const camera = controls.current?.read()
    if (camera) controls.current?.fly({ ...camera, center: [[-1, 4, 9, 13, 12][phase - 1], 36] })
  }, [phase, variant, controls, ready, running])
  const visible = useMemo(
    () => (variant ? trips.slice(0, Math.min(phase, 4)) : []),
    [variant, trips, phase],
  )
  const prints = !variant
    ? 0
    : variant === 'b'
      ? Math.min(3, phase)
      : variant === 'c'
        ? phase >= 5
          ? 2
          : 0
        : Math.max(0, phase - 3)
  return {
    phase,
    visible,
    prints,
    running,
    interrupt,
    reduced,
    loaded: !!trips.length,
    replay: () => {
      controls.current?.reset()
      advance(0)
      stop(false)
    },
  }
}
