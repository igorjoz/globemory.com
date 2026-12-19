import { tr } from '../i18n'
import { useMemo, useRef, useState } from 'react'
import { LocateFixed, Minus, Plus } from 'lucide-react'
import { World, type Controls } from './World'
import type { AtlasMap } from '../components/PersonalAtlas'
import type { Scene } from './layers'

export default function StartGlobe({
  dark,
  countryColors,
  mark,
  journeys,
  focused,
  chooseJourney,
}: {
  dark: boolean
} & Partial<AtlasMap>) {
  const ref = useRef<Controls>(null)
  const [failed, setFailed] = useState(false)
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
      showPhotos: false,
    }),
    [dark, journeys, focused],
  )
  if (failed)
    return (
      <div className="start-fallback">
        <img src="/globe.jpg" alt={tr('home.worldGlobe')} />
        <span role="status">{tr('atlas.interactiveMapUnavailableOnThisDevice')}</span>
      </div>
    )
  return (
    <>
      <World
        countryColors={countryColors}
        mark={mark}
        chooseJourney={chooseJourney}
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
        <button aria-label={tr('atlas.worldView')} onClick={() => ref.current?.reset()}>
          <LocateFixed />
        </button>
      </div>
      <a className="terrain-credit" href="/licenses/terrain.md" target="_blank" rel="noreferrer">
        Mapzen · Natural Earth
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
