import { useEffect, useState } from 'react'
import { Marker, type Map as WorldMap, type MapMouseEvent } from 'maplibre-gl'
import type { Coordinates } from '../domain/model'
import { tr } from '../i18n'

export interface PinRequest {
  initial?: Coordinates
  finish: (position?: Coordinates, country?: string) => void
}

export function PinPicker({ map, request }: { map: WorldMap; request: PinRequest }) {
  const [point, setPoint] = useState<Coordinates>()
  useEffect(() => {
    map.stop()
    const previous = { center: map.getCenter(), zoom: map.getZoom() }
    map.resize()
    if (request.initial)
      map.jumpTo({ center: request.initial, zoom: Math.min(14, map.getMaxZoom()) })
    const marker = new Marker({ color: '#c54e30', draggable: matchMedia('(pointer:fine)').matches })
      .setLngLat(map.getCenter())
      .addTo(map)
    const update = () => {
      const center = map.getCenter().wrap()
      marker.setLngLat(center)
      setPoint([+center.lng.toFixed(6), +center.lat.toFixed(6)])
    }
    const click = (e: MapMouseEvent) => {
      if (Number.isFinite(e.lngLat.lat) && Math.abs(e.lngLat.lat) <= 90) map.setCenter(e.lngLat)
    }
    const drag = () => map.setCenter(marker.getLngLat())
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        request.finish()
      }
    }
    update()
    map.on('move', update)
    map.on('click', click)
    marker.on('dragend', drag)
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('keydown', escape)
      map.off('move', update)
      map.off('click', click)
      marker.remove()
      map.resize().jumpTo(previous)
    }
  }, [map, request])
  return (
    <section className="pin-controls" aria-label={tr('pin.choose')}>
      <button autoFocus onClick={() => request.finish()}>
        {tr('plans.cancel')}
      </button>
      <div>
        {tr('pin.move')}
        <small>
          {point?.[1]}, {point?.[0]}
        </small>
      </div>
      <button
        className="pill"
        disabled={!point}
        onClick={() => {
          if (!point) return
          const country = map
            .queryRenderedFeatures(map.project(point), {
              layers: map.getLayer('fine-land') ? ['land', 'fine-land'] : ['land'],
            })
            .find((f) => f.properties.code)
          request.finish(point, country?.properties.code)
        }}
      >
        {tr('journey.useThisPlace')}
      </button>
    </section>
  )
}
