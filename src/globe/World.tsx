import { PinPicker, type PinRequest } from './PinPicker'
import type { Country } from '../domain/model'
import { tr, language, countryName, quantity } from '../i18n'
import { returnToAtlas, streets, type StreetMode } from './streets'
import { journeyFrame } from '../domain/journeys'
import { useEffect, useLayoutEffect, useRef, useState, useImperativeHandle, type Ref } from 'react'
import { Map as WorldMap, setWorkerUrl, type MapMouseEvent } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useReducedMotion } from 'motion/react'
import { paintMarks, pinNames, style, updateScene, type Scene } from './layers'
import { days, formatDate, latestVisits, photoUrl } from '../domain/history'
import { mountAnnotations } from './annotations'
import { islandBounds, islandCenter, mountIsland } from './island'
import { placeHint } from './hint'
import { capabilities } from '../domain/signature'
import { routeCamera } from '../domain/camera'
import type { Camera, Coordinates, Photo, Trip, PrototypeTheme } from '../domain/model'

setWorkerUrl(workerUrl)
export interface Controls {
  stop: () => void
  travel: (trip: Trip, theme: PrototypeTheme, speed: number) => Promise<void>
  zoom: (step: number) => void
  reset: () => void
  fly: (camera: Camera) => void
  frame: (points: Coordinates[]) => void
  read: () => Camera | undefined
}
/** The uncharted island on the 404 page. Each visit flies closer to it. */
export interface Island {
  visits: number
  discover: () => void
}
interface Props {
  pinRequest?: PinRequest
  island?: Island
  streetMode?: StreetMode
  restoreMode?: (mode: StreetMode) => void
  locate?: { position: Coordinates }
  scene: Scene
  flat: boolean
  ref: Ref<Controls>
  chooseJourney?: (id: string) => void
  choose?: (trip: Trip, photo: Photo, zoom?: number) => void
  failed: () => void
  countryColors?: ReadonlyMap<string, string>
  mark?: (code: string) => void
  country?: (code: string) => void
  ready?: (value: boolean) => void
  interrupt?: () => void
}
interface Hint {
  x: number
  y: number
  name: string
  photo?: Photo
  trip?: Trip
}
function frameJourney(map: WorldMap, points: Coordinates[]) {
  const { clientWidth: w, clientHeight: h } = map.getContainer()
  const camera = routeCamera(points, Math.max(64, w - 64), Math.max(64, h - 48))
  if (points.length && points.every((p) => p[0] === points[0][0] && p[1] === points[0][1]))
    camera.zoom = Math.min(map.getMaxZoom(), 11)
  return camera
}
function overview(map: WorldMap, flat: boolean, photo?: Photo, uncharted = false): Camera {
  const { clientWidth: w, clientHeight: h } = map.getContainer()
  const target = Math.min(
    w * 0.45,
    h *
      (map.getContainer().closest('.cinematic-earth:not(.reading)')
        ? 0.49
        : map.getContainer().closest('.photo-atlas,.modern-atlas')
          ? 0.463
          : 0.442),
  )
  // Perspective at MapLibre’s default field of view, in CSS pixels.
  const d = h * 1.5
  const radius = target * (target / d + Math.sqrt(1 + (target / d) ** 2))
  const lat = uncharted ? islandCenter[1] : 36
  const zoom = Math.log2(
    flat
      ? Math.min(w, h * 1.65) / 512
      : (radius * Math.cos((lat * Math.PI) / 180) * 2 * Math.PI) / 512,
  )
  if (uncharted) return { center: islandCenter, zoom: zoom + 0.75 }
  return {
    center: flat
      ? [0, 10]
      : [photo && Math.abs(photo.place.position[0] - 12) > 48 ? photo.place.position[0] : 12, 36],
    zoom,
  }
}
export function World({
  ref,
  pinRequest,
  streetMode,
  restoreMode,
  locate,
  countryColors,
  scene,
  flat,
  choose,
  chooseJourney,
  failed,
  country,
  mark,
  interrupt,
  ready,
  island,
}: Props) {
  const annotations = useRef<HTMLDivElement>(null)
  const node = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<WorldMap>()
  useEffect(() => {
    ready?.(!!map)
  }, [map, ready])
  const [error, setError] = useState(false)
  const [hint, setHint] = useState<Hint>()
  const label = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()
  const openingPhoto = useRef(scene.theme === 'signature-atlas' ? scene.pin : undefined)
  const home = useRef(true)
  const framing = useRef(false)
  const uncharted = useRef(false)
  const framedTrip = useRef<Scene['focused']>(undefined)

  const callbacks = useRef({
    choose,
    chooseJourney,
    failed,
    country,
    countryColors,
    mark,
    interrupt,
    discover: island?.discover,
  })
  useEffect(() => {
    callbacks.current = {
      choose,
      chooseJourney,
      failed,
      country,
      countryColors,
      mark,
      interrupt,
      discover: island?.discover,
    }
  }, [choose, chooseJourney, failed, country, countryColors, mark, interrupt, island?.discover])
  useEffect(() => {
    const container = node.current!
    let world: WorldMap
    function fail() {
      setError(true)
      callbacks.current.failed()
    }
    const probe = document.createElement('canvas').getContext('webgl2')
    if (!probe) {
      fail()
      return
    }
    probe.getExtension('WEBGL_lose_context')?.loseContext()
    try {
      world = new WorldMap({
        container,
        style: style(),
        attributionControl: false,
        trackResize: false,
        minZoom: -1.5,
        maxZoom: 10,
        dragRotate: false,
        pitchWithRotate: false,
        maxPitch: 0,
        pixelRatio: Math.min(devicePixelRatio, 2),
        canvasContextAttributes: { antialias: false },
        renderWorldCopies: false,
      })
    } catch {
      fail()
      return
    }
    world.touchZoomRotate.disableRotation()
    world.jumpTo(overview(world, false, openingPhoto.current))
    world.on('error', (event) => {
      // Optional tiles can fail without making the journal or vector globe unusable.
      if (
        'sourceId' in event &&
        typeof event.sourceId === 'string' &&
        event.sourceId !== 'countries'
      ) {
        console.warn('Optional map source unavailable', event.sourceId, event.error)
        return
      }
      console.error(event.error)
      fail()
    })
    world.on('load', () => setMap(world))
    world.on('movestart', (event) => {
      if (event.originalEvent) {
        home.current = false
        framing.current = false
        callbacks.current.interrupt?.()
      }
      setHint(undefined)
    })
    world.on('webglcontextlost', fail)
    return () => {
      world.remove()
    }
  }, [])
  useEffect(() => {
    if (!map) return
    map.setProjection({ type: flat ? 'mercator' : 'globe' })
    const container = map.getContainer()
    let expanded = false
    let size = ''
    const resize = () => {
      // A detached map can receive one last observer notification.
      if (!container.isConnected || !container.clientWidth || !container.clientHeight) return
      // The observer also reports the initial size, which must not cut a flight short.
      const next = container.clientWidth + 'x' + container.clientHeight
      if (next === size) return
      size = next
      map.resize()
      if (container.closest('.picking-pin')) return
      const exploring = !!container
        .closest('main')
        ?.querySelector('.explore-toggle[aria-pressed=true]')
      const transition = expanded !== exploring
      expanded = exploring
      // Only the untouched overview scales with its container during exploration.
      if (transition && !home.current) return
      if (home.current) map.jumpTo(overview(map, flat, openingPhoto.current, uncharted.current))
      else if (framing.current && framedTrip.current)
        map.jumpTo(frameJourney(map, journeyFrame(framedTrip.current)))
    }
    const observer = new ResizeObserver(resize)
    observer.observe(container)
    function shade() {
      if (!map) return
      if (!container.clientHeight) return
      container.toggleAttribute('data-terrain', map.getZoom() >= 4 && !!map.getSource('heights'))
      const d = container.clientHeight * 1.5
      const radius =
        (512 * 2 ** map.getZoom()) / (2 * Math.PI * Math.cos((map.getCenter().lat * Math.PI) / 180))
      const size = radius / Math.sqrt(1 + (2 * radius) / d)
      container.parentElement!.style.setProperty(
        '--diameter',
        flat || size > container.clientWidth * 1.2 ? '0px' : 2 * size + 'px',
      )
    }
    resize()
    shade()
    map.on('idle', shade)
    map.on('move', shade)
    map.on('resize', shade)
    return () => {
      map.off('idle', shade)
      map.off('move', shade)
      map.off('resize', shade)
      observer.disconnect()
    }
  }, [map, flat])
  const lost = !!island
  const isle = useRef<ReturnType<typeof mountIsland>>(undefined)
  useEffect(() => {
    if (!map || lost === uncharted.current) return
    uncharted.current = lost
    home.current = true
    map.flyTo({
      ...overview(map, flat, openingPhoto.current, lost),
      duration: reduced ? 0 : 2400,
    })
  }, [map, lost, flat, reduced])
  useEffect(() => {
    if (!map || !lost) return
    const drawing = mountIsland(map, !!reduced, () => callbacks.current.discover?.())
    isle.current = drawing
    return () => {
      isle.current = undefined
      drawing.remove()
    }
  }, [map, lost, reduced])
  useEffect(() => {
    if (map && lost) isle.current?.paint(scene.dark)
  }, [map, lost, reduced, scene.dark])
  const visits = island?.visits
  useEffect(() => {
    if (!map || !visits) return
    home.current = false
    const { clientWidth, clientHeight } = map.getContainer()
    const { center, zoom } = routeCamera([...islandBounds], clientWidth, clientHeight)
    map.flyTo({ center, zoom: Math.min(3.6, zoom), duration: reduced ? 0 : 1100 })
  }, [map, visits, reduced])
  const stopNames = JSON.stringify(pinNames(scene))
  const [visibleMode, setVisibleMode] = useState(streetMode)
  const streetLayers = useRef<ReturnType<typeof streets>>(undefined)
  useLayoutEffect(() => {
    if (!map || !visibleMode) return
    const layers = streets(map, visibleMode, scene.dark, JSON.parse(stopNames))
    streetLayers.current = layers
    return () => {
      layers?.dispose()
      streetLayers.current = undefined
    }
  }, [map, visibleMode, scene.dark, stopNames, language()])
  useLayoutEffect(() => {
    if (!map) return
    const layers = streetLayers.current
    if (streetMode === 'atlas' && layers && !reduced) {
      return returnToAtlas(
        map,
        layers,
        () => setVisibleMode('atlas'),
        () => restoreMode?.(visibleMode ?? 'auto'),
      )
    }
    map.setMaxZoom(streetMode && streetMode !== 'atlas' ? 17 : 10)
    if (streetMode === visibleMode) layers?.fade(false)
    else setVisibleMode(streetMode)
  }, [map, streetMode, visibleMode, restoreMode, reduced, scene.dark, stopNames, language()])
  useEffect(() => {
    if (!map) return
    const previous = framedTrip.current
    framedTrip.current = scene.focused
    if (scene.focused) {
      const frame = journeyFrame(scene.focused)
      if (
        previous &&
        previous.id === scene.focused.id &&
        JSON.stringify(journeyFrame(previous)) === JSON.stringify(frame)
      )
        return
      home.current = false
      framing.current = true
      map.flyTo({
        ...frameJourney(map, frame),
        duration: reduced ? 0 : 900,
      })
    } else if (previous) {
      framing.current = false
      home.current = true
      map.easeTo({ ...overview(map, flat), duration: reduced ? 0 : 650 })
    }
  }, [map, scene.focused, reduced, flat])
  useEffect(() => {
    if (!map || !locate) return
    framing.current = false
    home.current = false
    map.easeTo({
      center: locate.position,
      zoom: Math.min(13, map.getMaxZoom()),
      duration: reduced ? 0 : 450,
    })
  }, [map, locate, reduced])
  useEffect(() => {
    if (map) paintMarks(map, countryColors)
  }, [map, countryColors])
  useEffect(() => {
    if (!map) return
    const detach = mountAnnotations(
      map,
      annotations.current!,
      scene,
      (photo, zoom) => {
        const trip = scene.trips.find((t) => t.id === photo.tripId)
        if (trip) callbacks.current.choose?.(trip, photo, zoom)
      },
      (id) => callbacks.current.chooseJourney?.(id),
    )
    map.getCanvas().setAttribute('aria-label', tr('home.worldGlobe'))
    const clear = updateScene(map, scene, !reduced)
    const visits = latestVisits(scene.trips)
    const photos = new Map(
      scene.trips.flatMap((t) => t.entries.map((e) => [e.photo.id, e.photo] as const)),
    )
    let hoverId: string | undefined
    function hover(id: string, value: boolean) {
      map?.setFeatureState({ source: 'countries', id }, { hover: value })
      if (map?.getSource('geography'))
        map.setFeatureState({ source: 'geography', sourceLayer: 'land', id }, { hover: value })
    }
    const reset = () => {
      if (hoverId !== undefined) hover(hoverId, false)
      hoverId = undefined
      map.getCanvas().style.cursor = ''
      setHint(undefined)
    }
    function pick(event: MapMouseEvent, click = false) {
      if (pinRequest || !map || map.isMoving() || (!click && matchMedia('(hover: none)').matches))
        return
      const { x, y } = event.point
      const area = click ? 9 : 4
      const point = map.queryRenderedFeatures(
        [
          [x - area, y - area],
          [x + area, y + area],
        ],
        { layers: ['places'] },
      )[0]
      const country = map.queryRenderedFeatures(event.point, {
        layers: map.getLayer('fine-land') ? ['land', 'fine-land'] : ['land'],
      })[0]
      if (!point && !country) {
        reset()
        return
      }
      const photo = point ? photos.get(point.properties.id) : visits.get(country?.properties.code)
      const trip = scene.trips.find((t) => t.id === photo?.tripId)
      const visited =
        country &&
        callbacks.current.country &&
        callbacks.current.countryColors?.has(country.properties.code)
      if (click) {
        reset()
        if (point?.properties.journey && callbacks.current.chooseJourney) {
          callbacks.current.chooseJourney(point.properties.journey)
          return
        }
        if (visited) {
          callbacks.current.country?.(country.properties.code)
          return
        }
        if (callbacks.current.mark && country) {
          callbacks.current.mark(country.properties.code)
          return
        }
        if (
          trip &&
          photo &&
          callbacks.current.country &&
          (!point || map.getZoom() < 3.7) &&
          !scene.country
        )
          callbacks.current.country(photo.place.country.code)
        else if (trip && photo) callbacks.current.choose?.(trip, photo)
        else {
          home.current = false
          framing.current = false
          callbacks.current.interrupt?.()
          map.easeTo({
            center: event.lngLat,
            zoom: Math.min(map.getMaxZoom(), map.getZoom() + 1),
            duration: reduced ? 0 : 500,
          })
        }
        return
      }
      if (hoverId !== country?.properties.code) {
        reset()
        if (country) {
          hoverId = String(country.properties.code)
          hover(hoverId, true)
        }
      }
      map.getCanvas().style.cursor =
        visited || photo || point?.properties.journey || callbacks.current.mark
          ? 'pointer'
          : 'zoom-in'
      setHint({
        name:
          photo?.place.name ??
          point?.properties.name ??
          countryName(country?.properties as Country | undefined),
        x,
        y,
        photo,
        trip,
      })
    }
    const click = (event: MapMouseEvent) => pick(event, true)
    map.on('mousemove', pick)
    map.on('mouseout', reset)
    map.on('click', click)
    return () => {
      detach()
      clear()
      reset()
      map.off('mousemove', pick)
      map.off('mouseout', reset)
      map.off('click', click)
    }
  }, [map, scene, reduced, language(), pinRequest])
  useLayoutEffect(() => {
    const el = label.current
    if (!el || !hint || !map) return
    const { clientWidth: width, clientHeight: height } = map.getContainer()
    // Measured before paint, since names and photo cards differ widely in size.
    const { x, y } = placeHint(
      hint,
      { width: el.offsetWidth, height: el.offsetHeight },
      { width, height },
    )
    el.style.left = x + 'px'
    el.style.top = y + 'px'
  }, [map, hint])
  useImperativeHandle(
    ref,
    () => ({
      stop() {
        map?.stop()
      },
      async travel(trip, theme, speed) {
        if (!map) return
        home.current = false
        const destination = trip.cover.place.position
        const delta = Math.abs(map.getCenter().lng - destination[0]) % 360
        const distance = Math.hypot(
          Math.min(delta, 360 - delta),
          map.getCenter().lat - destination[1],
        )
        const frame = routeCamera(
          trip.route.points,
          map.getContainer().clientWidth,
          map.getContainer().clientHeight,
        )
        const zoom = capabilities(theme).countryNavigation
          ? frame.zoom
          : theme === 'living-atlas'
            ? 4
            : 2.6
        const duration = reduced ? 0 : Math.min(2200, 800 + distance * 14) / speed
        map.stop()
        map.flyTo({
          center: capabilities(theme).countryNavigation ? frame.center : destination,
          zoom,
          duration,
        })
        if (map.isMoving()) await map.once('moveend')
      },
      zoom(step) {
        framing.current = false
        callbacks.current.interrupt?.()
        home.current = false
        map?.zoomTo(map.getZoom() + step)
      },
      reset() {
        if (map && framedTrip.current) {
          home.current = false
          framing.current = true
          map.easeTo({
            ...frameJourney(map, journeyFrame(framedTrip.current)),
            duration: reduced ? 0 : 650,
          })
          return
        }
        framing.current = false
        home.current = true
        if (map)
          map.easeTo({
            ...overview(map, flat, openingPhoto.current, uncharted.current),
            duration: reduced ? 0 : 900,
          })
      },
      read() {
        return map ? { center: map.getCenter().toArray(), zoom: map.getZoom() } : undefined
      },
      frame(points) {
        if (!map) return
        home.current = false
        const { clientWidth, clientHeight } = map.getContainer()
        const viewport = routeCamera(points, clientWidth, clientHeight)
        map.flyTo({ ...viewport, duration: reduced ? 0 : 1350 })
      },
      fly(camera) {
        home.current = false
        if (!map) return
        const diff = Math.abs(map.getCenter().lng - camera.center[0]) % 360
        const distance = Math.hypot(
          Math.min(diff, 360 - diff),
          map.getCenter().lat - camera.center[1],
        )
        map.flyTo({ ...camera, duration: reduced ? 0 : Math.min(2200, 800 + distance * 16) })
      },
    }),
    [map, flat, reduced],
  )
  return (
    <>
      {map && pinRequest && <PinPicker map={map} request={pinRequest} />}
      <div className="earth">
        <div className="world" ref={node} />
        <div className="sphere" />
        <div className="annotations" ref={annotations} />
        {error ? (
          <div className="map-status">{tr('atlas.unavailable')}</div>
        ) : !map ? (
          <div className="map-status" role="status">
            {tr('home.drawingTheWorld')}
          </div>
        ) : null}
      </div>
      {/* Outside .earth, whose oval mask on the start page would cut the label off. */}
      {hint && (
        <aside key={hint.name} ref={label} className="hint">
          {hint.photo && <img src={photoUrl(hint.trip?.cover ?? hint.photo)} alt="" />}
          <strong>{hint.name}</strong>
          {hint.trip && (
            <>
              <h3>{hint.trip.title}</h3>
              <small>
                {formatDate(hint.trip.startDate)} · {quantity('days', days(hint.trip))} ·{' '}
                {quantity('photos', hint.trip.entries.length)}
              </small>
              <p>{hint.trip.description}</p>
            </>
          )}
        </aside>
      )}
    </>
  )
}
