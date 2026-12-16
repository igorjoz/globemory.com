import { useState, type RefObject } from 'react'
import type { CameraSnapshot, Photo, Trip } from '../domain/model'
import { atlasBounds, countryHistory } from '../domain/atlas'
import type { Controls } from '../globe/World'

export function useAtlasNavigation(
  map: RefObject<Controls | null>,
  trips: Trip[],
  pin: Photo,
  setPin: (p: Photo) => void,
) {
  const [code, setCode] = useState<string>()
  const [level, setLevel] = useState<CameraSnapshot['level']>('world')
  const [stack, setStack] = useState<CameraSnapshot[]>([])
  const country = code ? countryHistory(trips, code) : undefined
  function push(next: CameraSnapshot['level']) {
    const camera = map.current?.read() ?? { center: pin.place.position, zoom: 2 }
    if (level !== next) setStack((history) => [...history, { ...camera, level, photo: pin, code }])
    setLevel(next)
  }
  function openCountry(id: string) {
    const history = countryHistory(trips, id)
    if (!history) return
    push('country')
    setCode(id)
    map.current?.frame(atlasBounds[id] ?? history.photos.map((p) => p.place.position))
  }
  function openTrip(t: Trip, p = t.cover) {
    push('journey')
    setCode(undefined)
    setPin(p)
    map.current?.frame(t.route.points)
  }
  function openPlace(p: Photo) {
    push('place')
    setCode(undefined)
    setPin(p)
    map.current?.fly({ center: p.place.position, zoom: 9 })
  }
  function back() {
    const last = stack.at(-1)
    if (!last) return
    setStack(stack.slice(0, -1))
    setCode(last.code)
    setLevel(last.level)
    setPin(last.photo)
    map.current?.fly({ center: last.center, zoom: last.zoom })
  }
  function clear() {
    setCode(undefined)
    setStack([])
    setLevel('world')
  }
  return {
    level,
    country,
    openCountry,
    openTrip,
    openPlace,
    back,
    clear,
    previous: stack.at(-1)?.level,
  }
}
