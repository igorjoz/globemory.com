import { MapLegend } from './components/MapLegend'
import { ExploreControls } from './components/ExploreControls'
import { useAtlasImmersion } from './hooks/useAtlasImmersion'
import { photoUrl } from './domain/history'
import { polishDemo } from './data/demo.pl'
import { language, tr, label, countryName, quantity } from './i18n'
import { lazy, Suspense, useState, useMemo, useRef } from 'react'
import { Navigate, useParams, Link } from 'react-router-dom'
import {
  Search,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  Globe2,
  Images,
  Map as MapIcon,
  Minus,
  Moon,
  Palette,
  Plus,
  SlidersHorizontal,
  Sun,
  LocateFixed,
  Layers,
} from 'lucide-react'
import { World, type Controls } from './globe/World'
import { demoJournal } from './data/journal'
import { useJournal } from './hooks/useJournal'
import { JournalStatus } from './components/JournalStatus'
import {
  themes,
  type ReplayScope,
  type Camera,
  type ColoringMode,
  type Photo,
  type PrototypeTheme,
  type Trip,
} from './domain/model'
import {
  defaultFilters,
  filterTrips,
  statistics,
  timeSlice,
  yearOf,
  yearsOf,
} from './domain/history'
import { Memory, Reader, Picture } from './components/Memory'
import { AtlasTimeline } from './components/AtlasTimeline'
import { SignatureAtlas } from './prototypes/signature-atlas/SignatureAtlas'
import { SearchJournal, AtlasSettings } from './prototypes/signature-atlas/Discovery'
import { useAtlasSettings } from './hooks/useAtlasSettings'
import { capabilities, dailyMemory, surprise, replayFrames } from './domain/signature'
import { ModernAtlas } from './prototypes/modern-atlas/ModernAtlas'
import { LivingAtlas } from './prototypes/living-atlas/LivingAtlas'
import { AtlasSheet } from './components/AtlasSheet'
import { useAtlasNavigation } from './hooks/useAtlasNavigation'
import { useReplay } from './hooks/useReplay'
import { monthSlice } from './domain/atlas'
import { Timeline, type TimelineProps } from './components/Timeline'
import { Dialog } from './components/Dialog'
import { Journeys, ColorPicker, FilterForm } from './components/Tools'
import { directions } from './lab/directions'
import '@fontsource-variable/space-grotesk'
import '@fontsource-variable/dm-sans'
import './styles/explorer.css'
import './styles/responsive.css'
import '@fontsource-variable/caveat'
import './styles/atlas.css'
import './styles/atlas-mobile.css'
import './styles/signature.css'
const PhotoStory = lazy(() =>
  import('./prototypes/living-atlas/PhotoStory').then((m) => ({ default: m.PhotoStory })),
)

const Gallery = lazy(() => import('./components/Gallery'))
const starts: Record<PrototypeTheme, number> = {
  'modern-atlas': 13,
  'cinematic-earth': 11,
  'expedition-journal': 15,
  'living-atlas': 16,
  'signature-atlas': 16,
}
type Panel =
  | 'Designs'
  | 'Journeys'
  | 'Filters'
  | 'Map colors'
  | 'Album'
  | 'Search'
  | 'Atlas settings'
  | 'Place photos'
