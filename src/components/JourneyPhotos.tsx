import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Star, Trash2 } from 'lucide-react'
import type { UserTrip } from '../domain/journal'
import { userJournal, ApiError } from '../data/userJournal'
import { Dialog } from './Dialog'
import { FileButton, type Upload } from './PhotoUploads'

export function JourneyPhotos({
  trip,
  stop,
  busy,
  refresh,
  enqueue,
}: {
  trip: UserTrip
  stop: UserTrip['stops'][number]
  busy: boolean
  refresh: (id: string) => Promise<void>
  enqueue: (files: Upload[]) => void
}) {
  const [selected, select] = useState<string>()
  const [saving, save] = useState(false)
  const [error, warn] = useState('')
  const start = useRef(0)
  const ids = trip.stops.flatMap((s) => s.photoIds)
  const index = selected ? ids.indexOf(selected) : -1
  const current = trip.stops.find((s) => selected && s.photoIds.includes(selected))
  function move(delta: number) {
    select(ids[(index + delta + ids.length) % ids.length])
    warn('')
  }
  useEffect(() => {
    if (index < 0) return
    function key(e: KeyboardEvent) {
      if (e.target instanceof HTMLSelectElement) return
      if (e.key === 'ArrowRight') move(1)
      if (e.key === 'ArrowLeft') move(-1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  async function change(action: () => Promise<void>) {
    save(true)
    warn('')
    try {
      await action()
      await refresh(trip.id)
    } catch (e) {
      warn(
        e instanceof ApiError && e.status === 409
          ? 'This place already has that photo.'
          : 'Could not save this change. Check the latest journey and try again.',
      )
      await refresh(trip.id).catch(() => {})
    } finally {
      save(false)
    }
  }
  function remove(id: string) {
    if (window.confirm('Permanently delete this photo and its original?'))
      void change(() => userJournal.removePhoto(trip, id))
  }
  return (
    <div className="stop-photos">
      <div className="photo-grid">
        {stop.photoIds.map((id, i) => (
          <button
            key={id}
            onClick={() => select(id)}
            aria-label={'Open ' + stop.place.name + ' photo ' + (i + 1)}
          >
            <img loading="lazy" src={'/api/v1/photos/' + id + '/thumbnail'} alt="" />
            {trip.coverPhotoId === id && <span>★ Cover</span>}
          </button>
        ))}
      </div>
      {stop.photos
        ?.filter((p) => p.status !== 'ready')
        .map((p) => (
          <div key={p.id} className="photo-state">
            {p.status === 'failed' ? (
              <>
                Could not process photo.{' '}
                <button disabled={busy || saving} onClick={() => remove(p.id)}>
                  Delete
                </button>
              </>
            ) : (
              'Processing photo…'
            )}
          </div>
        ))}
      <FileButton
        add={(files) =>
          enqueue(
            files.map((file, i) => ({
              key: crypto.randomUUID(),
              file,
              stop: stop.id,
              place: stop.place.name,
              tripId: trip.id,
              cover: !trip.coverPhotoId && i === 0,
            })),
          )
        }
      />
      {!current && error && <p role="alert">{error}</p>}
      {current && selected && (
        <Dialog title="Journey photo" className="private-viewer" close={() => select(undefined)}>
          <div className="viewer-stage">
            {ids.length > 1 && (
              <button aria-label="Previous photo" onClick={() => move(-1)}>
                <ChevronLeft />
              </button>
            )}
            <img
              src={'/api/v1/photos/' + selected + '/display'}
              alt={current.place.name}
              onTouchStart={(e) => {
                start.current = e.touches[0].clientX
              }}
              onTouchEnd={(e) => {
                const delta = e.changedTouches[0].clientX - start.current
                if (Math.abs(delta) > 50) move(delta < 0 ? 1 : -1)
              }}
            />
            {ids.length > 1 && (
              <button aria-label="Next photo" onClick={() => move(1)}>
                <ChevronRight />
              </button>
            )}
          </div>
          <p>
            {current.place.name} · {index + 1} / {ids.length}
          </p>
          <fieldset disabled={busy || saving}>
            <button
              disabled={trip.coverPhotoId === selected}
              onClick={() => void change(() => userJournal.setCover(trip, selected))}
            >
              <Star size={16} fill={trip.coverPhotoId === selected ? 'currentColor' : 'none'} />
              {trip.coverPhotoId === selected ? 'Cover' : 'Set as cover'}
            </button>
            {trip.stops.length > 1 && (
              <select
                aria-label="Move photo to"
                value={current.id}
                onChange={(e) => {
                  const target = e.target.value
                  void change(() => userJournal.movePhoto(trip, selected, target))
                }}
              >
                {trip.stops.map((s, i) => (
                  <option key={s.id} value={s.id}>
                    {i + 1}. {s.place.name}
                  </option>
                ))}
              </select>
            )}
            <button onClick={() => remove(selected)}>
              <Trash2 size={16} /> Delete photo
            </button>
          </fieldset>
          {error && <p role="alert">{error}</p>}
        </Dialog>
      )}
    </div>
  )
}
