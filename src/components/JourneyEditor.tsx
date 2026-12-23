import { catalogId } from '../domain/journal'
import type { PinRequest } from '../globe/PinPicker'
import { asStop } from '../domain/photoImport'
import { CoordinatePicker } from './CoordinatePicker'
import { localizeValidation, clearValidation } from '../i18n/validation'
import { numberText, tr, label, compareCountries, countryName, type Message } from '../i18n'
import { DraftPhotos, type Selection, type Upload } from './PhotoUploads'
import { useEffect, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  MapPin,
  Plus,
  Trash2,
  Trees,
  Landmark,
  Mountain,
  Waves,
  Camera,
  Building2,
  Castle,
  Palmtree,
  Binoculars,
} from 'lucide-react'
import type { Country, TravelType } from '../domain/model'
import type { PlaceMatch, StopInput, TripInput, UserTrip } from '../domain/journal'
import { stopInput } from '../domain/journeys'
import { ApiError, userJournal } from '../data/userJournal'
import { Dialog } from './Dialog'

const types: TravelType[] = [
  'City break',
  'Trekking',
  'Mountains',
  'Cycling',
  'Road trip',
  'Holiday',
]
type DraftStop = StopInput & { key: string }
const icons: Record<string, typeof MapPin> = {
  settlement: Building2,
  park: Trees,
  nationalPark: Trees,
  reserve: Trees,
  mountain: Mountain,
  water: Waves,
  beach: Palmtree,
  island: Palmtree,
  historic: Castle,
  museum: Landmark,
  attraction: Camera,
  viewpoint: Binoculars,
  nature: Mountain,
}
export const kindLabel = (kind = 'settlement') =>
  tr(('place.' + (Object.hasOwn(icons, kind) ? kind : 'settlement')) as Message)
interface Props {
  picking?: boolean
  pickPin?: (request: PinRequest) => void
  catalog: Country[]
  preferred?: string
  trip?: UserTrip
  close: () => void
  saved: (trip: UserTrip, uploads: Upload[]) => void
  reload: () => Promise<void>
}

