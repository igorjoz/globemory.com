import { catalogId } from './journal'
import type { PlaceMatch, StopInput, UserTrip } from './journal'
import { stopInput } from './journeys'

export type Nearby = PlaceMatch & { km: number; population: number }
export type LocationStatus =
  | 'gps_found'
  | 'gps_missing'
  | 'gps_invalid'
  | 'metadata_error'
  | 'place_not_found'
  | 'lookup_error'
  | 'resolved'
export type Metadata = {
  status: LocationStatus
  source?: 'EXIF' | 'XMP'
  digest: string
  time?: string
  latitude?: number
  longitude?: number
}
export type ImportPhoto = Metadata & {
  key: string
  file: File
  matches: Nearby[]
  skip?: boolean
  duplicate?: string
}
export type ImportStop = { key: string; place?: StopInput; photos: ImportPhoto[]; review?: boolean }
export type ImportTrip = {
  key: string
  target: UserTrip | undefined
  stops: ImportStop[]
  title?: string
  startDate?: string
  endDate?: string
  cover?: string
  ambiguous?: boolean
  newFields?: Pick<ImportTrip, 'title' | 'startDate' | 'endDate'>
}
export type Inventory = {
  duplicates: { digest: string; tripId: string; stopId: string }[]
  usage: { tripId: string; count: number; bytes: number }[]
  photoLimit: number
  tripLimit: number
  storageLimit: number
}

export function asStop({ name, placeId, geonameId, countryCode, position }: StopInput): StopInput {
  return { name, placeId, geonameId, countryCode, position }
}
export function localTime(value: unknown) {
  if (typeof value !== 'string') return
  const stamp = value.replace(/^(\d{4}):(\d\d):(\d\d) /, '$1-$2-$3T').slice(0, 19)
  if (
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(stamp) &&
    !stamp.startsWith('0000') &&
    Number.isFinite(Date.parse(stamp + 'Z')) &&
    new Date(stamp + 'Z').toISOString().startsWith(stamp)
  )
    return stamp
}
export function newDraft(stops: ImportStop[]): ImportTrip {
  const dates = stops
    .flatMap((s) => s.photos.flatMap((p) => (p.time ? [p.time.slice(0, 10)] : [])))
    .sort()
  return {
    target: undefined,
    key: crypto.randomUUID(),
    stops,
    startDate: dates[0],
    endDate: dates.at(-1),
  }
}
export function attach(draft: ImportTrip, target?: UserTrip): ImportTrip {
  const groups = draft.stops
    .filter((s) => s.photos.length)
    .map((s) => ({ ...s, place: s.place && asStop(s.place) }))
  const base = newDraft(groups)
  const newFields = draft.target
    ? draft.newFields
    : {
        title: draft.title,
        ...(draft.startDate !== base.startDate && { startDate: draft.startDate }),
        ...(draft.endDate !== base.endDate && { endDate: draft.endDate }),
      }
  if (!target) return { ...base, ...newFields, key: draft.key }
  const stops: ImportStop[] = target.stops.map((s) => ({
    key: s.id,
    place: stopInput(s),
    photos: [],
  }))
  for (const group of groups) {
    const matches = stops.filter(
      (s) =>
        s.place?.id &&
        group.place &&
        ((catalogId(group.place) && catalogId(s.place) === catalogId(group.place)) ||
          (!catalogId(s.place) &&
            s.place.countryCode === group.place.countryCode &&
            s.place.name === group.place.name &&
            s.place.position.every((v, i) => v === group.place!.position[i]))),
    )
    if (matches.length === 1 && !matches[0].photos.length && !group.review)
      matches[0].photos = group.photos
    else
      stops.push({ ...group, key: crypto.randomUUID(), review: group.review || matches.length > 1 })
  }
  return {
    key: draft.key,
    target,
    newFields,
    stops,
    title: target.title,
    startDate: target.startDate,
    endDate: target.endDate,
  }
}
export function propose(photos: ImportPhoto[], trips: UserTrip[]) {
  const groups: ImportStop[][] = []
  let last: ImportPhoto | undefined
  for (const p of [...photos].sort((a, b) =>
    a.time && b.time ? a.time.localeCompare(b.time) : Number(!!b.time) - Number(!!a.time),
  )) {
    if (
      !last ||
      (last.time && !p.time) ||
      (p.time && last.time && Date.parse(p.time + 'Z') - Date.parse(last.time + 'Z') > 7 * 86400000)
    )
      groups.push([])
    const stops = groups.at(-1)!
    // GeoNames includes districts. Prefer a nearby city centre when it clearly
    // dominates the nearest settlement, retaining all alternatives for review.
    const settlements = p.matches.filter((m) => !m.kind || m.kind === 'settlement')
    const nearest = settlements[0]
    const match =
      settlements.find(
        (m) =>
          m.countryCode === nearest.countryCode &&
          m.km <= 1.5 &&
          m.population >= Math.max(50000, nearest.population * 10),
      ) ?? nearest
    const review =
      !!match && (match.km > 10 || settlements.some((m) => m.countryCode !== match.countryCode))
    const prev = stops.at(-1)
    if (
      prev &&
      catalogId(prev.place) === catalogId(match) &&
      prev.review === review &&
      (match || prev.photos[0].status === p.status)
    )
      prev.photos.push(p)
    else
      stops.push({ key: crypto.randomUUID(), place: match && asStop(match), review, photos: [p] })
    last = p
  }
  return groups.map((stops) => {
    const draft = newDraft(stops)
    if (!draft.startDate) return draft
    const candidates = trips.filter(
      (t) =>
        t.startDate &&
        t.startDate <= draft.startDate! &&
        (t.endDate ?? t.startDate) >= draft.endDate!,
    )
    const local = candidates.filter((t) =>
      t.stops.some((s) => stops.some((g) => g.place?.countryCode === s.place.country.code)),
    )
    const best = local.length ? local : candidates
    if (best.length === 1 && local.length) return attach(draft, best[0])
    return { ...draft, ambiguous: !!best.length }
  })
}
export function limits(info: Inventory, files: ImportPhoto[], target?: UserTrip) {
  const used = info.usage.reduce((n, r) => n + r.count, 0)
  const bytes = info.usage.reduce((n, r) => n + r.bytes, 0)
  const local = info.usage.find((r) => r.tripId === target?.id)?.count ?? 0
  return {
    account: Math.max(0, info.photoLimit - used),
    trip: Math.max(0, info.tripLimit - local),
    available: Math.max(0, Math.min(info.photoLimit - used, info.tripLimit - local)),
    remaining: info.storageLimit - bytes - files.reduce((n, p) => n + p.file.size, 0),
  }
}

