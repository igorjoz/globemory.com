import { plannedColor } from '../domain/mapLegend'
import {
  MemoryBrowser,
  MemoryTimeline,
  Daily,
  MemoryTools,
  type Browse,
  type Page,
} from './MemoryBrowser'
import { MemoryReplay, useMemoryReplay } from './MemoryReplay'
import { useMemoryReturn } from '../hooks/useMemoryReturn'
import { memories, ordered } from '../domain/memories'
import type { PinRequest } from '../globe/PinPicker'
import type { Controls } from '../globe/World'
import { PrivateViewer } from './JourneyPhotos'
import '../styles/memories.css'
import { TravelStatistics, type StatsPage } from './TravelStatistics'
import { JournalSheet, useJournalLayout } from './JournalSheet'
import { PhotoImport } from './PhotoImport'
import { formatDate } from '../domain/history'
import { tr, language, countryName, quantity, type Message } from '../i18n'
import { usePhotoUploads, type Upload } from './PhotoUploads'
import { lazy, Suspense, type ReactNode, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  Heart,
  BookOpen,
  Play,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ImagePlus,
  MapPinned,
  Route,
  Search,
  X,
  Trash2,
} from 'lucide-react'
import { AccountMenu } from '../Account'
import { ApiError, userJournal, type Viewer } from '../data/userJournal'
import type { Country, ReplayScope, Camera } from '../domain/model'
import type { UserJournal, UserTrip } from '../domain/journal'
import {
  aggregateVisits,
  projectVisits,
  countryView,
  findCountries,
  type Mark,
} from '../domain/countries'
import { useCountryMarks } from '../hooks/useCountryMarks'
import { Dialog } from './Dialog'

import { JourneyEditor } from './JourneyEditor'
import { JourneyDetails } from './JourneyDetails'
import { CountryPlans } from './CountryPlans'
import { countPlaces, journeyDate, journeyName } from '../domain/journeys'

const Story = lazy(() => import('./MemoryPages').then((m) => ({ default: m.Story })))
type AtlasMode = 'visited' | 'planned' | 'statistics'
export interface AtlasMap {
  legendYear?: number
  plans: boolean
  explore: boolean
  catalog: Country[]

  pinRequest?: PinRequest
  controls: React.RefObject<Controls | null>
  restoreCamera?: Camera
  playingStop?: string
  continent?: string
  viewer: Viewer
  mobile: boolean
  streets: boolean
  disable: (failed: boolean) => void
  locate?: { position: [number, number]; id: string }
  journeys?: UserTrip[]
  focused?: UserTrip
  chooseJourney?: (id: string) => void
  countryColors: Map<string, string>
  mark?: (code: string) => void
  visitCountry?: (code: string) => void
}

function Years({
  mark,
  change,
  back,
}: {
  mark: Mark
  change: (country: Country, years?: number[]) => void
  back: () => void
}) {
  const { country, years } = mark
  const [editing, setEditing] = useState<number>()
  const [value, setValue] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState<Message | ''>('')
  const input = useRef<HTMLInputElement>(null)
  function edit(year?: number) {
    setEditing(year)
    setValue(year?.toString() ?? '')
    setError('')
    input.current?.focus()
  }
  function remove() {
    change(country)
    back()
  }
  const now = new Date().getUTCFullYear()
  return (
    <div className="visit-years">
      <button className="country-back" onClick={back}>
        <ChevronLeft size={17} /> {tr('countries.countries')}
      </button>
      <h2>{countryName(country)}</h2>
      <p>{tr('countries.yearsVisited')}</p>
      <div className="year-chips">
        {!years.length && <span>{tr('countries.yearUnknown')}</span>}
        {years.map((year) => (
          <div key={year}>
            <button aria-label={tr('countries.edit') + ' ' + year} onClick={() => edit(year)}>
              {year}
            </button>
            <button
              aria-label={tr('journey.remove') + ' ' + year}
              onClick={() => {
                change(
                  country,
                  years.filter((y) => y !== year),
                )
                edit()
              }}
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const year = Number(value)
          if (!/^\d{1,4}$/.test(value) || year < 1 || year > now)
            return setError('countries.invalidYear')
          if (years.includes(year) && year !== editing) return setError('countries.duplicateYear')
          change(country, [...years.filter((y) => y !== editing), year])
          edit()
        }}
      >
        <input
          ref={input}
          aria-label={tr('countries.visitYear')}
          placeholder={tr('countries.year')}
          inputMode="numeric"
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setError('')
          }}
        />
        <button className="start-primary">
          {editing ? tr('countries.saveYear') : tr('countries.addYear')}
        </button>
        {editing && (
          <button type="button" onClick={() => edit()}>
            {tr('plans.cancel')}
          </button>
        )}
      </form>
      {error && <p role="alert">{tr(error, { now })}</p>}
      <button
        className="country-remove"
        onClick={() => (years.length ? setConfirm(true) : remove())}
      >
        <Trash2 size={16} /> {tr('countries.removeCountry')}
      </button>
      {confirm && (
        <Dialog
          title={tr('countries.removeCountry')}
          close={() => setConfirm(false)}
          className="start-preview"
        >
          <h2>{tr('common.confirmCountry', { name: countryName(country) })}</h2>
          <p>{tr('countries.removeWarning')}</p>
          <button className="start-primary" onClick={remove}>
            {tr('countries.removeCountry')}
          </button>
          <button className="country-back" onClick={() => setConfirm(false)}>
            {tr('plans.cancel')}
          </button>
        </Dialog>
      )}
    </div>
  )
}

