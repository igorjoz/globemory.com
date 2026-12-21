import { expect, it, vi } from 'vitest'
import type { Map as WorldMap } from 'maplibre-gl'
import { returnToAtlas } from './streets'

function camera(zoom: number) {
  let end: (() => void) | undefined
  const map = {
    getZoom: () => zoom,
    stop: vi.fn(),
    once: (_: string, fn: () => void) => {
      end = fn
    },
    off: () => {
      end = undefined
    },
    setMaxZoom: vi.fn(),
    easeTo: vi.fn(),
  }
  const fade = vi.fn(),
    done = vi.fn()
  const interrupted = vi.fn()
  const cancel = returnToAtlas(
    map as unknown as WorldMap,
    { fade, dispose: vi.fn() },
    done,
    interrupted,
  )
  return {
    map,
    fade,
    done,
    cancel,
    interrupted,
    end: (level = 10) => {
      zoom = level
      end?.()
    },
  }
}

it('keeps street layers in place until the camera reaches the atlas limit', () => {
  vi.useFakeTimers()
  try {
    const { map, fade, done, end } = camera(15)
    expect(map.easeTo).toHaveBeenCalledWith({ zoom: 10, duration: 820 })
    expect(map.setMaxZoom).not.toHaveBeenCalled()
    expect(fade).not.toHaveBeenCalled()
    end()
    expect(map.setMaxZoom).toHaveBeenCalledWith(10)
    expect(fade).toHaveBeenCalledWith(true)
    expect(done).not.toHaveBeenCalled()
    vi.runAllTimers()
    expect(done).toHaveBeenCalledOnce()
  } finally {
    vi.useRealTimers()
  }
})

it('preserves a regional zoom and cancels pending layer removal on another switch', () => {
  const { map, fade, cancel } = camera(8)
  expect(map.easeTo).not.toHaveBeenCalled()
  expect(fade).toHaveBeenCalledWith(true)
  cancel()
  const flight = camera(17)
  flight.cancel()
  flight.end()
  expect(flight.map.setMaxZoom).not.toHaveBeenCalled()
  expect(flight.fade).not.toHaveBeenCalled()
})

it('keeps the user camera if a drag interrupts the zoom', () => {
  const flight = camera(15)
  flight.end(12)
  expect(flight.interrupted).toHaveBeenCalledOnce()
  expect(flight.map.setMaxZoom).not.toHaveBeenCalled()
  expect(flight.fade).not.toHaveBeenCalled()
})