export default function Explorer({ demo = false }: { demo?: boolean }) {
  const { theme } = useParams()
  const { result, retry } = useJournal(demoJournal.listTrips)
  const variant = demo ? 'signature-atlas' : themes.find((t) => t === theme)
  if (!variant) return <Navigate to="/" replace />
  if (!result) return <JournalStatus />
  if (result.status === 'error' || !result.data.length) return <JournalStatus retry={retry} />
  return <Experience initial={result.data} theme={variant} demo={demo} />
}
function Experience({
  initial,
  theme,
  demo,
}: {
  initial: Trip[]
  theme: PrototypeTheme
  demo: boolean
}) {
  const cinema = theme === 'cinematic-earth',
    living = theme === 'living-atlas',
    field = theme === 'expedition-journal'
  const modern = theme === 'modern-atlas'
  const signature = theme === 'signature-atlas'
  const features = capabilities(theme)
  const atlas = features.countryNavigation || features.photoStories
  const settings = useAtlasSettings()
  const daily = dailyMemory(initial)
  const [scope, setScope] = useState<ReplayScope>({ kind: 'world' })
  const [month, setMonth] = useState(12)
  const [story, setStory] = useState<DOMRect>()
  const [night, setNight] = useState(() => {
    try {
      return localStorage.getItem('blue-hour') === 'true'
    } catch {
      return false
    }
  })
  const [tools, setTools] = useState(false)
  function changeLight() {
    setNight(!night)
    try {
      localStorage.setItem('blue-hour', String(!night))
    } catch {
      /* Preferences remain in memory. */
    }
  }
  const dark = cinema || (signature ? settings.dark : living && night)
  const [original, setTrips] = useState(initial)
  const lang = language()
  const trips = useMemo(
    () => (lang === 'pl' ? original.map(polishDemo) : original),
    [original, lang],
  )
  const years = useMemo(() => yearsOf(trips), [trips])
  const [chosenYear, setYear] = useState(years.at(-1)!)
  const [onlyYear, setOnlyYear] = useState(false)
  const [filters, setFilters] = useState(defaultFilters)
  const [mode, setMode] = useState<ColoringMode>('Memory Fade')
  const [flat, setFlat] = useState(false)
  const [pin, setPin] = useState(() =>
    signature && daily.photo ? daily.photo : (trips[starts[theme]] ?? trips[0]).cover,
  )
  const [panel, setPanel] = useState<Panel>()
  const [photo, setPhoto] = useState<Photo>()
  const [reading, setReading] = useState(false)

  const [failed, setFailed] = useState(false)
  const map = useRef<Controls>(null)
  const previous = useRef<Camera>(undefined)

  const filtered = useMemo(() => filterTrips(trips, filters), [trips, filters])
  const visible = useMemo(
    () => monthSlice(filtered, chosenYear, features.monthlyTimeline ? month : 12, onlyYear),
    [filtered, chosenYear, features.monthlyTimeline, month, onlyYear],
  )
  const frames = useMemo(
    () => (signature ? replayFrames(visible, scope) : filtered),
    [signature, visible, scope, filtered],
  )
  const { replay, setReplay, changeReplay, pause, phase, routeDuration } = useReplay(
    frames,
    theme,
    map,
  )
  const cursor = replay?.index
  const active = useMemo(
    () =>
      cursor === undefined
        ? visible
        : scope.kind === 'journey'
          ? frames.slice(Math.max(0, cursor), cursor + 1)
          : frames.slice(0, cursor + 1),
    [cursor, visible, frames, scope],
  )
  const selected =
    cursor === undefined
      ? (active.find((t) => t.id === pin.tripId) ?? active.at(-1))
      : active.at(-1)
  const fullTrip =
    scope.kind === 'journey' && selected
      ? (trips.find((t) => t.id === selected.id) ?? selected)
      : selected
  const focused =
    selected?.id === pin.tripId && !replay
      ? (selected.entries.find((e) => e.photo.id === pin.id)?.photo ?? pin)
      : selected?.cover
  const year = replay ? (selected ? yearOf(selected.startDate) : years[0] - 1) : chosenYear
  const nav = useAtlasNavigation(map, active, focused ?? pin, setPin)
  const country =
    features.countryNavigation && !reading && !replay ? nav.country?.country.code : undefined
  const level = replay ? (scope.kind === 'journey' ? 'journey' : 'world') : nav.level
  const showPhotos = !signature || settings.markers
  const traveling = !!replay && phase === 'flying'
  const finished = !!replay && phase === 'finished'
  const scene = useMemo(
    () => ({
      trips: traveling ? active.slice(0, -1) : active,
      theme,
      year,
      dark,
      mode,
      selected: traveling || finished ? undefined : selected,
      pin: traveling || finished ? undefined : focused,
      country,
      level,
      showPhotos,
      routeDuration,
    }),
    [
      active,
      theme,
      year,
      dark,
      mode,
      selected,
      focused,
      country,
      level,
      showPhotos,
      routeDuration,
      traveling,
      finished,
    ],
  )
  const canExplore = signature && !failed && !reading && !replay
  const immersion = useAtlasImmersion(canExplore)
  function previewPhoto(t: Trip, p: Photo) {
    immersion.show({
      title: p.place.name,
      detail: t.title,
      image: photoUrl(p),
      open: () => choose(t, p),
    })
  }
  function previewCountry(code: string) {
    const entry = active.flatMap((t) => t.entries).find((e) => e.place.country.code === code)
    if (entry)
      immersion.show({
        title: countryName(entry.place.country),
        image: photoUrl(entry.photo),
        open: () => nav.openCountry(code),
      })
  }
  const stats = useMemo(() => statistics(active), [active])
  const filtering = Object.values(filters).some(Boolean)
  const timeline: TimelineProps = {
    years,
    year,
    onlyYear,
    available: replay ? frames : filtered,
    replay,
    change: (next) => {
      if (!next || !replay) setScope({ kind: 'world' })
      changeReplay(next)
    },
    selectYear,
    toggle: (only) => {
      setOnlyYear(only)
      nav.clear()
      map.current?.reset()
    },
  }
  function startReplay(scope: ReplayScope) {
    setScope(scope)
    changeReplay({ index: -1, playing: true, speed: 1 })
  }
  function onMonth(m: number) {
    nav.clear()
    setMonth(m)
    const last = monthSlice(filtered, year, m, onlyYear).at(-1)
    if (last) setPin(last.cover)
  }
  function step(delta: number) {
    if (replay) {
      changeReplay({
        ...replay,
        index: (replay.index + delta + frames.length) % frames.length,
        playing: false,
      })
    } else if (active.length) choose(active[(index + delta + active.length) % active.length])
  }
  function world() {
    pause()
    nav.clear()
    map.current?.reset()
  }
  function returnFromStory() {
    setStory(undefined)
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('.print-cover')?.focus())
  }
  function selectYear(value: number) {
    if (replay) {
      const index = frames.findLastIndex((t) => yearOf(t.startDate) === value)
      changeReplay({ ...replay, index, playing: false })
    } else {
      nav.clear()
      setMonth(12)
      setYear(value)
      map.current?.reset()
      setPin(timeSlice(filtered, value, onlyYear).at(-1)?.cover ?? pin)
    }
  }
  function show(panel: Panel, photo?: Photo) {
    pause()
    setPhoto(photo)
    setPanel(panel)
  }
  function reset() {
    nav.clear()
    setMonth(12)
    setFilters(defaultFilters)
    setYear(years.at(-1)!)
    setOnlyYear(false)
    setScope({ kind: 'world' })
    setReplay(undefined)
    map.current?.reset()
  }
  function locate(p: Photo, zoom = 6) {
    if (signature && !replay) {
      setPanel(undefined)
      nav.openPlace(p)
      return
    }
    nav.clear()
    if (replay) {
      setScope({ kind: 'world' })
      setMonth(12)
      setReplay(undefined)
      setYear(year)
      setOnlyYear(false)
    }
    setPanel(undefined)
    setPin(p)
    map.current?.fly({ center: p.place.position, zoom })
  }
  function choose(t: Trip, p = t.cover, zoom?: number) {
    if (reading && selected?.id !== t.id) setReading(false)
    if (signature && replay) {
      pause()
      const index = frames.findIndex((frame) =>
        scope.kind === 'journey' ? frame.cover.id === p.id : frame.id === t.id,
      )
      if (index >= 0) changeReplay({ ...replay, index, playing: false })
      return
    }
    if (features.countryNavigation && !replay && !reading) {
      setPanel(undefined)
      if ((nav.level === 'journey' || nav.level === 'place') && selected?.id === t.id)
        nav.openPlace(p)
      else nav.openTrip(t, p)
      return
    }
    locate(p, zoom ?? (cinema ? 3.4 : living ? 3.5 : 4.7))
  }
  function openChapter() {
    if (!selected) return
    if (features.photoStories) {
      pause()
      const origin = document.querySelector('.print-cover img')?.getBoundingClientRect()
      if (origin) setStory(origin)
      return
    }
    previous.current = map.current?.read()
    pause()
    setReading(true)
    map.current?.frame(selected.route.points)
  }
  function closeChapter() {
    setReading(false)
    if (previous.current) map.current?.fly(previous.current)
  }
  function favorite() {
    if (!selected) return
    if (replay) {
      nav.clear()
      setMonth(12)
      setScope({ kind: 'world' })
      setReplay(undefined)
      setOnlyYear(false)
      setYear(year)
      setPin(selected.cover)
    }
    setTrips(original.map((t) => (t.id === selected.id ? { ...t, favorite: !t.favorite } : t)))
  }
  const index = selected ? active.indexOf(selected) : -1
  const close = () => setPanel(undefined)
  return (
    <main
      style={
        features.photoStories
          ? ({
              backgroundColor: 'var(--paper)',
              '--photo-light': focused?.tone,
            } as React.CSSProperties)
          : undefined
      }
      className={[
        'explorer',
        demo ? 'public-demo' : '',
        theme,
        features.photoStories ? 'photo-atlas' : '',
        atlas ? 'atlas-v2' : '',
        tools ? 'map-tools-open' : '',
        replay ? 'phase-' + phase : '',
        dark ? 'night' : '',
        reading ? 'reading' : '',
        replay ? 'replaying' : '',
      ].join(' ')}
    >
      <title>{'Globemory — ' + (demo ? 'Demo' : directions[theme].name)}</title>
      <header className="toolbar">
        <div className="trail">
          <Link
            to={demo ? '/' : '/design-lab'}
            aria-label={demo ? tr('home.globemoryHome') : 'Back to Design Lab'}
          >
            {atlas ? (
              <>
                <img src="/mark.svg" width="32" alt="" />
                <span>Globemory</span>
              </>
            ) : (
              <>
                <ArrowLeft size={17} />
                <span>Design Lab</span>
              </>
            )}
          </Link>
          {demo ? (
            <span className="demo-label mono">Demo</span>
          ) : (
            <button onClick={() => show('Designs')}>
              {directions[theme].name}
              <ChevronDown size={16} />
            </button>
          )}
        </div>
        <div className="tools">
          <button aria-label={tr('atlas.journeys')} onClick={() => show('Journeys')}>
            <BookOpen />
            <span>{tr('atlas.journeys')}</span>
          </button>
          <button aria-label={tr('atlas.album')} onClick={() => show('Album')}>
            <Images />
            <span>{tr('atlas.album')}</span>
          </button>
          {signature && !replay && (
            <button aria-label={tr('atlas.search')} onClick={() => show('Search')}>
              <Search />
              <span>{tr('atlas.search')}</span>
            </button>
          )}
          {!replay && !reading && (
            <button
              aria-label={signature ? tr('atlas.atlasSettings') : tr('atlas.filters')}
              className={filtering ? 'filtered' : ''}
              onClick={() => show(signature ? 'Atlas settings' : 'Filters')}
            >
              <SlidersHorizontal />
              <span>{signature ? tr('atlas.settings') : tr('atlas.filters')}</span>
            </button>
          )}
          {features.blueHour && (
            <button
              aria-label={dark ? tr('home.lightMode') : tr('home.darkMode')}
              title={dark ? tr('atlas.leaveBlueHour') : tr('home.blueHour')}
              onClick={
                signature ? () => settings.changeLighting(dark ? 'Day' : 'Blue hour') : changeLight
              }
            >
              {dark ? <Sun /> : <Moon />}
            </button>
          )}
        </div>
        {demo && (
          <div className="demo-account">
            <Link to="/login">
              <span>{tr('home.alreadyHaveAnAccount')}</span> {tr('home.signIn')}
            </Link>
            <Link className="create-globe" to="/register">
              {tr('home.createAccount')} <ArrowRight size={16} />
            </Link>
          </div>
        )}
      </header>
      <section className="stage">
        <div className="map-frame">
          <World
            ref={map}
            scene={scene}
            flat={flat}
            choose={immersion.exploring ? previewPhoto : choose}
            interrupt={pause}
            country={
              immersion.exploring
                ? previewCountry
                : features.countryNavigation && !reading && !replay
                  ? nav.openCountry
                  : undefined
            }
            failed={() => setFailed(true)}
          />
          {canExplore && <ExploreControls state={immersion} />}
          {signature && !failed && !reading && <MapLegend scene={scene} />}
          {immersion.exploring && (
            <a
              className="terrain-credit"
              href="/licenses/terrain.md"
              target="_blank"
              rel="noreferrer"
            >
              Mapzen · Natural Earth · GeoNames
            </a>
          )}
          {!failed && (
            <>
              {atlas && (
                <button
                  className="map-toggle round"
                  aria-expanded={tools}
                  aria-label={tr('atlas.mapControls')}
                  onClick={() => setTools(!tools)}
                >
                  <Layers size={18} />
                </button>
              )}
              <div className="map-buttons">
                <button
                  title={tr('atlas.zoomIn')}
                  aria-label={tr('atlas.zoomIn')}
                  onClick={() => map.current?.zoom(1)}
                >
                  <Plus />
                </button>
                <button
                  title={tr('atlas.zoomOut')}
                  aria-label={tr('atlas.zoomOut')}
                  onClick={() => map.current?.zoom(-1)}
                >
                  <Minus />
                </button>
                <button
                  title={tr('atlas.worldView')}
                  aria-label={tr('atlas.worldView')}
                  onClick={immersion.exploring ? () => map.current?.reset() : world}
                >
                  <LocateFixed />
                </button>
                {!signature && (
                  <button
                    title={flat ? tr('atlas.3dGlobe') : tr('atlas.2dMap')}
                    aria-label={flat ? tr('atlas.3dGlobe') : tr('atlas.2dMap')}
                    onClick={() => {
                      pause()
                      setFlat(!flat)
                    }}
                  >
                    {flat ? <Globe2 /> : <MapIcon />}
                    <small>{flat ? '3D' : '2D'}</small>
                  </button>
                )}
              </div>
              {!signature && (
                <button
                  className="colors"
                  onClick={() => show('Map colors')}
                  aria-label={tr('atlas.mapColors')}
                >
                  <Palette />
                  <span>{label(mode)}</span>
                  <ChevronDown size={14} />
                </button>
              )}
            </>
          )}
          {!reading && (
            <button className="summary" onClick={() => show('Journeys')}>
              {quantity('journeys', stats.Journeys)} <b>·</b>{' '}
              {quantity('countries', stats.Countries)} <b>·</b> {quantity('photos', stats.Photos)}
            </button>
          )}
        </div>
        {finished ? (
          <div className="replay-end">
            <div className="mono">
              {yearsOf(active)[0]} — {year}
            </div>
            <h1>
              {tr('atlas.everyJourneyLeaves')} <em>{tr('home.aTrace')}</em>
            </h1>
            <p>
              {scope.kind === 'journey' ? (
                quantity('stops', frames.length) + ' · ' + selected?.title
              ) : scope.kind === 'country' ? (
                quantity('visits', frames.length) + ' · ' + countryName(nav.country?.country)
              ) : (
                <>
                  {quantity('journeys', stats.Journeys)} · {quantity('countries', stats.Countries)}{' '}
                  · {quantity('continents', stats.Continents)}
                </>
              )}
            </p>
            <button className="primary" onClick={() => timeline.change()}>
              {tr('atlas.returnToAtlas')}
            </button>
          </div>
        ) : selected && focused ? (
          reading ? (
            <Reader
              trip={selected}
              open={(p) => show('Album', p)}
              locate={(p) => locate(p, 8)}
              close={closeChapter}
            />
          ) : atlas ? (
            <AtlasSheet key={signature ? level : 'atlas'} onStep={step}>
              {signature ? (
                <SignatureAtlas
                  trip={fullTrip ?? selected}
                  pin={focused}
                  nav={nav}
                  dailyLabel={
                    daily.photo?.id === focused.id && level === 'world' ? daily.label : undefined
                  }
                  count={replay ? frames.length : active.length}
                  replay={!!replay}
                  start={startReplay}
                  read={openChapter}
                  album={() => show('Place photos')}
                  step={step}
                  favorite={favorite}
                  surprise={() => {
                    const next = surprise(active, selected.id)
                    if (next) nav.openTrip(next)
                  }}
                />
              ) : modern ? (
                <ModernAtlas
                  trip={selected}
                  pin={focused}
                  nav={
                    replay
                      ? {
                          ...nav,
                          country: undefined,
                          level: 'world',
                          openPlace: (p) => locate(p, 8),
                          openCountry: () => locate(focused),
                        }
                      : nav
                  }
                  index={trips.indexOf(selected)}
                  count={replay ? filtered.length : active.length}
                  replay={!!replay}
                  read={openChapter}
                  open={(p) => show('Album', p)}
                  step={step}
                  favorite={favorite}
                />
              ) : (
                <LivingAtlas
                  trip={selected}
                  pin={focused}
                  trips={active}
                  replay={!!replay}
                  read={openChapter}
                  step={step}
                  favorite={favorite}
                  select={(p) => locate(p, 4)}
                />
              )}
            </AtlasSheet>
          ) : (
            <Memory
              trip={selected}
              theme={theme}
              pin={focused}
              index={index}
              count={active.length}
              replay={!!replay}
              read={openChapter}
              locate={(p) => locate(p, 7)}
              open={(p) => show('Album', p)}
              step={step}
              favorite={favorite}
            />
          )
        ) : (
          <div className="empty">
            {replay ? (
              tr('atlas.theJourneyBegins')
            ) : (
              <>
                <h2>{tr('atlas.noJourneysHere')}</h2>
                <button className="primary" onClick={reset}>
                  {tr('atlas.resetFiltersAndYear')}
                </button>
              </>
            )}
          </div>
        )}
        {!reading && field && selected && (
          <div className="filmstrip">
            {selected.entries
              .map((e) => e.photo)
              .map((p) => (
                <button
                  key={p.id}
                  title={p.place.name}
                  onClick={() => show('Album', p)}
                  aria-pressed={p.id === focused?.id}
                >
                  <Picture photo={p} />
                </button>
              ))}
          </div>
        )}
      </section>
      {!reading &&
        (atlas && !replay ? (
          <AtlasTimeline
            {...timeline}
            photographic={features.photographicTimeline}
            monthly={features.monthlyTimeline}
            canReplay={!signature || !!visible.length}
            selected={selected}
            month={features.monthlyTimeline ? month : 12}
            setMonth={onMonth}
            choose={(t) => {
              setMonth(12)
              choose(t)
            }}
          />
        ) : (
          <Timeline {...timeline} />
        ))}
      {features.photoStories && story && selected && focused && (
        <Suspense fallback={<div className="map-status">{tr('atlas.openingStory')}</div>}>
          <PhotoStory
            trip={fullTrip ?? selected}
            tilt={signature ? 1.25 : undefined}
            photo={focused}
            origin={story}
            close={returnFromStory}
            locate={(p) => {
              setStory(undefined)
              locate(p, 8)
            }}
            open={(p) => show('Album', p)}
          />
        </Suspense>
      )}
      {panel === 'Album' || panel === 'Place photos' ? (
        <Suspense fallback={<div className="map-status">{tr('atlas.openingAlbum')}</div>}>
          <Gallery
            trips={(reading || story) && selected ? [fullTrip ?? selected] : active}
            placePhotos={
              panel === 'Place photos'
                ? selected?.entries.find((e) => e.place.id === focused?.place.id)?.photos
                : undefined
            }
            initial={photo}
            close={close}
            locate={(p) => {
              setReading(false)
              setStory(undefined)
              locate(p, 7)
            }}
          />
        </Suspense>
      ) : (
        panel && (
          <Dialog key={panel} title={label(panel)} close={close}>
            {panel === 'Search' && <SearchJournal trips={active} nav={nav} close={close} />}
            {panel === 'Atlas settings' && (
              <AtlasSettings
                demo={demo}
                settings={settings}
                flat={flat}
                toggle={() => setFlat(!flat)}
                filters={() => show('Filters')}
                colors={() => show('Map colors')}
              />
            )}
            {panel === 'Designs' && (
              <>
                <h2>Switch design</h2>
                {themes.map((key) => (
                  <Link
                    className="trip-row"
                    key={key}
                    to={'/' + key}
                    onClick={() => {
                      if (replay) timeline.change()
                      close()
                    }}
                  >
                    <img src={directions[key].cover} alt="" />
                    <h3>{directions[key].name}</h3>
                    {key === theme && <Layers size={16} />}
                  </Link>
                ))}
                <Link to="/design-lab" className="back">
                  <ArrowLeft size={16} />
                  Design Lab
                </Link>
              </>
            )}
            {panel === 'Journeys' && (
              <Journeys
                trips={active}
                choose={(t) => {
                  setReading(false)
                  close()
                  choose(t)
                }}
              />
            )}
            {panel === 'Filters' && (
              <FilterForm
                trips={trips}
                value={filters}
                count={active.length}
                update={(f) => {
                  nav.clear()
                  setFilters(f)
                }}
                reset={reset}
                close={close}
              />
            )}
            {panel === 'Map colors' && (
              <ColorPicker
                mode={mode}
                theme={theme}
                years={yearsOf(active)}
                year={year}
                change={setMode}
              />
            )}
          </Dialog>
        )
      )}
    </main>
  )
}
