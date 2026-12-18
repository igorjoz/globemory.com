import { DraftPhotos, type Selection, type Upload } from './PhotoUploads'
import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, MapPin, Plus, Trash2 } from 'lucide-react'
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
interface Props {
  catalog: Country[]
  preferred?: string
  trip?: UserTrip
  close: () => void
  saved: (trip: UserTrip, uploads: Upload[]) => void
  reload: () => Promise<void>
}

function PlacePicker({
  catalog,
  preferred,
  initial,
  choose,
  cancel,
  dirty,
}: Pick<Props, 'catalog' | 'preferred'> & {
  initial?: StopInput
  choose: (stop: StopInput) => void
  cancel?: () => void
  dirty: () => void
}) {
  const [manual, setManual] = useState(!!initial && !initial.geonameId)
  const [query, search] = useState('')
  const [matches, setMatches] = useState<PlaceMatch[]>()
  const [error, setError] = useState(false)
  const [name, setName] = useState(initial?.name ?? '')
  const [code, setCode] = useState(initial?.countryCode ?? preferred ?? '')
  const [lng, setLng] = useState(initial?.position[0].toString() ?? '')
  const [lat, setLat] = useState(initial?.position[1].toString() ?? '')
  const [invalid, setInvalid] = useState(false)
  const term = query.trim()
  useEffect(() => {
    if (manual || term.length < 2) return
    let current = true
    const timer = setTimeout(() => {
      userJournal
        .searchPlaces(term, preferred)
        .then((rows) => {
          if (current) setMatches(rows)
        })
        .catch(() => {
          if (current) setError(true)
        })
    }, 240)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [term, preferred, manual])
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
    choose({ name: name.trim(), countryCode: code, position: [x, y] })
  }
  return (
    <section className="place-picker" onChange={dirty}>
      {manual ? (
        <>
          <label>
            Place name
            <input maxLength={200} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            Country
            <select value={code} onChange={(e) => setCode(e.target.value)}>
              <option value="">Select a country</option>
              {catalog.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <div className="journey-pair">
            <label>
              Latitude
              <input
                type="number"
                step="any"
                min="-90"
                max="90"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                placeholder="45.8082"
              />
            </label>
            <label>
              Longitude
              <input
                type="number"
                step="any"
                min="-180"
                max="180"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                placeholder="9.0832"
              />
            </label>
          </div>
          {invalid && (
            <p role="alert">
              Enter a name, country, latitude (−90 to 90) and longitude (−180 to 180).
            </p>
          )}
          <button type="button" className="pill" onClick={add}>
            {initial ? 'Use this place' : 'Add place'}
          </button>
        </>
      ) : (
        <>
          <label>
            Find a place
            <input
              type="search"
              autoComplete="off"
              maxLength={200}
              placeholder={
                preferred
                  ? 'Search near ' +
                    catalog.find((c) => c.code === preferred)?.name +
                    ' or worldwide'
                  : 'Search for a town or city'
              }
              value={query}
              onChange={(e) => {
                if (e.target.value.trim() !== term) {
                  setMatches(undefined)
                  setError(false)
                }
                search(e.target.value)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.preventDefault()
              }}
            />
          </label>
          {term.length >= 2 &&
            (error ? (
              <p role="alert">Search unavailable. Try again or enter a place manually.</p>
            ) : !matches ? (
              <p role="status">Searching…</p>
            ) : !matches.length ? (
              <p role="status">No matches. Try another name or enter coordinates.</p>
            ) : (
              <ul className="place-results">
                {matches.map(({ geonameId, region, ...place }) => (
                  <li key={geonameId}>
                    <button type="button" onClick={() => choose({ ...place, geonameId })}>
                      <MapPin size={16} />
                      <span>
                        {place.name}
                        <small>
                          {[region, catalog.find((c) => c.code === place.countryCode)?.name]
                            .filter(Boolean)
                            .join(', ')}
                        </small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ))}
        </>
      )}
      <div className="journey-actions">
        <button className="text-action" type="button" onClick={() => setManual(!manual)}>
          {manual ? 'Search instead' : 'Enter manually'}
        </button>
        {cancel && (
          <button className="text-action" type="button" onClick={cancel}>
            Cancel
          </button>
        )}
      </div>
      {!manual && (
        <small>
          Places from{' '}
          <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">
            GeoNames
          </a>
        </small>
      )}
    </section>
  )
}

export function JourneyEditor({ catalog, preferred, trip, close, saved, reload }: Props) {
  const [title, setTitle] = useState(trip?.title ?? '')
  const [start, setStart] = useState(trip?.startDate ?? '')
  const [end, setEnd] = useState(trip?.endDate ?? '')
  const [type, setType] = useState<TravelType | ''>(trip?.type ?? '')
  const [stops, setStops] = useState<DraftStop[]>(
    () => trip?.stops.map((s) => ({ ...stopInput(s), key: s.id })) ?? [],
  )
  const [files, setFiles] = useState<Selection[]>([])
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
  const [error, setError] = useState('')
  const [conflict, setConflict] = useState(false)
  const [key] = useState(() => crypto.randomUUID())
  const current = stops.find((s) => s.key === picker)
  const heading = trip ? 'Edit journey' : 'Add a journey'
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
    if (!title.trim()) return setError('Give your journey a name.')
    if (!stops.length || picker) return setError('Choose a place or finish editing the stop.')
    const body: TripInput = {
      ...(cover && existing.includes(cover) ? { coverPhotoId: cover } : {}),
      title: title.trim(),
      startDate: start,
      endDate: end || undefined,
      type: type || undefined,
      stops: stops.map(({ key: _, ...s }) => ({ ...s, note: s.note?.trim() || undefined })),
    }
    setBusy(true)
    setError('')
    try {
      const result = trip
        ? await userJournal.updateTrip(trip, body)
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
        setError(
          'The saved journey changed. Your draft is still here. Reload to discard it and see the latest version.',
        )
      } else
        setError(
          status === 400
            ? 'Check dates and places before saving.'
            : status === 413
              ? 'This journey is too large. Shorten your notes.'
              : 'Could not save your journey. Try again.',
        )
    } finally {
      setBusy(false)
    }
  }
  return (
    <Dialog title={heading} close={leave} className="journey-dialog">
      <span className="mono">My atlas</span>
      <h2>{heading}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
        onChange={dirty}
      >
        <fieldset disabled={busy}>
          <label>
            Journey name
            <input
              required
              autoFocus
              maxLength={200}
              placeholder="Lake Como"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            Start date
            <input
              required
              type="date"
              min="0001-01-01"
              max={new Date().toISOString().slice(0, 10)}
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <details open={!!(trip?.type || trip?.endDate)}>
            <summary>End date &amp; journey type</summary>
            <div className="journey-pair">
              <label>
                End date
                <input
                  type="date"
                  min={start || '0001-01-01'}
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </label>
              <label>
                Journey type
                <select value={type} onChange={(e) => setType(e.target.value as TravelType | '')}>
                  <option value="">Optional</option>
                  {types.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
            </div>
          </details>
          <h3>Places</h3>
          <ol className="journey-stops">
            {stops.map((s, i) => (
              <li key={s.key}>
                <div className="journey-row">
                  <span className="stop-index">{i + 1}</span>
                  <button
                    type="button"
                    className="stop-name"
                    aria-label={'Change ' + s.name}
                    onClick={() => setPicker(s.key)}
                  >
                    {s.name}
                    <small>{catalog.find((c) => c.code === s.countryCode)?.name} · Change</small>
                  </button>
                  <button
                    type="button"
                    aria-label={'Move ' + s.name + ' up'}
                    disabled={!i}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label={'Move ' + s.name + ' down'}
                    disabled={i === stops.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label={'Remove ' + s.name}
                    onClick={() => {
                      const count =
                        (trip?.stops.find((t) => t.id === s.id)?.photos?.length ?? 0) +
                        files.filter((f) => f.stop === s.key).length
                      if (
                        !count ||
                        confirm('Remove this stop and ' + count + ' photo(s) when you save?')
                      )
                        update(stops.filter((t) => t !== s))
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
                  <summary>{s.note ? 'Note' : 'Add a note'}</summary>
                  <textarea
                    aria-label={'Note for ' + s.name}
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
              {current && <h4>Change {current.name}</h4>}
              <PlacePicker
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
                <Plus size={17} /> Add another place
              </button>
            )
          )}
          {error && <p role="alert">{error}</p>}
          <div className="journey-actions">
            {conflict ? (
              <button
                className="start-primary"
                type="button"
                onClick={() => void reload().catch(() => setError('Could not reload. Try again.'))}
              >
                Reload journeys
              </button>
            ) : (
              <button className="start-primary" type="submit">
                {busy ? 'Saving…' : 'Save journey'}
              </button>
            )}
            <button type="button" onClick={leave}>
              Cancel
            </button>
          </div>
        </fieldset>
      </form>
      {discard && (
        <Dialog title="Discard changes" close={() => setDiscard(false)} className="journey-dialog">
          <h2>Discard your changes?</h2>
          <div className="journey-actions">
            <button className="start-primary" onClick={() => setDiscard(false)}>
              Keep editing
            </button>
            <button onClick={close}>Discard</button>
          </div>
        </Dialog>
      )}
    </Dialog>
  )
}
