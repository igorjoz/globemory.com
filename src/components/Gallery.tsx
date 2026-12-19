import { tr, quantity } from '../i18n'
import { useEffect, useRef, useState, useCallback } from 'react'
import { ChevronLeft, ChevronRight, MapPin } from 'lucide-react'
import { Dialog } from './Dialog'
import { Picture } from './Memory'
import type { Trip, Photo } from '../domain/model'
import { decodePhoto } from '../domain/atlas'
import { formatDate } from '../domain/history'
export default function Gallery({
  trips,
  placePhotos,
  initial,
  close,
  locate,
}: {
  trips: Trip[]
  placePhotos?: Photo[]
  initial?: Photo
  close: () => void
  locate: (p: Photo) => void
}) {
  const photos = placePhotos ?? trips.flatMap((t) => t.entries.flatMap((e) => e.photos))
  const [index, setIndex] = useState(photos.findIndex((p) => p.id === initial?.id))
  const photo = photos[index]
  const touch = useRef(0)
  const move = useCallback(
    (step: number) => setIndex((i) => (i + step + photos.length) % photos.length),
    [photos.length],
  )
  useEffect(() => {
    if (index < 0) return
    for (const step of [-1, 1])
      void decodePhoto(photos[(index + step + photos.length) % photos.length])
    function key(event: KeyboardEvent) {
      if (event.key === 'ArrowRight') move(1)
      if (event.key === 'ArrowLeft') move(-1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [index, move])
  if (photo)
    return (
      <Dialog
        key="slide"
        title={tr('common.photoViewer')}
        className="viewer"
        close={() => (initial ? close() : setIndex(-1))}
      >
        <div
          className="slide"
          onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            const dx = e.changedTouches[0].clientX - touch.current
            if (Math.abs(dx) > 50) move(dx > 0 ? -1 : 1)
          }}
        >
          <button
            className="round"
            onClick={() => move(-1)}
            aria-label={tr('common.previousPhoto')}
          >
            <ChevronLeft />
          </button>
          <Picture key={photo.id} photo={photo} large sizes="100vw" />
          <button className="round" onClick={() => move(1)} aria-label={tr('common.nextPhoto')}>
            <ChevronRight />
          </button>
        </div>
        <footer>
          <span className="mono">
            {index + 1} / {photos.length} · {formatDate(photo.date)}
          </span>
          <h3>{trips.find((t) => t.id === photo.tripId)?.title}</h3>
          <p>{photo.caption}</p>
          <button className="location" onClick={() => locate(photo)}>
            <MapPin size={16} />
            {tr('auth.show')} {photo.place.name} {tr('common.onMap')}
          </button>
          <a href={photo.source} target="_blank" rel="noreferrer">
            {photo.credit}
          </a>
        </footer>
      </Dialog>
    )
  return (
    <Dialog key="album" title={tr('common.photoAlbum')} className="album" close={close}>
      <h2>{tr('common.photoAlbum')}</h2>
      <p>
        {photos.length
          ? quantity('photographs', photos.length)
          : tr('common.noPhotosMatchTheseFilters')}
      </p>
      <div className="photo-grid">
        {photos.map((p, i) => (
          <button key={p.id} onClick={() => setIndex(i)}>
            <Picture photo={p} />
            <span>{p.place.name}</span>
          </button>
        ))}
      </div>
    </Dialog>
  )
}