// Use only directly located photos. Inferences must never propagate to another group.
export function nearbySuggestion(stops: ImportStop[], group: ImportStop) {
  if (group.place) return
  const anchors = stops
    .flatMap((s) =>
      s.place && !s.review
        ? s.photos
            .filter(
              (p) =>
                !p.skip &&
                p.status === 'resolved' &&
                p.time &&
                p.matches.some((m) => catalogId(m) === catalogId(s.place)),
            )
            .map((p) => ({ time: p.time!, stop: s }))
        : [],
    )
    .sort((a, b) => a.time.localeCompare(b.time))
  let result: ImportStop | undefined
  for (const photo of group.photos.filter((p) => !p.skip)) {
    if (!photo.time || photo.latitude !== undefined) return
    const time = photo.time
    const day = anchors.filter((a) => a.time.slice(0, 10) === time.slice(0, 10))
    const close = day.filter(
      (a) => Math.abs(Date.parse(a.time + 'Z') - Date.parse(time + 'Z')) <= 1800000,
    )
    const left = day.findLast((a) => a.time <= time),
      right = day.find((a) => a.time >= time)
    if (left && right && catalogId(left.stop.place) !== catalogId(right.stop.place)) return
    const candidate = close[0]?.stop ?? (left && right ? left.stop : undefined)
    if (
      !candidate ||
      close.some((a) => catalogId(a.stop.place) !== catalogId(candidate.place)) ||
      (result && result !== candidate)
    )
      return
    result = candidate
  }
  return result
}

export function replacePhoto(
  d: ImportTrip,
  group: ImportStop,
  old: ImportPhoto,
  next: ImportPhoto,
) {
  const photos = group.photos.map((p) => (p === old ? next : p))
  const proposed = propose([next], [])[0].stops[0]
  const rest = group.photos.filter((p) => p !== old)
  const existing = d.stops.filter(
    (s) =>
      catalogId(proposed.place) && catalogId(s.place) === catalogId(proposed.place) && !s.review,
  )
  const destination = existing.length === 1 && !proposed.review ? existing[0] : undefined
  const stops = d.stops.flatMap((s) => {
    if (s === destination) return [{ ...s, photos: [...s.photos, next] }]
    if (s !== group) return [s]
    if (!proposed.place) return [{ ...s, photos }]
    return [...(rest.length ? [{ ...s, photos: rest }] : []), ...(destination ? [] : [proposed])]
  })
  const before = newDraft(d.stops),
    after = newDraft(stops)
  return {
    ...d,
    stops,
    startDate: !d.target && before.startDate === d.startDate ? after.startDate : d.startDate,
    endDate: !d.target && before.endDate === d.endDate ? after.endDate : d.endDate,
  }
}

