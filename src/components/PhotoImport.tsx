import { catalogId } from '../domain/journal'
import { formatDate } from '../domain/history'
import { useEffect, useState, useRef } from 'react'
import { ArrowUp, ArrowDown, Star, Check } from 'lucide-react'
import { Dialog } from './Dialog'
import { PlacePicker, kindLabel } from './JourneyEditor'
import { Preview, type Upload } from './PhotoUploads'
import type { Country } from '../domain/model'
import type { UserTrip, StopInput } from '../domain/journal'
import {
  asStop,
  nearbySuggestion,
  replacePhoto,
  attach,
  newDraft,
  limits,
  validatePhotoImport,
  type ImportIssue,
  type PendingPlace,
  type ImportTrip,
  type ImportStop,
  type ImportPhoto,
} from '../domain/photoImport'
import { journeyName } from '../domain/journeys'
import { analyze, inventory, saveDraft } from '../data/photoImport'
import { ApiError, userJournal } from '../data/userJournal'
import { tr, countryName, quantity, type Message } from '../i18n'
import '../styles/import.css'

type Props = {
  files: File[]
  catalog: Country[]
  close: () => void
  saved: (trip: UserTrip, files: Upload[]) => void
  openExisting: (trip: UserTrip) => void
  busy: (id: string) => boolean
}
type ImportSession = Awaited<ReturnType<typeof analyze>>
const active = (s: ImportStop) => s.photos.filter((p) => !p.skip)
const relevant = (s: ImportStop) => !!s.place?.id || active(s).length > 0
function label(d: ImportTrip) {
  return (
    d.title ||
    d.stops
      .filter(relevant)
      .map((s) => s.place?.name)
      .filter(Boolean)
      .join(' – ')
      .slice(0, 200) ||
    tr('import.new')
  )
}
function invalidFile(f: File) {
  return (
    !f.size ||
    f.size > 25 * 1024 * 1024 ||
    !(
      /^image\/(png|jpeg|webp|heic|heif)$/i.test(f.type) ||
      /\.(jpe?g|png|heic|heif|webp)$/i.test(f.name)
    )
  )
}
export function PhotoImport({ files, catalog, close, saved, busy, openExisting }: Props) {
  const [session, set] = useState<ImportSession>()
  const [error, fail] = useState<Message>()
  const [progress, tick] = useState(0)
  const [attempt, retry] = useState(0)
  const [saving, lock] = useState(false)
  const [edit, editStop] = useState<string>()
  const [picker, setPicker] = useState<string>()
  const [pending, setPending] = useState<PendingPlace>()
  function pick(key?: string) {
    setPicker(key)
    setPending(undefined)
  }
  const [focusedIssue, focusIssue] = useState<ImportIssue>()
  const panel = useRef<HTMLFieldSetElement>(null)
  const [batch, setBatch] = useState(false)
  const valid = files.filter((f) => !invalidFile(f)).slice(0, 200)
  const [retrying, setRetrying] = useState<string>()
  const [expanded, expand] = useState<string>()
  const [index, select] = useState(0)
  const request = useRef(new Map<string, string>())
  useEffect(() => {
    const controller = new AbortController()
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    if (!valid.length) fail('import.invalid')
    else if (files.length > 200 && !batch) fail('import.tooMany')
    else
      analyze(valid, tick, controller.signal)
        .then((result) => {
          if (!controller.signal.aborted)
            set({
              ...result,
              rejected: [...files.filter(invalidFile).map((f) => f.name), ...result.rejected],
            })
        })
        .catch((err) => {
          if (!controller.signal.aborted)
            fail(err.message === 'NO_VALID_FILES' ? 'import.invalid' : 'import.failed')
        })
    return () => {
      controller.abort()
      window.removeEventListener('beforeunload', warn)
    }
  }, [files, attempt, batch])
  useEffect(() => {
    if (error)
      panel.current?.querySelector('[data-save-error]')?.scrollIntoView({ block: 'center' })
  }, [error])
  const title = tr('upload.addPhotos')
  function leave() {
    if (
      !saving &&
      (!session ||
        !session.drafts.some((d) => d.stops.some((s) => active(s).length)) ||
        confirm(tr('import.discard')))
    )
      close()
  }
  if (!session)
    return (
      <Dialog title={title} close={leave} className="journey-dialog photo-import">
        <h2>{title}</h2>
        {error ? (
          <>
            <p role="alert">{tr(error)}</p>
            {error === 'import.tooMany' && (
              <button
                className="pill"
                onClick={() => {
                  fail(undefined)
                  setBatch(true)
                }}
              >
                {tr('import.batch')}
              </button>
            )}
            {error === 'import.failed' && (
              <button
                className="pill"
                onClick={() => {
                  fail(undefined)
                  tick(0)
                  retry(attempt + 1)
                }}
              >
                {tr('upload.retry')}
              </button>
            )}
          </>
        ) : (
          <>
            <progress max={valid.length} value={progress} />
            <p role="status">
              {progress === valid.length
                ? tr('import.locate')
                : tr('import.read', { n: progress, total: valid.length })}
            </p>
            <small>{tr('import.private')}</small>
          </>
        )}
      </Dialog>
    )
  const { drafts, info } = session
  const choices = session.trips
  const d = drafts[index]
  const { target, stops } = d
  const selected = stops.flatMap(active)
  const route = stops.filter(relevant)
  const missing = stops.filter((s) => !s.place || s.review).flatMap(active).length
  const blocked = target && busy(target.id)
  const { available, remaining } = limits(info, selected, target)
  const issues = validatePhotoImport(d, info, choices, pending)
  const incomplete = stops.filter(
    (s) => active(s).length && (!s.place || s.review || s.key === pending?.key),
  )
  const skipped = stops.flatMap((s) => s.photos).filter((p) => p.skip)
  const replacingCover = selected.some((p) => p.key === d.cover)
  const hint = issues.find(
    (i) =>
      i.code === focusedIssue?.code &&
      i.stop === focusedIssue.stop &&
      i.photo === focusedIssue.photo,
  )
  function jump(issue: ImportIssue) {
    focusIssue(issue)
    const { stop, photo, code } = issue
    let selector = '[data-target]'
    if (stop) {
      const section = '[data-stop="' + stop + '"] '
      editStop(stop)
      if (photo) {
        expand(photo)
        selector = section + '.import-edit button'
      } else if (code === 'review') {
        selector = section + '[data-confirm]'
      } else if (code === 'stopLimit') {
        selector = section + '[data-group]'
      } else {
        if (picker !== stop) pick(stop)
        selector = section + '.place-picker input'
      }
    } else if (code !== 'destination') {
      const details = panel.current?.querySelector('details')
      if (details) details.open = true
      selector = '[name="' + code + '"]'
    }
    requestAnimationFrame(() => {
      const node = panel.current?.querySelector<HTMLElement>(selector)
      node?.focus({ preventScroll: true })
      node?.scrollIntoView({ block: 'center', behavior: 'instant' })
    })
  }
  function changeTarget(id: string) {
    const next = attach(
      d,
      choices.find((t) => t.id === id),
    )
    update(drafts.map((t) => (t === d ? next : t)))
    pick()
    editStop(undefined)
    expand(undefined)
  }
  function update(next: ImportTrip[], current = index) {
    fail(undefined)
    focusIssue(undefined)
    set({ ...session!, drafts: next })
    select(current)
  }
  function patch(change: Partial<ImportTrip>) {
    update(drafts.map((t) => (t === d ? { ...d, ...change } : t)))
  }
  function replace(stop: ImportStop, changes: Partial<ImportStop>) {
    if (changes.photos?.every((p) => p.skip) && picker === stop.key) pick()
    patch({ stops: stops.map((s) => (s === stop ? { ...s, ...changes } : s)) })
  }
  function choose(s: ImportStop, place: StopInput) {
    replace(s, { place: asStop(place), review: false })
    pick(undefined)
  }
  function move(from: ImportStop, items: ImportPhoto[], to: string) {
    const rest = stops
      .map((s) => (s === from ? { ...s, photos: s.photos.filter((p) => !items.includes(p)) } : s))
      .filter((s) => s.place?.id || s.photos.length)
    const group = {
      ...from,
      key: crypto.randomUUID(),
      photos: items,
      place: from.place && asStop(from.place),
    }
    if (to === 'split') {
      const remaining = { ...d, stops: rest }
      if (!d.target) {
        const original = newDraft(stops),
          range = newDraft(rest)
        if (original.startDate === d.startDate) remaining.startDate = range.startDate
        if (original.endDate === d.endDate) remaining.endDate = range.endDate
      }
      const next = drafts
        .map((t) => (t === d ? remaining : t))
        .filter((t) => t.stops.some((s) => s.photos.length))
      update([...next, newDraft([group])], next.length)
    } else if (to === 'new') patch({ stops: [...rest, { ...group, place: undefined }] })
    else
      patch({
        stops: rest.map((s) => (s.key === to ? { ...s, photos: [...s.photos, ...items] } : s)),
      })
    pick(undefined)
    expand(undefined)
  }
  function merge(key: string) {
    const dest = drafts.find((t) => t.key === key)!
    const merged = { ...dest, stops: [...dest.stops] }
    for (const s of stops.filter((s) => s.photos.length)) {
      const last = merged.stops.at(-1)
      if (
        last &&
        catalogId(s.place) &&
        catalogId(s.place) === catalogId(last.place) &&
        !s.review &&
        !last.review
      ) {
        merged.stops[merged.stops.length - 1] = { ...last, photos: [...last.photos, ...s.photos] }
      } else
        merged.stops.push({ ...s, key: crypto.randomUUID(), place: s.place && asStop(s.place) })
    }
    if (!dest.target) {
      merged.startDate = [dest.startDate, d.startDate].filter(Boolean).sort()[0]
      merged.endDate = [dest.endDate, d.endDate].filter(Boolean).sort().at(-1)
    }
    const next = drafts.filter((t) => t !== d).map((t) => (t === dest ? merged : t))
    update(next, next.indexOf(merged))
    pick(undefined)
  }
  async function recover(group: ImportStop, old: ImportPhoto, file: File) {
    if (invalidFile(file)) return fail('import.invalid')
    lock(true)
    setRetrying(old.key)
    fail(undefined)
    try {
      const result = await analyze([file], () => {}, new AbortController().signal)
      const photo = result.drafts[0].stops.flatMap((s) => s.photos)[0]
      photo.key = old.key
      if (
        drafts.some((t) =>
          t.stops.some((s) =>
            s.photos.some((p) => p !== old && p.digest === photo.digest && !p.skip),
          ),
        )
      ) {
        photo.skip = true
        photo.duplicate = ''
      }
      const updated = replacePhoto(d, group, old, photo)
      const info = {
        ...result.info,
        duplicates: [
          ...session!.info.duplicates.filter((a) => a.digest !== photo.digest),
          ...result.info.duplicates,
        ],
      }
      set({ ...session!, info, drafts: drafts.map((t) => (t === d ? updated : t)) })
      pick(undefined)
      editStop(undefined)
      expand(undefined)
    } catch (e) {
      fail(
        e instanceof Error && e.message === 'NO_VALID_FILES' ? 'import.invalid' : 'import.failed',
      )
    } finally {
      lock(false)
      setRetrying(undefined)
    }
  }
  function recovery(s: ImportStop, p: ImportPhoto) {
    if (s.place) return null
    if (p.status === 'lookup_error')
      return (
        <button className="pill" onClick={() => recover(s, p, p.file)}>
          {tr('upload.retry')}
        </button>
      )
    if (p.status === 'place_not_found') return null
    return (
      <>
        <label className="original-file">
          {tr('gps.original')}
          <input
            type="file"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void recover(s, p, file)
            }}
          />
        </label>
        {/Android/i.test(navigator.userAgent) && <small>{tr('gps.android')}</small>}
      </>
    )
  }
  function shift(i: number, by: number) {
    const next = [...stops]
    next.splice(i + by, 0, ...next.splice(i, 1))
    patch({ stops: next })
  }
  async function submit() {
    if (saving || blocked) return
    if (issues.length) return jump(issues[0])
    lock(true)
    fail(undefined)
    try {
      const latest = await inventory(drafts.flatMap((t) => t.stops.flatMap((s) => s.photos)))
      const refreshedIssues = validatePhotoImport(d, latest, choices, pending)
      if (
        refreshedIssues.length ||
        latest.duplicates.some(
          (a) => !info.duplicates.some((b) => a.stopId === b.stopId && a.digest === b.digest),
        )
      ) {
        const refreshed = drafts.map((t) => ({
          ...t,
          stops: t.stops.map((s) => ({
            ...s,
            photos: s.photos.map((p) => {
              const match = latest.duplicates.find((a) => a.digest === p.digest)
              if (!match || info.duplicates.some((a) => a.digest === p.digest)) return p
              const existing = choices.find((t) => t.id === match.tripId)
              return { ...p, skip: true, duplicate: existing ? journeyName(existing) : '' }
            }),
          })),
        }))
        set({ ...session!, info: latest, drafts: refreshed })
        fail('import.recheck')
        return
      }
      const title = d.title ?? (target ? undefined : label(d))
      const signature = JSON.stringify([
        d.key,
        target?.id,
        title,
        d.startDate,
        d.endDate,
        route.map((s) => s.place),
      ])
      const key = request.current.get(signature) ?? crypto.randomUUID()
      request.current.set(signature, key)
      const { trip, uploads } = await saveDraft({ ...d, title }, key)
      saved(trip, uploads)
      if (drafts.length === 1) {
        close()
        return
      }
      const next = drafts.filter((t) => t !== d)
      const usage = latest.usage.filter((r) => r.tripId !== trip.id)
      const old = latest.usage.find((r) => r.tripId === trip.id)
      usage.push({
        tripId: trip.id,
        count: (old?.count ?? 0) + selected.length,
        bytes: (old?.bytes ?? 0) + selected.reduce((n, p) => n + p.file.size, 0),
      })
      set({
        rejected: session!.rejected,
        drafts: next,
        trips: [trip, ...choices.filter((t) => t.id !== trip.id)],
        info: { ...latest, usage },
      })
      select(0)
      pick(undefined)
      expand(undefined)
    } catch (e) {
      if (
        e instanceof ApiError &&
        ([404, 412].includes(e.status) || e.message === 'STOP_REMOVAL_NOT_CONFIRMED')
      ) {
        const fresh = await userJournal.listTrips().catch(() => null)
        pick()
        if (fresh)
          set({
            ...session!,
            trips: fresh,
            drafts: drafts.map((t) => {
              const current = fresh.find((x) => x.id === t.target?.id)
              return t === d && current ? attach(t, current) : t
            }),
          })
        fail(fresh ? 'import.changed' : 'journey.couldNotSaveYourJourneyTry')
      } else
        fail(
          e instanceof ApiError && e.status === 400
            ? 'journey.checkDatesAndPlacesBeforeSaving'
            : 'journey.couldNotSaveYourJourneyTry',
        )
    } finally {
      lock(false)
    }
  }
  return (
    <Dialog title={title} close={leave} className="journey-dialog photo-import">
      <h2>{title}</h2>
      <div className="import-body">
        <small>{tr('import.private')}</small>
        <fieldset ref={panel} disabled={saving}>
          {batch && <p>{tr('import.batchInfo', { n: valid.length })}</p>}
          {!!session.rejected.length && (
            <p role="alert">{tr('import.rejected', { files: session.rejected.join(', ') })}</p>
          )}
          {(drafts.length > 1 || missing > 0) && (
            <p>{tr('import.count', { n: drafts.length, missing })}</p>
          )}
          {drafts.length > 1 && (
            <div className="import-pair">
              <select
                aria-label={tr('atlas.journeys')}
                value={index}
                onChange={(e) => {
                  focusIssue(undefined)
                  select(+e.target.value)
                  pick(undefined)
                  fail(undefined)
                }}
              >
                {drafts.map((t, i) => (
                  <option key={t.key} value={i}>
                    {i + 1}. {label(t)} · {t.startDate || tr('import.undated')}
                  </option>
                ))}
              </select>
              <select
                aria-label={tr('import.merge')}
                value=""
                onChange={(e) => merge(e.target.value)}
              >
                <option disabled value="">
                  {tr('import.merge')}
                </option>
                {drafts.map(
                  (t, i) =>
                    t !== d && (
                      <option key={t.key} value={t.key}>
                        {i + 1}. {label(t)}
                      </option>
                    ),
                )}
              </select>
            </div>
          )}
          {(!!choices.length || target) && (
            <label>
              {tr('import.target')}
              <select
                data-target
                value={target?.id ?? ''}
                onChange={(e) => changeTarget(e.target.value)}
              >
                {target && !choices.some((t) => t.id === target.id) && (
                  <option disabled value={target.id}>
                    {tr('import.deleted')}
                  </option>
                )}
                <option value="">{tr('import.new')}</option>
                {choices.map((t) => (
                  <option key={t.id} value={t.id}>
                    {journeyName(t)} · {t.startDate ?? tr('import.undated')}
                  </option>
                ))}
              </select>
            </label>
          )}
          {issues.some((i) => i.code === 'destination') && (
            <button className="text-action" onClick={() => changeTarget(target?.id ?? '')}>
              {tr(
                target && choices.some((t) => t.id === target.id) ? 'import.refresh' : 'import.new',
              )}
            </button>
          )}
          {d.ambiguous && <small>{tr('import.choose')}</small>}
          <details className="import-title" key={d.key}>
            <summary>
              <span>
                <strong>{label(d)}</strong>
                <small>
                  {[...new Set([d.startDate, d.endDate].filter(Boolean))]
                    .map((date) => formatDate(date!))
                    .join(' – ') || tr('import.undated')}
                </small>
              </span>
              <span>{tr('countries.edit')}</span>
            </summary>
            <label>
              {tr('journey.journeyNameOptional')}
              <input
                name="title"
                maxLength={200}
                value={d.title ?? (target ? '' : label(d))}
                onChange={(e) => patch({ title: e.target.value })}
              />
            </label>
            <div className="import-pair">
              {(['startDate', 'endDate'] as const).map((field) => (
                <label key={field}>
                  {tr(field === 'startDate' ? 'journey.startDateOptional' : 'journey.endDate')}
                  <input
                    type="date"
                    name={field}
                    value={d[field] ?? ''}
                    onChange={(e) => patch({ [field]: e.target.value })}
                  />
                </label>
              ))}
            </div>
          </details>
          {stops.map((s, i) => {
            const editing = edit === s.key || picker === s.key
            const name = s.place?.name || tr('import.missing')
            const selectedHere = active(s)
            const suggestion = nearbySuggestion(stops, s)
            const unresolved = !s.place && selectedHere.length > 0
            const showSearch =
              picker === s.key ||
              (!picker &&
                unresolved &&
                !suggestion &&
                stops.find((g) => !g.place && active(g).length) === s)
            const matchingTrips =
              !target && unresolved && selectedHere[0]?.time
                ? choices.filter(
                    (t) =>
                      t.startDate &&
                      selectedHere.every(
                        (p) =>
                          p.time &&
                          p.time.slice(0, 10) >= t.startDate! &&
                          p.time.slice(0, 10) <= (t.endDate ?? t.startDate!),
                      ),
                  )
                : []
            const moveOptions = (
              <>
                <option disabled value="">
                  {tr('import.move')}
                </option>
                {stops.map(
                  (other, j) =>
                    other !== s && (
                      <option key={other.key} value={other.key}>
                        {j + 1}. {other.place?.name ?? tr('import.missing')}
                      </option>
                    ),
                )}
                <option value="new">{tr('import.newStop')}</option>
                <option value="split">{tr('import.split')}</option>
              </>
            )
            return (
              <section className="import-stop" data-stop={s.key} key={s.key}>
                <div className="import-row">
                  <strong>
                    {i + 1}. {name}{' '}
                    {s.place && (
                      <small>
                        · {countryName(catalog.find((c) => c.code === s.place?.countryCode))}
                      </small>
                    )}
                  </strong>
                  {editing && (
                    <>
                      <button
                        aria-label={tr('import.previous')}
                        disabled={!i}
                        onClick={() => shift(i, -1)}
                      >
                        <ArrowUp size={17} />
                      </button>
                      <button
                        aria-label={tr('import.next')}
                        disabled={i === stops.length - 1}
                        onClick={() => shift(i, 1)}
                      >
                        <ArrowDown size={17} />
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => {
                      editStop(editing ? undefined : s.key)
                      pick(undefined)
                    }}
                  >
                    {tr(editing ? 'countries.done' : 'countries.edit')}
                  </button>
                </div>
                {unresolved && (
                  <div className="location-help">
                    {[...new Set(selectedHere.map((p) => p.status))].map((status) => (
                      <p key={status}>
                        {tr(status === 'resolved' ? 'gps.assign' : `gps.${status}`)}
                      </p>
                    ))}
                    {suggestion && (
                      <button className="pill" onClick={() => move(s, s.photos, suggestion.key)}>
                        {tr('gps.suggest', { name: suggestion.place!.name })}
                      </button>
                    )}
                    {matchingTrips.map((t) => (
                      <button
                        key={t.id}
                        className="text-action"
                        onClick={() => {
                          changeTarget(t.id)
                          pick(undefined)
                        }}
                      >
                        {tr('gps.trip', { name: journeyName(t) })}
                      </button>
                    ))}
                    {target && (
                      <select
                        aria-label={tr('gps.stop')}
                        value=""
                        onChange={(e) => move(s, s.photos, e.target.value)}
                      >
                        <option value="" disabled>
                          {tr('gps.stop')}
                        </option>
                        {stops.map(
                          (g, n) =>
                            g.place?.id && (
                              <option key={g.key} value={g.key}>
                                {n + 1}. {g.place.name}
                              </option>
                            ),
                        )}
                      </select>
                    )}
                    {selectedHere.length === 1 ? (
                      recovery(s, selectedHere[0])
                    ) : (
                      <small>{tr('gps.select')}</small>
                    )}
                    {retrying && s.photos.some((p) => p.key === retrying) && (
                      <small role="status">{tr('import.locate')}</small>
                    )}
                  </div>
                )}
                {s.review && s.place && (
                  <div>
                    <p>{tr('import.review')}</p>
                    <button className="pill" data-confirm onClick={() => choose(s, s.place!)}>
                      {tr('journey.useThisPlace')}
                    </button>
                  </div>
                )}
                {(editing || !s.place || s.review) &&
                  !s.place?.id &&
                  (showSearch ? (
                    <>
                      <div className="import-row">
                        {Array.from(
                          new Map(
                            s.photos
                              .filter((p) => !p.skip)
                              .flatMap((p) => p.matches.map((m) => [catalogId(m), m] as const)),
                          ).values(),
                        ).map((m) => (
                          <button key={catalogId(m)} onClick={() => choose(s, m)}>
                            {m.name} · {kindLabel(m.kind)} · {m.countryCode}
                          </button>
                        ))}
                      </div>
                      <PlacePicker
                        coordinates={s.photos[0]}
                        catalog={catalog}
                        choose={(p) => choose(s, p)}
                        dirty={() => {}}
                        keep={!!s.place}
                        pending={(mode) => {
                          setPicker(s.key)
                          setPending(mode ? { key: s.key, mode } : undefined)
                        }}
                        cancel={unresolved ? undefined : () => pick(undefined)}
                      />
                    </>
                  ) : (
                    <button className="text-action" onClick={() => pick(s.key)}>
                      {tr(s.place ? 'import.change' : 'import.missing')}
                    </button>
                  ))}
                {!!s.photos.length && (
                  <>
                    <div className="import-strip">
                      {s.photos.map((p) => (
                        <button
                          key={p.key}
                          className={p.skip ? 'skipped' : ''}
                          aria-label={p.file.name}
                          aria-pressed={expanded === p.key}
                          onClick={() => expand(expanded === p.key ? undefined : p.key)}
                        >
                          <Preview file={p.file} />
                          {!p.skip &&
                            (d.cover === p.key ? <Star size={16} /> : <Check size={16} />)}
                        </button>
                      ))}
                    </div>
                    {s.photos.filter((p) => p.duplicate !== undefined).length > 0 && (
                      <small>
                        {[
                          ...new Set(
                            s.photos.map((p) => p.duplicate).filter((v) => v !== undefined),
                          ),
                        ]
                          .map((v) =>
                            v ? tr('import.duplicate') + ' · ' + v : tr('import.repeat'),
                          )
                          .join(', ')}
                      </small>
                    )}
                    {choices
                      .filter((t) =>
                        info.duplicates.some(
                          (a) => a.tripId === t.id && s.photos.some((p) => p.digest === a.digest),
                        ),
                      )
                      .map((t) => (
                        <button
                          className="text-action"
                          key={t.id}
                          onClick={() => {
                            if (confirm(tr('import.discard'))) openExisting(t)
                          }}
                        >
                          {tr('import.open', { name: journeyName(t) })}
                        </button>
                      ))}
                    {s.photos
                      .filter((p) => expanded === p.key)
                      .map((p) => (
                        <div className="import-edit" key={p.key}>
                          <small>
                            {p.file.name} · {p.time?.replace('T', ' ') ?? tr('import.undated')}
                          </small>
                          <details>
                            <summary>{tr('gps.details')}</summary>
                            <p>
                              {tr(`gps.${p.status}`)} {p.source}
                            </p>
                          </details>
                          {!p.skip && selectedHere.length > 1 && recovery(s, p)}
                          <div className="import-row">
                            <button
                              onClick={() =>
                                replace(s, {
                                  photos: s.photos.map((a) =>
                                    a === p ? { ...a, skip: !p.skip } : a,
                                  ),
                                })
                              }
                            >
                              {p.skip ? tr('upload.addPhotos') : tr('upload.removePhoto')}
                            </button>
                            {!p.skip && (
                              <button
                                aria-pressed={d.cover === p.key}
                                onClick={() =>
                                  patch({ cover: d.cover === p.key ? undefined : p.key })
                                }
                              >
                                <Star size={15} />
                                {tr('import.cover')}
                              </button>
                            )}
                          </div>
                          <select
                            aria-label={tr('upload.moveSelectedPhoto')}
                            value=""
                            onChange={(e) => move(s, [p], e.target.value)}
                          >
                            {moveOptions}
                          </select>
                        </div>
                      ))}
                    {(editing || !s.place || s.review) && (
                      <div className="import-row">
                        <button
                          onClick={() =>
                            replace(s, {
                              photos: s.photos.map((p) => ({ ...p, skip: !!selectedHere.length })),
                            })
                          }
                        >
                          {tr(selectedHere.length ? 'import.skip' : 'import.include')} (
                          {selectedHere.length}/{s.photos.length})
                        </button>
                        <select
                          data-group
                          aria-label={tr('journey.move')}
                          value=""
                          onChange={(e) => move(s, s.photos, e.target.value)}
                        >
                          {moveOptions}
                        </select>
                      </div>
                    )}
                  </>
                )}
              </section>
            )
          })}
          <strong>
            {quantity('photos', selected.length)} · {quantity('stops', route.length)}
          </strong>
          {target && (
            <small>
              {tr('import.preview', {
                old: target.stops.length,
                added: route.length - target.stops.length,
              })}{' '}
              {tr(
                replacingCover
                  ? 'import.newCover'
                  : target.coverPhotoId
                    ? 'import.keepCover'
                    : 'import.autoCover',
              )}
            </small>
          )}
          {available >= selected.length &&
            remaining >= 0 &&
            (available - selected.length < 10 || remaining < 104857600) && (
              <small>
                {tr('import.quota', { max: available, mb: Math.floor(remaining / 1048576) })}
              </small>
            )}
          {incomplete.length > 0 &&
            missing < selected.length &&
            stops.some((s) => !incomplete.includes(s) && active(s).length) && (
              <button
                className="text-action"
                onClick={() => {
                  patch({
                    stops: stops.map((s) =>
                      incomplete.includes(s)
                        ? { ...s, photos: s.photos.map((p) => ({ ...p, skip: true })) }
                        : s,
                    ),
                  })
                  pick()
                }}
              >
                {tr('import.skipMissing', { n: incomplete.flatMap(active).length })}
              </button>
            )}
          {skipped.length > 0 && (
            <button
              className="text-action"
              onClick={() =>
                jump({
                  code: 'empty',
                  photo: skipped[0].key,
                  stop: stops.find((s) => s.photos.includes(skipped[0]))?.key,
                })
              }
            >
              {tr('import.showSkipped', { n: skipped.length })}
            </button>
          )}
          {error && (
            <p role="alert" data-save-error>
              {tr(error)}
            </p>
          )}
          <div className="import-issues" aria-live="polite" id="import-issues">
            {!!issues.length && <strong>{tr('import.problems', { n: issues.length })}</strong>}
            {issues.map((issue, i) => (
              <button key={i} onClick={() => jump(issue)}>
                {tr(`issue.${issue.code}`, issue.params)}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
      {hint && (
        <small className="import-hint" role="status">
          {tr(`issue.${hint.code}`, hint.params)}
        </small>
      )}
      <button
        className="start-primary"
        aria-describedby="import-issues"
        disabled={!!(saving || blocked)}
        onClick={submit}
      >
        {tr(
          saving
            ? retrying
              ? 'import.locate'
              : 'import.saving'
            : blocked
              ? 'import.uploading'
              : issues.length
                ? 'import.complete'
                : error === 'journey.couldNotSaveYourJourneyTry'
                  ? 'import.retry'
                  : target
                    ? 'import.update'
                    : 'import.create',
        )}
      </button>
    </Dialog>
  )
}
