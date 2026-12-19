import { tr, countryName, numberText } from '../../i18n'
import { useLayoutEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowDown, ArrowLeft, MapPin, Ship, TrainFront } from 'lucide-react'
import type { Photo, Trip } from '../../domain/model'
import { formatDate } from '../../domain/history'
import { coordinates, decodePhoto, heroSizes } from '../../domain/atlas'
import { RoutePrint } from './RoutePrint'
import { Picture } from '../../components/Memory'

interface Props {
  trip: Trip
  photo: Photo
  tilt?: number
  origin: DOMRect
  close: () => void
  locate: (p: Photo) => void
  open: (p: Photo) => void
}
function Keepsake({ trip }: { trip: Trip }) {
  const { type, caption } = trip.artifact
  const start = trip.entries[0].place,
    end = trip.entries.at(-1)!.place
  if (type === 'postmark')
    return (
      <div className="postal mono">
        {countryName(start.country)}
        <strong>{formatDate(trip.startDate)}</strong>
        {start.name}
      </div>
    )
  return (
    <aside className="pass">
      {type === 'rail' ? <TrainFront /> : <Ship />}
      <div>
        <small className="mono">
          {caption} · {formatDate(trip.startDate)}
        </small>
        <h3>
          {start.name} — {end.name}
        </h3>
      </div>
      <i className="mono">{numberText(trip.route.distance)} km</i>
    </aside>
  )
}
function StoryPhoto({ photo, open }: { photo: Photo; open: () => void }) {
  const ratio = photo.width / photo.height
  return (
    <button
      className={'story-photo ' + (ratio > 2.2 ? 'panorama' : ratio < 1 ? 'portrait' : '')}
      onClick={open}
    >
      <Picture photo={photo} large sizes="(max-width:760px) 100vw, 64vw" />
    </button>
  )
}
export function PhotoStory({ trip, photo, origin, tilt, close, locate, open }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const reduced = useReducedMotion()
  const [leaving, setLeaving] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [ready, setReady] = useState(false)
  const duration = reduced ? 0 : 0.82
  const ratio = photo.width / photo.height
  const paper = {
    x: origin.left,
    y: origin.top,
    width: origin.width,
    height: origin.height,
    rotate: tilt ?? (innerWidth < 680 ? -2 : 3),
    borderWidth: 10,
  }
  const [viewport, setViewport] = useState(() => ({ width: innerWidth, height: innerHeight }))
  const flat = { x: 0, y: 0, ...viewport, rotate: 0, borderWidth: 0 }
  useLayoutEffect(() => {
    const node = dialog.current!
    node.showModal()
    const resize = () => setViewport({ width: innerWidth, height: innerHeight })
    window.addEventListener('resize', resize)
    void decodePhoto(photo, heroSizes(photo)).then(() => setReady(true))
    return () => {
      window.removeEventListener('resize', resize)
      node.close()
    }
  }, [photo])
  function exit() {
    if (reduced || !ready) {
      close()
      return
    }
    dialog.current?.scrollTo(0, 0)
    setLeaving(true)
  }
  return (
    <dialog
      className="photo-story"
      ref={dialog}
      aria-label={trip.title}
      onCancel={(e) => {
        e.preventDefault()
        exit()
      }}
    >
      <motion.div
        className="story-paper"
        initial={reduced ? flat : paper}
        animate={leaving || (!ready && !reduced) ? paper : flat}
        transition={{ duration: expanded && !leaving ? 0 : duration, ease: [0.22, 0.7, 0.18, 1] }}
        onAnimationComplete={() => {
          if (leaving) close()
          else if (ready) setExpanded(true)
        }}
      >
        <div
          className={'story-hero ' + (ratio > 2.2 ? 'wide' : ratio < 1 ? 'tall' : '')}
          style={{ backgroundColor: photo.tone }}
        >
          <Picture photo={photo} large sizes={heroSizes(photo)} />
        </div>
        {ready && !leaving && (
          <motion.div
            className="story-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: duration * 0.65 }}
          >
            <span className="mono">
              {photo.place.name} · {formatDate(photo.date)}
            </span>
            <h1>{trip.title}</h1>
            <p>{photo.caption}</p>
            <button
              disabled={!expanded && !reduced}
              onClick={() =>
                dialog.current?.scrollTo({
                  top: innerHeight,
                  behavior: reduced ? 'instant' : 'smooth',
                })
              }
            >
              {tr('atlas.readTheStory')} <ArrowDown size={17} />
            </button>
          </motion.div>
        )}
      </motion.div>
      <button className="story-exit" onClick={exit}>
        <ArrowLeft size={17} />
        {tilt === undefined ? tr('photo.backToWorld') : tr('atlas.backToAtlas')}
      </button>
      {ready && (reduced || expanded) && !leaving && (
        <article className="story-pages">
          <header>
            <span className="mono">
              {formatDate(trip.startDate)} — {formatDate(trip.endDate)}
            </span>
            <h2>{trip.description}</h2>
          </header>
          {trip.entries.map(({ place, date, photos, note }, index) => (
            <section
              key={place.id}
              className={'spread ' + (photos[0].width / photos[0].height > 2.2 ? 'broad' : '')}
            >
              <div>
                {photos.map((p) => (
                  <StoryPhoto key={p.id} photo={p} open={() => open(p)} />
                ))}
              </div>
              <div>
                <small className="mono">
                  {formatDate(date)} · {coordinates(place.position)}
                </small>
                <h2>{place.name}</h2>
                <p>{note}</p>
                {index === 1 && <blockquote>{trip.reflection}</blockquote>}
                <button className="location" onClick={() => locate(photos[0])}>
                  <MapPin size={16} />
                  {tr('atlas.showOnMap')}
                </button>
              </div>
            </section>
          ))}
          <RoutePrint trip={trip} locate={locate} />
          <Keepsake trip={trip} />
          <footer>
            <button className="primary" onClick={exit}>
              {tr('atlas.backToMyAtlas')}
            </button>
          </footer>
        </article>
      )}
    </dialog>
  )
}
