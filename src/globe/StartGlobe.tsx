import { tr } from '../i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { StreetMode } from './streets'
import { Layers, LocateFixed, Minus, Plus } from 'lucide-react'
import { World, type Controls, type Island } from './World'
import { IslandSketch } from './IslandSketch'
import type { AtlasMap } from '../components/PersonalAtlas'
import type { Scene } from './layers'

const regions: Record<string, [number, number, number]> = {
  Europe: [15, 51, 2.1],
  Asia: [93, 35, 1.3],
  Africa: [18, 3, 1.5],
  Antarctica: [0, -82, 1.4],
  'North America': [-96, 41, 1.5],
  'South America': [-60, -19, 1.6],
  Oceania: [155, -20, 1.5],
}

export default function StartGlobe({
  controls,
  restoreCamera,
  playingStop,
  continent,
  dark,
  streets,
  locate,
  disable,
  countryColors,
  mark,
  visitCountry,
  journeys,
  focused,
  chooseJourney,
  island,
}: {
  dark: boolean
  island?: Island
} & Partial<AtlasMap>) {
  const local = useRef<Controls>(null)
  const ref = controls ?? local
  useEffect(() => {
    if (restoreCamera) ref.current?.fly(restoreCamera)
  }, [restoreCamera, ref])
  const [mode, setMode] = useState<StreetMode>('auto')
  const [options, toggle] = useState(false)
  const [failed, setFailed] = useState(false)
  // Repeated visits share a marker, but the player still visits each stop.
  const selected = playingStop ?? locate?.id
  const position = focused?.stops.find((s) => s.id === selected)?.place.position
  const activeStop =
    position &&
    focused?.stops.find(
      (s) => s.place.position[0] === position[0] && s.place.position[1] === position[1],
    )?.id
  const scene = useMemo<Scene>(
    () => ({
      theme: 'signature-atlas',
      level: 'world',
      dark,
      mode: 'Memory Fade',
      year: new Date().getFullYear(),
      trips: [],
      journeys,
      focused,
      activeStop,
      showPhotos: false,
    }),
    [dark, journeys, focused, activeStop],
  )
  useEffect(() => {
    if (failed) disable?.(true)
  }, [failed, disable])
  useEffect(() => {
    if (!continent || !regions[continent]) return
    const [lon, lat, zoom] = regions[continent]
    ref.current?.fly({ center: [lon, lat], zoom })
  }, [continent])
  if (failed)
    return (
      <div className="start-fallback">
        {island ? (
          <IslandSketch label={tr('lost.island')} discover={island.discover} />
        ) : (
          <img src="/globe.jpg" alt={tr('home.worldGlobe')} />
        )}
        <span role="status">{tr('atlas.interactiveMapUnavailableOnThisDevice')}</span>
      </div>
    )
  return (
    <>
      <World
        streetMode={streets ? mode : undefined}
        restoreMode={setMode}
        locate={locate}
        countryColors={countryColors}
        mark={mark}
        country={visitCountry}
        chooseJourney={chooseJourney}
        island={island}
        ref={ref}
        scene={scene}
        flat={false}
        failed={() => setFailed(true)}
      />
      <div className="start-zoom">
        <button aria-label={tr('atlas.zoomIn')} onClick={() => ref.current?.zoom(1)}>
          <Plus />
        </button>
        <button aria-label={tr('atlas.zoomOut')} onClick={() => ref.current?.zoom(-1)}>
          <Minus />
        </button>
        <button
          aria-label={tr(focused ? 'mobile.recenter' : 'atlas.worldView')}
          onClick={() => ref.current?.reset()}
        >
          <LocateFixed />
        </button>
      </div>
      {streets && (
        <>
          <div className="layer-switch">
            <button
              aria-expanded={options}
              aria-label={tr('mobile.layers')}
              onClick={() => toggle(!options)}
            >
              <Layers size={20} />
            </button>
            {options && (
              <div>
                {(['auto', 'atlas', 'street'] as const).map((value) => (
                  <button
                    key={value}
                    aria-pressed={mode === value}
                    onClick={() => {
                      setMode(value)
                      toggle(false)
                    }}
                  >
                    {tr(`mobile.${value}`)}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="street-credit">
            <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">
              OpenFreeMap
            </a>{' '}
            ·{' '}
            <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">
              © OpenMapTiles
            </a>{' '}
            ·{' '}
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
              © OpenStreetMap
            </a>
          </div>
        </>
      )}
      <a className="terrain-credit" href="/licenses/terrain.md" target="_blank" rel="noreferrer">
        Mapzen · Natural Earth · GeoNames
      </a>
      <div className="drag-note" aria-hidden="true">
        {tr('atlas.dragToExplore')}{' '}
        <svg
          viewBox="0 0 68 42"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <path d="M2 32Q49 48 61 4M48 13Q56 9 61 3L65 19" />
        </svg>
      </div>
    </>
  )
}
