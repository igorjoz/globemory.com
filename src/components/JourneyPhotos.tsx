import { tr, type Message } from '../i18n'
import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Star, Trash2 } from 'lucide-react'
import type { UserTrip } from '../domain/journal'
import { userJournal, ApiError } from '../data/userJournal'
import { Dialog } from './Dialog'
import { FileButton, type Upload } from './PhotoUploads'

function usePhotoChanges(trip: UserTrip, refresh: ViewerActions['refresh']) {
  const [saving, save] = useState(false)
  const [error, warn] = useState<Message | ''>('')
  async function change(action: () => Promise<void>) {
    save(true)
    warn('')
    try {
      await action()
      await refresh(trip.id)
    } catch (e) {
      warn(
        e instanceof ApiError && e.status === 409
          ? 'photo.thisPlaceAlreadyHasThatPhoto'
          : 'photo.couldNotSaveThisChangeCheck',
      )
      await refresh(trip.id).catch(() => {})
    } finally {
      save(false)
    }
  }
  function remove(id: string) {
    if (window.confirm(tr('photo.deleteWarning')))
      void change(() => userJournal.removePhoto(trip, id))
  }
  return { saving, error, warn, change, remove }
}

export function JourneyPhotos({
  initialPhoto,
  trip,
  stop,
  busy,
  refresh,
  enqueue,
}: {
  initialPhoto?: string
  trip: UserTrip
  stop: UserTrip['stops'][number]
  busy: boolean
  refresh: (id: string) => Promise<void>
  enqueue: (files: Upload[]) => void
}) {
  const [selected, select] = useState<string | undefined>(initialPhoto)
  const { saving, error, remove } = usePhotoChanges(trip, refresh)
  return (
    <div className="stop-photos">
      <div className="photo-grid">
        {stop.photoIds.map((id, i) => (
          <button
            key={id}
            onClick={() => select(id)}
            aria-label={tr('photo.openAt', { name: stop.place.name, index: i + 1 })}
          >
            <img loading="lazy" src={'/api/v1/photos/' + id + '/thumbnail'} alt="" />
            {trip.coverPhotoId === id && (
              <span title={tr('photo.coverBadge')}>
                <Star fill="currentColor" size={13} />
                <b className="cover-label">{tr('photo.coverBadge')}</b>
              </span>
            )}
          </button>
        ))}
      </div>
      {stop.photos
        ?.filter((p) => p.status !== 'ready')
        .map((p) => (
          <div key={p.id} className="photo-state">
            {p.status === 'failed' ? (
              <>
                {tr('photo.couldNotProcessPhoto')}{' '}
                <button disabled={busy || saving} onClick={() => remove(p.id)}>
                  {tr('journey.delete')}
                </button>
              </>
            ) : (
              tr('photo.processingPhoto')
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
      {!selected && error && <p role="alert">{tr(error)}</p>}
      {selected && (
        <PrivateViewer
          key={selected}
          initialPhoto={selected}
          trip={trip}
          busy={busy}
          refresh={refresh}
          close={() => select(undefined)}
        />
      )}
    </div>
  )
}

export interface ViewerActions {
  busy: boolean
  refresh: (id: string) => Promise<void>
}
export function PrivateViewer({
  initialPhoto,
  trip,
  busy,
  refresh,
  close,
  open,
  story,
  code,
}: ViewerActions & {
  initialPhoto: string
  trip: UserTrip
  close: () => void
  open?: (stop: string) => void
  story?: () => void
  code?: string
}) {
  const [selected, select] = useState(initialPhoto)
  const { saving, error, warn, change, remove } = usePhotoChanges(trip, refresh)
  const start = useRef(0)
  const ids = trip.stops
    .filter((s) => !code || s.place.country.code === code)
    .flatMap((s) => s.photoIds)
  const index = selected ? ids.indexOf(selected) : -1
  const current = trip.stops.find((s) => selected && s.photoIds.includes(selected))
  function move(delta: number) {
    select(ids[(index + delta + ids.length) % ids.length])
    warn('')
  }
  useEffect(() => {
    if (index < 0) return
    function key(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLSelectElement ||
        (story && document.querySelector('.memory-story[open]'))
      )
        return
      if (e.key === 'ArrowRight') move(1)
      if (e.key === 'ArrowLeft') move(-1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  useEffect(() => {
    if (index < 0) close()
  }, [index, close])
  if (!current || index < 0) return null
  return (
    <Dialog title={tr('photo.journeyPhoto')} className="private-viewer" close={close}>
      <div className="viewer-stage">
        {ids.length > 1 && (
          <button aria-label={tr('common.previousPhoto')} onClick={() => move(-1)}>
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
          <button aria-label={tr('common.nextPhoto')} onClick={() => move(1)}>
            <ChevronRight />
          </button>
        )}
      </div>
      <p>
        {current.place.name} · {index + 1} / {ids.length}
      </p>
      <fieldset disabled={busy || saving}>
        {story && <button onClick={story}>{tr('atlas.openStory')}</button>}
        {open && <button onClick={() => open(current.id)}>{tr('atlas.viewJourney')}</button>}
        <button
          disabled={trip.coverPhotoId === selected}
          onClick={() => void change(() => userJournal.setCover(trip, selected))}
        >
          <Star size={16} fill={trip.coverPhotoId === selected ? 'currentColor' : 'none'} />
          {trip.coverPhotoId === selected ? tr('photo.cover') : tr('photo.setAsCover')}
        </button>
        {trip.stops.length > 1 && (
          <select
            aria-label={tr('photo.movePhotoTo')}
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
          <Trash2 size={16} /> {tr('photo.deletePhoto')}
        </button>
      </fieldset>
      {error && <p role="alert">{tr(error)}</p>}
    </Dialog>
  )
}