export function intactRoute(d: ImportTrip) {
  const ids = d.stops.flatMap((s) => (s.place?.id ? [s.place.id] : []))
  const expected = d.target?.stops ?? []
  return ids.length === expected.length && expected.every((s) => ids.includes(s.id))
}
export type ImportIssue = {
  code:
    | 'destination'
    | 'empty'
    | 'duplicates'
    | 'same'
    | 'location'
    | 'review'
    | 'query'
    | 'manual'
    | 'startDate'
    | 'endDate'
    | 'accountLimit'
    | 'tripLimit'
    | 'storage'
    | 'stopLimit'
    | 'fileLimit'
    | 'title'
  stop?: string
  photo?: string
  params?: Record<string, number | string>
}
export type PendingPlace = { key: string; mode: 'query' | 'manual' }
export function validatePhotoImport(
  d: ImportTrip,
  info: Inventory,
  trips: UserTrip[],
  pending?: PendingPlace,
) {
  const issues: ImportIssue[] = []
  if (
    !intactRoute(d) ||
    (d.target && !trips.some((t) => t.id === d.target?.id && t.version === d.target.version))
  )
    issues.push({ code: 'destination' })
  const photos = d.stops.flatMap((s) => s.photos)
  const selected = photos.filter((p) => !p.skip)
  const first = photos[0]
  if (!selected.length)
    issues.push({
      code:
        photos.length && photos.every((p) => p.duplicate !== undefined) ? 'duplicates' : 'empty',
      stop: d.stops.find((s) => s.photos.length)?.key,
      photo: first?.key,
    })
  for (const [i, s] of d.stops.entries()) {
    const active = s.photos.filter((p) => !p.skip)
    if (!active.length) continue
    const params = { n: i + 1, count: active.length }
    const duplicate = active.find(
      (p, j) =>
        active.findIndex((a) => a.digest === p.digest) !== j ||
        info.duplicates.some((a) => a.digest === p.digest && a.stopId === s.place?.id),
    )
    if (duplicate) issues.push({ code: 'same', stop: s.key, photo: duplicate.key, params })
  }
  for (const [i, s] of d.stops.entries()) {
    const count = s.photos.filter((p) => !p.skip).length
    if (!count) continue
    const params = { n: i + 1, count }
    if (pending?.key === s.key) issues.push({ code: pending.mode, stop: s.key, params })
    else if (
      !s.place ||
      !s.place.name.trim() ||
      s.place.name.length > 200 ||
      !s.place.countryCode ||
      s.place.position.some((v, j) => !Number.isFinite(v) || Math.abs(v) > (j ? 90 : 180))
    )
      issues.push({ code: 'location', stop: s.key, params })
    else if (s.review) issues.push({ code: 'review', stop: s.key, params })
  }
  const { startDate: start, endDate: end } = d
  if ((d.title?.trim().length ?? 0) > 200) issues.push({ code: 'title' })
  if (start && (!localTime(start + 'T00:00:00') || start > new Date().toISOString().slice(0, 10)))
    issues.push({ code: 'startDate' })
  if (end && (!localTime(end + 'T00:00:00') || (start && end < start)))
    issues.push({ code: 'endDate' })
  const quota = limits(info, selected, d.target)
  function limit(code: ImportIssue['code'], max: number) {
    if (selected.length <= max) return
    const photo = selected[max]
    issues.push({
      code,
      params: { max, n: selected.length - max },
      photo: photo.key,
      stop: d.stops.find((s) => s.photos.includes(photo))?.key,
    })
  }
  limit('fileLimit', 200)
  limit('accountLimit', quota.account)
  limit('tripLimit', quota.trip)
  if (quota.remaining < 0 && selected.length) {
    const photo = selected.reduce((a, b) => (a.file.size > b.file.size ? a : b))
    issues.push({
      code: 'storage',
      params: { mb: Math.ceil(-quota.remaining / 1048576) },
      photo: photo.key,
      stop: d.stops.find((s) => s.photos.includes(photo))?.key,
    })
  }
  const route = d.stops.filter((s) => s.place?.id || s.photos.some((p) => !p.skip))
  if (route.length > 200)
    issues.push({
      code: 'stopLimit',
      params: { n: route.length - 200 },
      stop: route.findLast((s) => !s.place?.id)?.key,
    })
  return issues
}