export function PlacePicker({
  catalog,
  preferred,
  pickPin,
  coordinates,
  pending,
  keep,
  initial,
  choose,
  cancel,
  dirty,
}: Pick<Props, 'catalog' | 'preferred' | 'pickPin'> & {
  pending?: (mode?: 'query' | 'manual') => void
  keep?: boolean
  coordinates?: { longitude?: number; latitude?: number }
  initial?: StopInput
  choose: (stop: StopInput) => void
  cancel?: () => void
  dirty: () => void
}) {
  const [manual, setManual] = useState(!!initial && !catalogId(initial))
  const [query, search] = useState('')
  const [attempt, retry] = useState(0)
  const [matches, setMatches] = useState<PlaceMatch[]>()
  const [error, setError] = useState(false)
  const [name, setName] = useState(initial?.name ?? '')
  const [code, setCode] = useState(initial?.countryCode ?? preferred ?? '')
  const [lng, setLng] = useState(
    initial?.position[0].toString() ?? coordinates?.longitude?.toString() ?? '',
  )
  const [lat, setLat] = useState(
    initial?.position[1].toString() ?? coordinates?.latitude?.toString() ?? '',
  )
  const [invalid, setInvalid] = useState(false)
  const term = query.trim()
  useEffect(() => {
    if (manual || term.length < 2) return
    const controller = new AbortController()
    let current = true
    const timer = setTimeout(() => {
      userJournal
        .searchPlaces(term, preferred, controller.signal)
        .then((rows) => {
          if (current) {
            setMatches(rows)
            setError(false)
          }
        })
        .catch(() => {
          if (current) setError(true)
        })
    }, 240)
    return () => {
      controller.abort()
      current = false
      clearTimeout(timer)
    }
  }, [term, preferred, manual, attempt])
  function add() {
    const x = Number(lng),
      y = Number(lat)
    if (
      !name.trim() ||
      !code ||
      !lat.trim() ||
      !lng.trim() ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      Math.abs(x) > 180 ||
      Math.abs(y) > 90
    ) {
      setInvalid(true)
      return
    }
    if (catalogId(initial) && !confirm(tr('pin.detach'))) return
    choose({ name: name.trim(), countryCode: code, position: [x, y] })
  }
  return (
    <section className="place-picker" onChange={dirty}>
      {manual ? (
        <>
          <label>
            {tr('journey.placeName')}{' '}
            <input maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            {tr('journey.country')}{' '}
            <select value={code} onChange={(e) => setCode(e.target.value)}>
              <option value="">{tr('journey.selectACountry')}</option>
              {[...catalog].sort(compareCountries).map((c) => (
                <option key={c.code} value={c.code}>
                  {countryName(c)}
                </option>
              ))}
            </select>
          </label>
          {coordinates && code && (
            <CoordinatePicker
              code={code}
              lat={lat}
              lng={lng}
              choose={(x, y) => {
                setLng(x)
                setLat(y)
                dirty()
              }}
            />
          )}
          <div className="journey-pair">
            <label>
              {tr('journey.latitude')}{' '}
              <input
                type="number"
                step="any"
                min="-90"
                max="90"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                placeholder={numberText(45.8082)}
              />
            </label>
            <label>
              {tr('journey.longitude')}{' '}
              <input
                type="number"
                step="any"
                min="-180"
                max="180"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                placeholder={numberText(9.0832)}
              />
            </label>
          </div>
          {invalid && <p role="alert">{tr('journey.placeValidation')}</p>}
          <button type="button" className="pill" onClick={add}>
            {initial ? tr('journey.useThisPlace') : tr('journey.addPlace')}
          </button>
        </>
      ) : (
        <>
          <label>
            {tr('journey.findAPlace')}{' '}
            <input
              type="search"
              autoFocus={!coordinates}
              autoComplete="off"
              maxLength={200}
              placeholder={
                preferred
                  ? tr('journey.searchNear', {
                      name: countryName(catalog.find((c) => c.code === preferred)),
                    })
                  : tr('journey.searchForATownOrCity')
              }
              value={query}
              onChange={(e) => {
                if (e.target.value.trim() !== term) {
                  setMatches(undefined)
                  setError(false)
                }
                pending?.(e.target.value.trim() ? 'query' : undefined)
                search(e.target.value)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  if (matches?.length === 1) {
                    choose(asStop(matches[0]))
                  }
                }
              }}
            />
          </label>
          {term.length >= 2 &&
            (error ? (
              <div role="alert">
                {tr('journey.searchUnavailableTryAgainOrEnter')}
                <button
                  className="text-action"
                  type="button"
                  onClick={() => {
                    setError(false)
                    retry((n) => n + 1)
                  }}
                >
                  {tr('import.retry')}
                </button>
              </div>
            ) : !matches ? (
              <p role="status">{tr('journey.searching')}</p>
            ) : !matches.length ? (
              <p role="status">{tr('journey.noMatchesTryAnotherNameOr')}</p>
            ) : (
              <ul className="place-results">
                {matches.map((place) => {
                  const Icon = icons[place.kind ?? 'settlement'] ?? MapPin
                  return (
                    <li key={catalogId(place)}>
                      <button type="button" onClick={() => choose(asStop(place))}>
                        <Icon size={18} aria-hidden />
                        <span>
                          {place.name}
                          {place.alias &&
                            place.alias.toLowerCase() !== place.name.toLowerCase() &&
                            ' (' + place.alias + ')'}
                          <small>
                            {[
                              kindLabel(place.kind),
                              place.city,
                              place.region,
                              countryName(catalog.find((c) => c.code === place.countryCode)),
                            ]
                              .filter(Boolean)
                              .join(', ')}
                          </small>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            ))}
        </>
      )}
      {pickPin && (
        <button
          type="button"
          className="text-action pin-open"
          onClick={() =>
            pickPin({
              initial:
                lng && lat && Math.abs(Number(lng)) <= 180 && Math.abs(Number(lat)) <= 90
                  ? [Number(lng), Number(lat)]
                  : undefined,
              finish: (point, country) => {
                if (!point) return
                setLng(String(point[0]))
                setLat(String(point[1]))
                if (country && catalog.some((c) => c.code === country)) setCode(country)
                if (!name) setName(term)
                setManual(true)
                pending?.('manual')
                dirty()
              },
            })
          }
        >
          <MapPin size={17} />
          {tr('pin.choose')}
        </button>
      )}
      <div className="journey-actions">
        <button
          className="text-action"
          type="button"
          onClick={() => {
            pending?.(!manual ? 'manual' : term ? 'query' : undefined)
            if (!manual && !name) setName(term)
            setManual(!manual)
          }}
        >
          {manual ? tr('journey.searchInstead') : tr('journey.enterManually')}
        </button>
        {cancel && (
          <button className="text-action" type="button" onClick={cancel}>
            {tr(keep ? 'import.keep' : 'plans.cancel')}
          </button>
        )}
      </div>
      {!manual && (
        <small>
          {tr('journey.placesFrom')}{' '}
          <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">
            GeoNames
          </a>{' '}
          ·{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
            © OpenStreetMap contributors
          </a>
        </small>
      )}
    </section>
  )
}

export function JourneyEditor({
  picking,
  pickPin,
  catalog,
  preferred,
  trip,
  close,
  saved,
  reload,
}: Props) {
  const [title, setTitle] = useState(trip?.title ?? '')
  const [start, setStart] = useState(trip?.startDate ?? '')
  const [end, setEnd] = useState(trip?.endDate ?? '')
  const [type, setType] = useState<TravelType | ''>(trip?.type ?? '')
  const [stops, setStops] = useState<DraftStop[]>(
    () => trip?.stops.map((s) => ({ ...stopInput(s), key: s.id })) ?? [],
  )
  const [files, setFiles] = useState<Selection[]>([])
  const [removed, setRemoved] = useState<string[]>([])
  const [chosen, choose] = useState<string>()
  const existing =
    trip?.stops.filter((s) => stops.some((item) => item.id === s.id)).flatMap((s) => s.photoIds) ??
    []
  const available = [...existing, ...files.map((f) => f.key)]
  const cover = [chosen, trip?.coverPhotoId, ...available].find(
    (id) => id && available.includes(id),
  )
  const [picker, setPicker] = useState<string | undefined>(trip ? undefined : 'new')
  const [changed, setChanged] = useState(false)
  const [discard, setDiscard] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Message | ''>('')
  const [conflict, setConflict] = useState(false)
  const [key] = useState(() => crypto.randomUUID())
  const current = stops.find((s) => s.key === picker)
  const heading = trip ? tr('journey.editJourney') : tr('journey.add')
  const dirty = () => setChanged(true)
  function leave() {
    if (!busy) changed ? setDiscard(true) : close()
  }
  useEffect(() => {
    if (!changed) return
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [changed])
  function update(next: DraftStop[]) {
    dirty()
    setFiles((old) => old.filter((f) => next.some((s) => s.key === f.stop)))
    setStops(next)
    setPicker(next.length ? undefined : 'new')
    setError('')
  }
  function move(i: number, by: number) {
    const next = [...stops]
    next.splice(i + by, 0, ...next.splice(i, 1))
    update(next)
  }
  async function submit() {
    if (busy) return
    if (!stops.length || picker) return setError('journey.chooseAPlaceOrFinishEditing')
    const body: TripInput = {
      ...(cover && existing.includes(cover) ? { coverPhotoId: cover } : {}),
      title: title.trim() || undefined,
      startDate: start || undefined,
      endDate: end || undefined,
      type: type || undefined,
      stops: stops.map(({ key: _, ...s }) => ({ ...s, note: s.note?.trim() || undefined })),
    }
    setBusy(true)
    setError('')
    try {
      const result = trip
        ? await userJournal.updateTrip(trip, body, removed)
        : await userJournal.createTrip(body, key)
      saved(
        result,
        files.map((file) => {
          const stop = result.stops[stops.findIndex((s) => s.key === file.stop)]
          return {
            ...file,
            stop: stop.id,
            place: stop.place.name,
            tripId: result.id,
            cover: file.key === cover,
          }
        }),
      )
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0
      if ([404, 409, 412].includes(status)) {
        setConflict(true)
        setError('journey.conflict')
      } else
        setError(
          status === 400
            ? 'journey.checkDatesAndPlacesBeforeSaving'
            : status === 413
              ? 'journey.thisJourneyIsTooLargeShorten'
              : 'journey.couldNotSaveYourJourneyTry',
        )
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog suspended={picking} title={heading} close={leave} className="journey-dialog">
      <span className="mono">{tr('journey.myAtlas')}</span>
      <h2>{heading}</h2>
      <form
        onInput={clearValidation}
        onInvalid={localizeValidation}
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
        onChange={dirty}
      >
        <fieldset disabled={busy}>
          <h3>{tr('journey.places')}</h3>
          <ol className="journey-stops">
            {stops.map((s, i) => (
              <li key={s.key}>
                <div className="journey-row">
                  <span className="stop-index">{i + 1}</span>
                  <button
                    type="button"
                    className="stop-name"
                    aria-label={tr('journey.change') + ' ' + s.name}
                    onClick={() => setPicker(s.key)}
                  >
                    {s.name}
                    <small>
                      {countryName(catalog.find((c) => c.code === s.countryCode))}{' '}
                      {tr('journey.dotChange')}
                    </small>
                  </button>
                  <button
                    type="button"
                    aria-label={tr('journey.move') + ' ' + s.name + ' ' + tr('common.up')}
                    disabled={!i}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label={tr('journey.move') + ' ' + s.name + ' ' + tr('common.down')}
                    disabled={i === stops.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label={tr('journey.remove') + ' ' + s.name}
                    onClick={() => {
                      const count =
                        (trip?.stops.find((t) => t.id === s.id)?.photos?.length ?? 0) +
                        files.filter((f) => f.stop === s.key).length
                      if (!count || confirm(tr('common.removeStop', { count }))) {
                        if (s.id) setRemoved([...removed, s.id])
                        update(stops.filter((t) => t !== s))
                      }
                    }}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
                <DraftPhotos
                  existing={trip}
                  stop={s.key}
                  stops={stops}
                  items={files}
                  cover={cover}
                  choose={(id) => {
                    choose(id)
                    dirty()
                  }}
                  change={(items) => {
                    setFiles(items)
                    dirty()
                  }}
                />
                <details open={!!trip?.stops.find((t) => t.id === s.id)?.note}>
                  <summary>{s.note ? tr('journey.note') : tr('journey.addANote')}</summary>
                  <textarea
                    aria-label={tr('journey.noteFor') + ' ' + s.name}
                    value={s.note ?? ''}
                    maxLength={5000}
                    onChange={(e) =>
                      setStops(stops.map((t) => (t === s ? { ...t, note: e.target.value } : t)))
                    }
                  />
                </details>
              </li>
            ))}
          </ol>
          {picker ? (
            <>
              {current && (
                <h4>
                  {tr('journey.change')} {current.name}
                </h4>
              )}
              <PlacePicker
                pickPin={
                  pickPin
                    ? (request) =>
                        pickPin({ ...request, initial: request.initial ?? stops.at(-1)?.position })
                    : undefined
                }
                key={picker}
                catalog={catalog}
                initial={current}
                dirty={dirty}
                preferred={current?.countryCode ?? preferred ?? stops.at(-1)?.countryCode}
                cancel={stops.length ? () => setPicker(undefined) : undefined}
                choose={(place) =>
                  update(
                    current
                      ? stops.map((s) =>
                          s === current ? { ...place, key: s.key, id: s.id, note: s.note } : s,
                        )
                      : [...stops, { ...place, key: crypto.randomUUID() }],
                  )
                }
              />
            </>
          ) : (
            stops.length < 200 && (
              <button type="button" className="text-action" onClick={() => setPicker('new')}>
                <Plus size={17} /> {tr('journey.addAnotherPlace')}
              </button>
            )
          )}
          <label>
            {tr('journey.journeyNameOptional')}{' '}
            <input
              maxLength={200}
              placeholder={stops[0]?.name ?? tr('journey.lakeComo')}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            {tr('journey.startDateOptional')}{' '}
            <input
              type="date"
              min="0001-01-01"
              max={new Date().toISOString().slice(0, 10)}
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <details open={!!(trip?.type || trip?.endDate)}>
            <summary>{tr('journey.endDateJourneyType')}</summary>
            <div className="journey-pair">
              <label>
                {tr('journey.endDate')}{' '}
                <input
                  type="date"
                  min={start || '0001-01-01'}
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </label>
              <label>
                {tr('journey.journeyType')}{' '}
                <select value={type} onChange={(e) => setType(e.target.value as TravelType | '')}>
                  <option value="">{tr('journey.optional')}</option>
                  {types.map((t) => (
                    <option key={t} value={t}>
                      {label(t)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </details>
          {error && <p role="alert">{tr(error)}</p>}
          <div className="journey-actions">
            {conflict ? (
              <button
                className="start-primary"
                type="button"
                onClick={() => void reload().catch(() => setError('plans.couldNotReloadTryAgain'))}
              >
                {tr('journey.reloadJourneys')}
              </button>
            ) : (
              <button className="start-primary" type="submit">
                {busy ? tr('plans.saving') : tr('journey.saveJourney')}
              </button>
            )}
            <button type="button" onClick={leave}>
              {tr('plans.cancel')}
            </button>
          </div>
        </fieldset>
      </form>
      {discard && (
        <Dialog
          title={tr('journey.discardChanges')}
          close={() => setDiscard(false)}
          className="journey-dialog"
        >
          <h2>{tr('journey.discardYourChanges')}</h2>
          <div className="journey-actions">
            <button className="start-primary" onClick={() => setDiscard(false)}>
              {tr('journey.keepEditing')}
            </button>
            <button onClick={close}>{tr('journey.discard')}</button>
          </div>
        </Dialog>
      )}
    </Dialog>
  )
}