interface Props {
  viewer: Viewer
  journal: UserJournal
  catalog: Country[]
  onMap: (map?: AtlasMap) => void
}
export function PersonalAtlas({ viewer, journal, catalog, onMap }: Props) {
  const { marks, change, saving, failed, conflicts, dismiss } = useCountryMarks(journal.countries)
  const [editing, setEditing] = useState(false)
  const [selected, select] = useState<string>()
  const [year, setYear] = useState<number>()
  const [query, search] = useState('')
  const [visited, showVisited] = useState(false)
  const [folded, fold] = useState(false)
  const [last, setLast] = useState<Country>()
  const [trips, setTrips] = useState(journal.trips)
  const uploads = usePhotoUploads(trips, (updated) =>
    setTrips((old) => old.map((t) => (t.id === updated.id ? updated : t))),
  )
  const [plans, setPlans] = useState(journal.plans)
  const [mode, setMode] = useState<AtlasMode>('visited')
  const planning = mode === 'planned'
  const statistics = mode === 'statistics'
  const [statsPage, navigate] = useState<StatsPage>({})
  const scroll = useRef(0)
  const [entry, setEntry] = useState<{ photo?: string; stop?: string }>({})
  function statisticsTab() {
    setMode('statistics')
    setActive(undefined)
    navigate({})
    scroll.current = 0
    syncPlans()
  }
  const [destination, setDestination] = useState<Country>()
  const [journeyList, showJourneys] = useState(!!trips.length)
  const [active, setActive] = useState<string>()
  const [editor, setEditor] = useState<{ trip?: UserTrip; preferred?: string }>()
  const [files, importFiles] = useState<File[]>()
  const [planError, setPlanError] = useState(false)
  const refreshId = useRef(0)
  async function refreshPlans() {
    const id = ++refreshId.current
    const rows = await userJournal.listPlans()
    if (id === refreshId.current) {
      setPlans(rows)
      setPlanError(false)
    }
  }
  function syncPlans() {
    void refreshPlans().catch(() => setPlanError(true))
  }
  const wasSaving = useRef(false)
  useLayoutEffect(() => {
    if (wasSaving.current && !saving) syncPlans()
    wasSaving.current = saving
  }, [saving])
  const [browse, updateBrowse] = useState<Browse>({ filter: {} })
  const [storyId, setStory] = useState<string>()
  const [picture, setPicture] = useState<{ trip: string; id: string }>()
  const [savingHeart, setSavingHeart] = useState(false)
  const [heartFailed, setHeartFailed] = useState(false)
  async function favorite(trip: UserTrip) {
    setSavingHeart(true)
    setHeartFailed(false)
    try {
      const changed = await userJournal.setFavorite(trip, !trip.favorite)
      setTrips((old) => old.map((t) => (t.id === changed.id ? changed : t)))
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) await reload().catch(() => {})
      else await uploads.refresh(trip.id).catch(() => {})
      setHeartFailed(true)
    } finally {
      setSavingHeart(false)
    }
  }
  const filter = editing ? undefined : year
  const visits = useMemo(() => aggregateVisits([...marks.values()], trips), [marks, trips])
  const full = useMemo(() => projectVisits(visits, trips), [visits, trips, language()])
  const standard = useMemo(
    () => (filter ? projectVisits(visits, trips, filter) : full),
    [visits, trips, filter, full],
  )
  useLayoutEffect(() => {
    if (year && !visits.years.includes(year)) setYear(undefined)
  }, [year, visits])
  const planned = useMemo(
    () => new Map(plans.filter((p) => !p.completedAt).map((p) => [p.code, plannedColor])),
    [plans],
  )
  const view = useMemo(() => {
    if (editing || planning || statistics) return standard
    const f = browse.filter
    if (!f.favorite && !f.undated && !f.history && !f.month) return standard
    return { ...memories(trips, [...marks.values()], year, f), year, years: visits.years }
  }, [standard, editing, planning, statistics, browse.filter, trips, marks, year, visits])
  const focused = trips.find((t) => t.id === active)
  const storyTrip = trips.find((t) => t.id === storyId)
  const pictureTrip = trips.find((t) => t.id === picture?.trip)
  const player = useMemoryReplay(focused ? trips : view.trips)
  const playing = !!player.state
  const page = browse.page
  const browsing = page && !editing && !planning && !statistics && !focused
  const replayRoute = player.frame?.route
  const countryCode = page && page.kind !== 'search' ? page.code : undefined
  const displayed = useMemo(
    () =>
      countryCode && !focused && !planning && !editing && !statistics
        ? view.trips.filter((t) => t.stops.some((s) => s.place.country.code === countryCode))
        : view.trips,
    [countryCode, focused, planning, editing, statistics, view.trips],
  )
  const layout = useJournalLayout()
  const [pinRequest, setPinRequest] = useState<PinRequest>()
  useLayoutEffect(() => {
    if (layout.fallback) setPinRequest(undefined)
  }, [layout.fallback])
  const [position, setPosition] = useState(1)
  function visit(next: Page) {
    nav.push({ browse, year })
    updateBrowse({ ...browse, page: next })
  }
  function back() {
    const prev = nav.pop()
    updateBrowse(prev?.browse ?? { filter: {} })
    setYear(prev?.year)
  }
  function closeTrip() {
    setActive(undefined)
    setEntry({})
    nav.pop()
  }
  function play(scope: ReplayScope) {
    nav.push()
    setEntry((old) => ({ stop: old.stop }))
    player.start(scope)
  }
  function exitReplay() {
    player.exit()
    nav.pop()
  }
  function story(id: string) {
    if (playing) player.pause()
    setStory(id)
  }
  function photo(t: UserTrip, id: string) {
    if (playing) player.pause()
    setPicture({ trip: t.id, id })
  }
  const browserProps = {
    browse,
    update: updateBrowse,
    visit,
    trips: view.trips,
    list: view.list,
    play,
  }
  useLayoutEffect(() => {
    if (!browsing || page.kind === 'search' || !page.code || view.colors.has(page.code)) return
    if (page.kind === 'country') back()
    else updateBrowse({ ...browse, page: { kind: 'album' } })
  }, [browsing, page, view])
  const [locate, showStop] = useState<AtlasMap['locate']>()
  useLayoutEffect(() => {
    if (!trips.length && (browse.filter.favorite || browse.filter.undated))
      updateBrowse({ ...browse, filter: {} })
  }, [trips.length, browse])
  const hasData = marks.size > 0 || trips.length > 0 || plans.some((p) => !p.completedAt)
  const showingStats = statistics && !editing && !focused
  const mobile = layout.mobile && (hasData || planning || editing || statistics)
  const screenKey = playing
    ? 'replay'
    : browsing
      ? page.kind + (countryCode ?? '')
      : showingStats
        ? 'statistics'
        : planning
          ? 'plans' + (destination?.code ?? '')
          : editing
            ? 'countries' + (selected ?? '')
            : (focused?.id ?? 'overview')
  useLayoutEffect(() => {
    setPosition(
      !playing && (editing || planning || showingStats || browsing || (focused && entry.stop))
        ? 2
        : 1,
    )
    showStop(undefined)
    document.querySelector('.start-copy')?.scrollTo(0, 0)
  }, [screenKey])
  const nav = useMemoryReturn<{ browse: Browse; year?: number }>(position, setPosition)
  const empty = !full.list.length
  const detail = selected ? catalog.find((c) => c.code === selected) : undefined
  function openTrip(id: string, photo?: string, stop?: string) {
    if (!focused) nav.push()
    setHeartFailed(false)
    if (planning) setMode('visited')
    setEntry({ photo, stop })
    showStop(undefined)
    setPosition(1)
    setEditing(false)
    select(undefined)
    setActive(id)
    if (!trips.length || editing) showJourneys(true)
    setLast(undefined)
    search('')
    showVisited(false)
    fold(false)
    if (editing && !statistics) setYear(undefined)
  }
  function saved(trip: UserTrip, files: Upload[]) {
    if (files.length) uploads.enqueue(files)
    setTrips((old) => [...old.filter((t) => t.id !== trip.id), trip])
    if (!statistics && !focused && !page && year && Number(journeyDate(trip)?.slice(0, 4)) !== year)
      setYear(undefined)
    setEditor(undefined)
    openTrip(trip.id)
    syncPlans()
  }
  async function reload() {
    const latest = await userJournal.listTrips()
    setTrips(latest)
    if (!latest.length) showJourneys(false)
    if (year && !countryView([...marks.values()], latest, year).year) setYear(undefined)
    if (focused) closeTrip()
    setEditor(undefined)
    syncPlans()
  }
  const editorDialog = editor && (
    <JourneyEditor
      picking={!!pinRequest}
      pickPin={
        layout.fallback
          ? undefined
          : (request) =>
              setPinRequest({
                ...request,
                finish: (position, code) => {
                  setPinRequest(undefined)
                  request.finish(position, code)
                },
              })
      }
      catalog={catalog}
      {...editor}
      close={() => setEditor(undefined)}
      saved={saved}
      reload={reload}
    />
  )
  const modes = (
    <div className="country-tabs atlas-modes" role="group" aria-label={tr('countries.atlasView')}>
      <button aria-pressed={mode === 'visited'} onClick={() => setMode('visited')}>
        {tr('countries.visited')}
      </button>
      <button
        aria-pressed={planning}
        onClick={() => {
          setMode('planned')
          syncPlans()
        }}
      >
        {tr('plans.wantToVisit')}
      </button>
      <button aria-pressed={statistics} onClick={statisticsTab}>
        {tr('stats.tab')}
      </button>
    </div>
  )
  const toggle = useRef<HTMLButtonElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  function update(country: Country, years?: number[]) {
    setLast(country)
    change(country, years)
  }
  function pick(country: Country) {
    if (marks.has(country.code) || view.colors.has(country.code)) {
      select(country.code)
      fold(false)
    } else {
      update(country, [])
      select(undefined)
    }
  }
  const countryRef = useRef((code: string) => visit({ kind: 'country', code }))
  useLayoutEffect(() => {
    countryRef.current = (code) => visit({ kind: 'country', code })
  })
  const pickRef = useRef(pick)
  const openRef = useRef(openTrip)
  useLayoutEffect(() => {
    pickRef.current = pick
    openRef.current = openTrip
  })
  useLayoutEffect(() => {
    onMap({
      controls: nav.controls,
      legendYear: view === standard ? view.year : undefined,
      plans: planning || (showingStats && statsPage.group === 'planned'),
      explore: !playing && !editing && !editor && !files && !pinRequest,
      catalog,
      restoreCamera: nav.restoreCamera,
      viewer,
      mobile,
      disable: layout.disable,
      pinRequest,
      streets: layout.streets && (hasData || !!pinRequest),
      locate: playing ? undefined : locate,
      playingStop: player.frame?.stop.id,
      continent: showingStats ? statsPage.continent : undefined,
      countryColors:
        planning || (showingStats && statsPage.group === 'planned') ? planned : view.colors,
      journeys: !planning && !editing ? displayed : undefined,
      focused: playing ? replayRoute : !planning && !editing ? focused : undefined,
      chooseJourney: !playing && !planning && !editing ? (id) => openRef.current(id) : undefined,
      mark: planning
        ? (code) => setDestination(catalog.find((c) => c.code === code))
        : editing
          ? (code) => {
              const country = catalog.find((c) => c.code === code)
              if (country) pickRef.current(country)
            }
          : undefined,
      visitCountry:
        !editing && !planning && !statistics && !focused && !playing && !browsing
          ? (code) => countryRef.current(code)
          : undefined,
    })
  }, [
    onMap,
    editor,
    files,
    nav.controls,
    nav.restoreCamera,
    playing,
    replayRoute,
    player.frame?.stop.id,
    displayed,
    standard,
    statistics,
    browsing,
    view,
    editing,
    catalog,
    planning,
    planned,
    focused,
    viewer,
    mobile,
    statsPage,
    showingStats,
    pinRequest,
    layout.streets,
    layout.disable,
    hasData,
    locate,
  ])
  useLayoutEffect(() => () => onMap(undefined), [onMap])
  useLayoutEffect(() => {
    if (editing) heading.current?.focus({ preventScroll: true })
  }, [editing, selected])
  function done() {
    if (year && !view.years.includes(year)) setYear(undefined)
    setLast(undefined)
    setEditing(false)
    select(undefined)
    showVisited(false)
    search('')
    fold(false)
    requestAnimationFrame(() => toggle.current?.focus({ preventScroll: true }))
  }
  const stats = (
    <button className="country-stats" disabled={editing} onClick={statisticsTab}>
      <span>
        <strong>{view.list.length}</strong> {tr('countries.territories')}
      </span>
      <span>
        <strong>{view.continents}</strong> {tr('countries.continents')}
      </span>
      {!editing && !!trips.length && (
        <>
          <span>
            <strong>{view.trips.length}</strong> {tr('atlas.journeys')}
          </span>
          <span>
            <strong>{countPlaces(view.trips)}</strong> {tr('journey.places')}
          </span>
        </>
      )}
    </button>
  )
  const input = useRef<HTMLInputElement>(null)
  const fileBrowser = useRef<HTMLInputElement>(null)
  const [summary, report] = useState<{
    id: string
    places: number
    countries: number
    before: number
  }>()
  useLayoutEffect(() => {
    if (editor || files || editing || planning) return
    function drag(e: DragEvent) {
      if (e.dataTransfer?.types.includes('Files') && !document.querySelector('dialog[open]')) {
        e.preventDefault()
        if (e.type === 'drop' && e.dataTransfer.files.length)
          importFiles(Array.from(e.dataTransfer.files))
      }
    }
    window.addEventListener('dragover', drag)
    window.addEventListener('drop', drag)
    return () => {
      window.removeEventListener('dragover', drag)
      window.removeEventListener('drop', drag)
    }
  }, [editor, files, editing, planning])
  function imported(trip: UserTrip, items: Upload[]) {
    const updated = [...trips.filter((t) => t.id !== trip.id), trip]
    report({
      id: trip.id,
      places: countPlaces(updated) - countPlaces(trips),
      countries:
        countryView([...marks.values()], updated).list.length -
        countryView([...marks.values()], trips).list.length,
      before: trip.stops.flatMap((s) => s.photoIds).length,
    })
    saved(trip, items)
  }
  const actions = (
    <>
      <div className="start-choices">
        <button
          hidden={mobile}
          className="import-open"
          onClick={() => input.current?.click()}
          aria-label={tr('upload.addPhotos')}
        >
          <ImagePlus size={25} />
          <span>
            {tr('upload.addPhotos')}
            {empty && <small>{tr('import.hint')}</small>}
          </span>
          <ArrowRight size={19} />
        </button>
        {!editor && (
          <input
            hidden
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
            multiple
            onChange={(e) => {
              const chosen = Array.from(e.target.files ?? [])
              e.target.value = ''
              if (chosen.length) importFiles(chosen)
            }}
          />
        )}
        <button ref={toggle} onClick={() => setEditing(true)}>
          <MapPinned size={25} />
          <span>
            {tr('countries.markCountries')}
            {empty && <small>{tr('countries.colorInThePlacesYouveBeen')}</small>}
          </span>
          <ArrowRight size={19} />
        </button>
        <button
          hidden={mobile && position !== 2}
          onClick={() => setEditor({})}
          aria-haspopup="dialog"
        >
          <Route size={25} />
          <span>
            {tr('journey.add')}
            {empty && <small>{tr('countries.tellTheStoryOfATrip')}</small>}
          </span>
          <ArrowRight size={19} />
        </button>
      </div>
      {!editor && (
        <>
          <input
            hidden
            type="file"
            multiple
            ref={fileBrowser}
            onChange={(e) => {
              const chosen = Array.from(e.target.files ?? [])
              e.target.value = ''
              if (chosen.length) importFiles(chosen)
            }}
          />
          <button className="text-action import-files" onClick={() => fileBrowser.current?.click()}>
            {tr('gps.files')}
          </button>
        </>
      )}
    </>
  )
  const errors = (
    <>
      {failed.map(({ country, years }) => (
        <div role="alert" key={country.code}>
          {tr('common.changes', { name: countryName(country) })}{' '}
          <button onClick={() => change(country, years)}>{tr('auth.tryAgain')}</button>
        </div>
      ))}
      {!!conflicts.length && (
        <div role="alert">
          {conflicts.map((e) => countryName(e.country)).join(', ')} {tr('countries.conflict')}{' '}
          <button onClick={dismiss}>{tr('countries.dismiss')}</button>
        </div>
      )}
    </>
  )
  function summaryText(n: number, places: number, countries: number) {
    const parts = [
      n ? quantity('photos', n) : '',
      places ? quantity('newPlaces', places) : '',
      countries ? quantity('newCountries', countries) : '',
    ].filter(Boolean)
    return parts.length
      ? tr('mobile.added', { items: new Intl.ListFormat(language()).format(parts) })
      : ''
  }
  const owner = (
    <>
      {(!mobile || showingStats || planning || ((!empty || (mobile && hasData)) && !focused)) && (
        <div className="atlas-owner">
          {showingStats || planning || ((!empty || (mobile && hasData)) && !focused) ? (
            modes
          ) : (
            <span className="mono">{tr('journey.myAtlas')}</span>
          )}
          {!mobile && <AccountMenu viewer={viewer} />}
        </div>
      )}
      {uploads.panel}
      {summary && focused?.id === summary.id && !uploads.busy(summary.id) && (
        <button className="import-result" role="status" onClick={() => report(undefined)}>
          {summaryText(
            Math.max(0, focused.stops.flatMap((s) => s.photoIds).length - summary.before),
            summary.places,
            summary.countries,
          )}
          <X size={15} />
        </button>
      )}
    </>
  )
  function withImport(content: ReactNode) {
    return (
      <>
        {mobile ? (
          <JournalSheet
            position={position}
            setPosition={setPosition}
            view={screenKey}
            title={
              playing
                ? tr('atlas.nowPlaying')
                : browsing
                  ? page.kind === 'country'
                    ? countryName(catalog.find((c) => c.code === page.code))
                    : tr(page.kind === 'album' ? 'atlas.album' : 'atlas.searchJournal')
                  : showingStats
                    ? tr('stats.tab')
                    : planning
                      ? tr('plans.wantToVisit')
                      : editing
                        ? tr('countries.markCountries')
                        : focused
                          ? journeyName(focused)
                          : tr('journey.yourTravels')
            }
            detail={
              focused
                ? [
                    journeyDate(focused) && formatDate(journeyDate(focused)!),
                    quantity('photos', focused.stops.flatMap((s) => s.photoIds).length),
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : quantity('countries', planning ? planned.size : view.list.length)
            }
            add={
              playing || browsing || editing || planning || showingStats || editor
                ? undefined
                : importFiles
            }
            journey={
              !focused && !playing && !browsing && !editing && !planning && !showingStats && !editor
                ? () => setEditor({})
                : undefined
            }
          >
            {content}
          </JournalSheet>
        ) : (
          content
        )}
        {storyTrip && (
          <Suspense fallback={<p role="status">{tr('atlas.openingStory')}</p>}>
            <Story
              trip={storyTrip}
              busy={uploads.busy(storyTrip.id)}
              refresh={uploads.refresh}
              close={() => setStory(undefined)}
              open={
                !playing && !focused
                  ? () => {
                      setStory(undefined)
                      setPicture(undefined)
                      openTrip(storyTrip.id)
                    }
                  : undefined
              }
            />
          </Suspense>
        )}
        {pictureTrip && picture && (
          <PrivateViewer
            story={() => story(pictureTrip.id)}
            initialPhoto={picture.id}
            trip={pictureTrip}
            busy={uploads.busy(pictureTrip.id)}
            refresh={uploads.refresh}
            code={
              !playing
                ? countryCode
                : player.state?.scope.kind === 'country'
                  ? player.state.scope.code
                  : undefined
            }
            close={() => setPicture(undefined)}
            open={
              playing
                ? undefined
                : (stop) => {
                    setPicture(undefined)
                    openTrip(pictureTrip.id, undefined, stop)
                  }
            }
          />
        )}
        {editorDialog}
        {files && (
          <PhotoImport
            files={files}
            openExisting={(trip) => {
              importFiles(undefined)
              setYear(undefined)
              setTrips((old) => [...old.filter((t) => t.id !== trip.id), trip])
              openTrip(trip.id)
            }}
            saved={imported}
            busy={uploads.busy}
            catalog={catalog}
            close={() => importFiles(undefined)}
          />
        )}
      </>
    )
  }
  const timeline = (
    <MemoryTimeline
      years={visits.years}
      year={year}
      choose={setYear}
      browse={browse}
      update={updateBrowse}
      all={trips}
    />
  )
  if (playing)
    return withImport(
      <div className="country-panel">
        <MemoryReplay player={player} exit={exitReplay} story={story} photo={photo} />
      </div>,
    )
  if (browsing)
    return withImport(
      <div className="country-panel">
        <MemoryBrowser
          {...browserProps}
          timeline={timeline}
          back={back}
          open={openTrip}
          photo={photo}
          reset={() => {
            setYear(undefined)
            updateBrowse({ filter: {}, page: page.kind === 'album' ? { kind: 'album' } : page })
          }}
          add={(code) => setEditor({ preferred: code })}
          edit={(code) => {
            select(code)
            setEditing(true)
            fold(false)
          }}
        />
      </div>,
    )
  if (showingStats)
    return withImport(
      <div className="country-panel statistics-panel">
        {owner}
        {planError && (
          <p role="alert">
            {tr('countries.couldNotReloadPlans')}{' '}
            <button onClick={syncPlans}>{tr('auth.tryAgain')}</button>
          </p>
        )}
        <TravelStatistics
          full={full}
          view={view}
          catalog={catalog}
          plans={plans}
          page={statsPage}
          scroll={scroll}
          navigate={(page) => {
            navigate(page)
            setPosition(page.continent ? 1 : 2)
          }}
          year={(value) => {
            setYear(value)
            if (value) setPosition(1)
          }}
          country={(code) => {
            select(code)
            setEditing(true)
            fold(false)
          }}
          trip={openTrip}
          edit={(trip) => setEditor({ trip })}
          wishlist={() => {
            setMode('planned')
            syncPlans()
          }}
        />
      </div>,
    )
  if (planning)
    return withImport(
      <div className="country-panel planning">
        {owner}
        {planError && (
          <p role="alert">
            {tr('countries.couldNotReloadPlans')}{' '}
            <button onClick={syncPlans}>{tr('auth.tryAgain')}</button>
          </p>
        )}
        <CountryPlans
          catalog={catalog}
          plans={plans}
          selected={destination}
          select={setDestination}
          refresh={refreshPlans}
        />
      </div>,
    )
  if (focused && !editing)
    return withImport(
      <div className="country-panel">
        {owner}
        <JourneyDetails
          tools={
            <>
              <div className="memory-tools">
                <button
                  disabled={savingHeart || uploads.busy(focused.id)}
                  aria-label={tr('photo.favoriteTrip')}
                  aria-pressed={focused.favorite}
                  onClick={() => void favorite(focused)}
                >
                  <Heart fill={focused.favorite ? 'currentColor' : 'none'} />
                </button>
                <button onClick={() => story(focused.id)}>
                  <BookOpen />
                  {tr('atlas.openStory')}
                </button>
                <button
                  aria-label={tr('atlas.replayThisJourney')}
                  onClick={() => play({ kind: 'journey', tripId: focused.id })}
                >
                  <Play />
                  {tr('memories.play')}
                </button>
              </div>
              {heartFailed && <p role="alert">{tr('memories.favoriteFailed')}</p>}
            </>
          }
          initialPhoto={entry.photo}
          initialStop={entry.stop}
          fromStats={statistics}
          compact={mobile && position !== 2}
          expand={() => setPosition(2)}
          locate={
            layout.streets || mobile
              ? (stop) => {
                  showStop({ id: stop.id, position: stop.place.position })
                  setPosition(1)
                }
              : undefined
          }
          enqueue={uploads.enqueue}
          refresh={uploads.refresh}
          uploading={savingHeart || uploads.busy(focused.id)}
          key={focused.id}
          trip={focused}
          edit={() => setEditor({ trip: focused })}
          back={closeTrip}
          reload={reload}
          remove={() => {
            const remaining = trips.filter((t) => t.id !== focused.id)
            setTrips(remaining)
            syncPlans()
            closeTrip()
            if (!remaining.length) showJourneys(false)
            if (year && !countryView([...marks.values()], remaining, year).year) setYear(undefined)
          }}
        />
      </div>,
    )
  if (!editing && !full.list.length && !(mobile && hasData))
    return withImport(
      <>
        {owner}
        <h1>
          {tr('countries.yourWorld')} <br />
          {tr('countries.starts')} <em>{tr('countries.here')}</em>
        </h1>
        <p>{tr('countries.whereHaveYouBeen')}</p>
        {errors}
        {actions}
        <button
          className="empty-plan"
          onClick={() => {
            setMode('planned')
            syncPlans()
          }}
        >
          {tr('plans.wantToVisit')} <ChevronRight size={16} />
        </button>
        <button className="text-action" onClick={statisticsTab}>
          {tr('stats.tab')} <ChevronRight size={16} />
        </button>
      </>,
    )
  const visible = new Set(view.list.map((m) => m.country.code))
  const results = editing
    ? findCountries(catalog, query).filter((c) => !visited || visible.has(c.code))
    : []
  return withImport(
    <div className={'country-panel' + (editing ? ' marking' : '') + (folded ? ' folded' : '')}>
      {!editing && owner}
      <div className="country-title">
        <h1 tabIndex={-1} ref={heading}>
          {editing ? tr('countries.markCountries') : tr('journey.yourTravels')}
        </h1>
        {editing && (
          <>
            <button
              className="fold-countries round"
              aria-label={folded ? tr('countries.expandList') : tr('countries.collapseList')}
              onClick={() => fold(!folded)}
            >
              {folded ? <ChevronUp /> : <ChevronDown />}
            </button>
            <button className="start-primary" onClick={done} disabled={saving || !!failed.length}>
              {tr('countries.done')}
            </button>
          </>
        )}
      </div>
      {!editing && !!trips.length && <MemoryTools {...browserProps} />}
      {stats}
      {errors}
      {editing ? (
        <>
          <div className="mark-status" role="status">
            {saving
              ? tr('plans.saving')
              : failed.length || conflicts.length
                ? ''
                : last
                  ? tr('countries.savedDot') + ' ' + countryName(last)
                  : tr('countries.selectACountryOnTheGlobe')}
          </div>
          {detail ? (
            <div className="country-detail">
              {marks.has(detail.code) ? (
                <Years
                  key={detail.code}
                  mark={marks.get(detail.code)!}
                  change={update}
                  back={() => select(undefined)}
                />
              ) : (
                <>
                  <button className="country-back" onClick={() => select(undefined)}>
                    <ChevronLeft size={17} /> {tr('countries.countries')}
                  </button>
                  <h2>{countryName(detail)}</h2>
                  <button className="text-action" onClick={() => update(detail, [])}>
                    {tr('countries.markAsVisitedSeparately')}
                  </button>
                </>
              )}
              <button
                className="start-primary"
                disabled={saving || !!failed.length}
                onClick={() => setEditor({ preferred: detail.code })}
              >
                {tr('journey.add')}
              </button>
              <ul className="country-list summary-list">
                {trips
                  .filter((t) => t.stops.some((s) => s.place.country.code === detail.code))
                  .map((t) => (
                    <li key={t.id}>
                      <button disabled={saving || !!failed.length} onClick={() => openTrip(t.id)}>
                        {journeyName(t)}
                        {journeyDate(t) && <small>{formatDate(journeyDate(t)!)}</small>}
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          ) : (
            <div className="country-picker">
              <div className="country-search">
                <Search size={18} />
                <input
                  type="search"
                  aria-label={tr('countries.findACountry')}
                  placeholder={tr('plans.findACountryOrTerritory')}
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                {query && (
                  <button aria-label={tr('countries.clearSearch')} onClick={() => search('')}>
                    <X size={17} />
                  </button>
                )}
              </div>
              <div className="country-tabs">
                <button aria-pressed={!visited} onClick={() => showVisited(false)}>
                  {tr('countries.all')}
                </button>
                <button aria-pressed={visited} onClick={() => showVisited(true)}>
                  {tr('countries.visited')}
                </button>
                <span>{quantity('results', results.length)}</span>
              </div>
              <ul className="country-list" key={query + visited}>
                {!results.length && (
                  <li className="no-countries">
                    {visited && !query
                      ? tr('countries.noCountriesMarkedYet')
                      : tr('countries.noMatchesTryAnotherNameOr')}
                  </li>
                )}
                {results.map((country) => {
                  const mark = marks.get(country.code)
                  const marked = visible.has(country.code)
                  return (
                    <li key={country.code}>
                      <button onClick={() => pick(country)} aria-pressed={marked}>
                        <span className="country-tick">{marked && <Check size={16} />}</span>
                        <span>{countryName(country)}</span>
                        {marked && (
                          <small>
                            {mark
                              ? mark.years.join(', ') || tr('countries.yearUnknown')
                              : tr('countries.fromJourney')}
                          </small>
                        )}
                        {marked && <ChevronRight size={16} />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </>
      ) : (
        <>
          <Daily trips={view.trips} story={story} />
          {actions}
          {timeline}
          {!!trips.length && (
            <div className="country-tabs" role="group" aria-label={tr('countries.travelList')}>
              <button aria-pressed={!journeyList} onClick={() => showJourneys(false)}>
                {tr('countries.countries')}
              </button>
              <button aria-pressed={journeyList} onClick={() => showJourneys(true)}>
                {tr('atlas.journeys')}
              </button>
            </div>
          )}
          <ul className="country-list summary-list">
            {(!journeyList || !trips.length) &&
              view.list.map(({ country, years }) => (
                <li key={country.code}>
                  <button
                    onClick={() => {
                      if (!trips.length) {
                        setEditing(true)
                        select(country.code)
                      } else visit({ kind: 'country', code: country.code })
                    }}
                  >
                    <i style={{ background: view.colors.get(country.code) }} />
                    {countryName(country)}
                    <small>{years.join(', ') || tr('countries.yearUnknown')}</small>
                    <ChevronRight size={16} />
                  </button>
                </li>
              ))}
            {!!trips.length && !view.trips.length && (journeyList || !view.list.length) && (
              <li className="no-countries" role="status">
                {tr(
                  browse.filter.favorite
                    ? 'memories.noFavorites'
                    : year
                      ? 'countries.noJourneysThisYear'
                      : 'atlas.noJourneysHere',
                )}
              </li>
            )}
            {journeyList &&
              ordered(view.trips, true).map((trip) => (
                <li key={trip.id} className="country-trip">
                  <button onClick={() => openTrip(trip.id)}>
                    <span>
                      {[journeyName(trip), journeyDate(trip) && formatDate(journeyDate(trip)!)]
                        .filter(Boolean)
                        .join(' · ')}
                      <small>{trip.stops.map((stop) => stop.place.name).join(' → ')}</small>
                    </span>
                    <ChevronRight size={16} />
                  </button>
                </li>
              ))}
          </ul>
        </>
      )}
    </div>,
  )
}
