import { describe, expect, it } from 'vitest'
import {
  nearbySuggestion,
  attach,
  validatePhotoImport,
  intactRoute,
  replacePhoto,
  limits,
  localTime,
  propose,
  type ImportPhoto,
  type Nearby,
} from './photoImport'
import type { UserTrip } from './journal'
const milan: Nearby = {
  geonameId: 1,
  name: 'Milan',
  region: 'Lombardy',
  countryCode: 'ITA',
  position: [9, 45],
  km: 1,
  population: 1300000,
}
const como = { ...milan, geonameId: 2, name: 'Como' }
const photo = (day?: string, ...matches: Nearby[]): ImportPhoto => ({
  key: crypto.randomUUID(),
  file: new File(['test'], 'a.jpg'),
  digest: 'a',
  status: matches.length ? 'resolved' : 'gps_missing',
  time: day ? '2025-06-' + day + 'T11:30:00' : undefined,
  matches,
})
const journey: UserTrip = {
  favorite: false,
  id: 'a',
  version: '1',
  startDate: '2025-06-07',
  endDate: '2025-06-09',
  title: 'Italy',
  coverPhotoId: 'cover',
  stops: [
    {
      id: 'one',
      geonameId: 1,
      photoIds: ['cover'],
      note: 'keep',
      place: {
        id: 'one',
        name: 'Milan',
        country: { code: 'ITA', name: 'Italy', continent: 'Europe' },
        position: [9, 45],
      },
    },
  ],
}
describe('photo suggestions', () => {
  it('keeps camera dates without converting timezone or inventing a date', () => {
    expect(localTime('2025:06:07 00:01:00')).toBe('2025-06-07T00:01:00')
    for (const v of ['2025:02:30 09:00:00', 'garbage', undefined])
      expect(localTime(v)).toBeUndefined()
  })
  it('groups a central district with its city while preserving the nearest alternative', () => {
    const district = { ...milan, geonameId: 3, name: 'Duomo', km: 0.1, population: 16765 }
    const [trip] = propose([photo('07', district, milan), photo('07', milan)], [])
    expect(trip.stops).toHaveLength(1)
    expect(trip.stops[0].place?.name).toBe('Milan')
    expect(trip.stops[0].photos[0].matches[0].name).toBe('Duomo')
  })
  it('orders visits, preserves returns, splits after seven days and separates undated photos', () => {
    const groups = propose(
      [
        photo('09', milan),
        photo('07', milan),
        photo('08', como),
        photo('07', milan),
        photo('16', milan),
        photo('24', como),
        photo(),
      ],
      [],
    )
    expect(groups.map((g) => g.stops.map((s) => s.photos.length))).toEqual([[2, 1, 2], [1], [1]])
    expect(groups[2].startDate).toBeUndefined()
    expect(groups[2].stops[0].place).toBeUndefined()
  })
  it('keeps the existing itinerary intact and appends a place', () => {
    const [d] = propose([photo('07', milan), photo('08', como)], [journey])
    expect(d.target).toBe(journey)
    expect(d.stops[0].place).toMatchObject({ id: 'one', note: 'keep' })
    expect(d.stops[1].place?.name).toBe('Como')
    expect(d.stops[1].place).not.toHaveProperty('km')
    expect(journey.stops).toHaveLength(1)
  })
  it('requires review near borders and for distant matches and avoids ambiguous trips', () => {
    const [d] = propose(
      [photo('07', milan, { ...como, countryCode: 'CHE' }), photo('08', { ...como, km: 11 })],
      [journey, { ...journey, id: 'b' }],
    )
    expect(d.ambiguous).toBe(true)
    expect(d.target).toBeUndefined()
    expect(d.stops.every((s) => s.review)).toBe(true)
  })
  it('limits by remaining account, trip and storage capacity', () => {
    expect(
      limits(
        {
          photoLimit: 8,
          tripLimit: 5,
          storageLimit: 10,
          duplicates: [],
          usage: [{ tripId: 'a', count: 4, bytes: 8 }],
        },
        [photo()],
        journey,
      ),
    ).toEqual({ account: 4, trip: 1, available: 1, remaining: -2 })
  })
})
it('limits suggestions to consistent same-day anchors', () => {
  const at = (hour: string, ...places: Nearby[]) => ({
    ...photo('07', ...places),
    time: '2025-06-07T' + hour + ':00',
  })
  function suggestion(...files: ImportPhoto[]) {
    const [d] = propose(files, [])
    return nearbySuggestion(
      d.stops,
      d.stops.find((s) => !s.place)!,
    )?.place?.name
  }
  expect(suggestion(at('10:00', milan), at('10:30'))).toBe('Milan')
  expect(suggestion(at('10:00', milan), at('11:00'), at('12:00', milan))).toBe('Milan')
  expect(suggestion(at('10:00', milan), at('10:10'), at('10:15', como))).toBeUndefined()
  expect(suggestion(at('10:00', milan), at('10:31'))).toBeUndefined()
  expect(
    suggestion(at('23:59', milan), { ...photo(), time: '2025-06-08T00:01:00' }),
  ).toBeUndefined()
})
it('replaces only the selected photo and retains manual fields', () => {
  const a = photo('07'),
    b = photo('07')
  const [d] = propose([a, b], [])
  const result = replacePhoto(
    { ...d, title: 'Test', startDate: '2025-06-01', cover: b.key },
    d.stops[0],
    a,
    photo('08', como),
  )
  expect(result).toMatchObject({
    title: 'Test',
    startDate: '2025-06-01',
    endDate: '2025-06-08',
    cover: b.key,
  })
  expect(result.stops[0].photos).toEqual([b])
  expect(result.stops[1].place?.name).toBe('Como')
})
const room = { photoLimit: 500, tripLimit: 300, storageLimit: 50000, usage: [], duplicates: [] }
it('detaches identifiers and preserves assigned photos when switching repeatedly', () => {
  const original = propose([photo('07', milan), photo('08', como)], [])[0]
  const b = { ...journey, id: 'b', stops: [{ ...journey.stops[0], id: 'two' }] }
  const second = attach(attach(original, journey), b)
  expect(second.stops.map((s) => s.place?.id)).toEqual(['two', undefined])
  const custom = attach(attach({ ...original, title: 'Custom', startDate: '2025-01-01' }, journey))
  expect(custom).toMatchObject({ title: 'Custom', startDate: '2025-01-01' })
  const detached = attach(second)
  expect(detached.target).toBeUndefined()
  expect(detached.title).toBeUndefined()
  expect(detached.stops.map((s) => s.place?.name)).toEqual(['Milan', 'Como'])
  expect(detached.stops.every((s) => !s.place?.id && !s.place?.note)).toBe(true)
  expect(intactRoute({ ...second, stops: second.stops.slice(1) })).toBe(false)
  expect(intactRoute({ ...second, target: undefined })).toBe(false)
  expect(validatePhotoImport(second, room, [])[0].code).toBe('destination')
})
it('identifies incomplete assignments, skipped selections, duplicates, pending edits and dates', () => {
  const p = photo()
  const [d] = propose([p], [])
  const key = d.stops[0].key
  expect(validatePhotoImport(d, room, [])[0]).toMatchObject({ code: 'location', stop: key })
  p.skip = true
  expect(validatePhotoImport(d, room, [])[0].code).toBe('empty')
  p.duplicate = 'Italy'
  expect(validatePhotoImport(d, room, [])[0].code).toBe('duplicates')
  p.skip = false
  d.stops[0].place = milan
  expect(validatePhotoImport(d, room, [])).toEqual([])
  for (const mode of ['manual', 'query'] as const)
    expect(validatePhotoImport(d, room, [], { key, mode })[0].code).toBe(mode)
  d.stops[0].review = true
  d.startDate = '2099-01-01'
  d.endDate = '2024-01-01'
  expect(validatePhotoImport(d, room, []).map((i) => i.code)).toEqual([
    'review',
    'startDate',
    'endDate',
  ])
  const attached = attach(propose([photo('07', milan)], [])[0], journey)
  expect(
    validatePhotoImport(
      attached,
      { ...room, duplicates: [{ digest: 'a', tripId: 'a', stopId: 'one' }] },
      [journey],
    )[0].code,
  ).toBe('same')
})
it('reports each capacity issue with an actionable target', () => {
  const [d] = propose([photo('07', milan)], [])
  const issues = validatePhotoImport(
    d,
    { ...room, photoLimit: 0, tripLimit: 0, storageLimit: 1 },
    [],
  )
  expect(issues.map((i) => i.code)).toEqual(['accountLimit', 'tripLimit', 'storage'])
  expect(issues.every((i) => i.photo === d.stops[0].photos[0].key)).toBe(true)
  expect(issues[2].params).toEqual({ mb: 1 })
  const many = {
    ...d,
    stops: Array.from({ length: 201 }, (_, i) => ({ ...d.stops[0], key: String(i) })),
  }
  expect(validatePhotoImport(many, room, []).map((i) => i.code)).toEqual(['fileLimit', 'stopLimit'])
})

it('keeps attractions selectable without splitting a city into automatic stops', () => {
  const park = {
    ...milan,
    geonameId: undefined,
    placeId: -42,
    kind: 'park',
    name: 'Park',
    km: 0,
    population: 0,
  }
  const [draft] = propose([photo('07', park, milan), photo('08', milan)], [])
  expect(draft.stops).toHaveLength(1)
  expect(draft.stops[0].place?.name).toBe('Milan')
  expect(draft.stops[0].photos[0].matches).toContain(park)
  expect(propose([photo('09', park)], [])[0].stops[0].place).toBeUndefined()
})
