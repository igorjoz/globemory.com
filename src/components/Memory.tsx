import { tr, label, countryName, quantity, locale, numberText } from '../i18n'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Mountain,
  RouteIcon,
  ArrowUpRight,
  Heart,
  BookOpen,
} from 'lucide-react'
import { sources } from '../domain/atlas'
import { motion } from 'motion/react'
import { days, formatDate, photoUrl, unique } from '../domain/history'
import type { Trip, Photo, PrototypeTheme } from '../domain/model'

export function Picture({
  photo,
  large = false,
  sizes = '(max-width: 700px) 90vw, 38vw',
}: {
  photo: Photo
  large?: boolean
  sizes?: string
}) {
  return (
    <img
      src={photoUrl(photo, !large)}
      srcSet={large ? sources(photo) : undefined}
      sizes={large ? sizes : undefined}
      style={{ objectPosition: photo.focus }}
      alt={photo.place.name}
      loading={large ? 'eager' : 'lazy'}
      onError={(e) => {
        const el = e.currentTarget
        el.removeAttribute('srcset')
        if (el.src.endsWith('-sm.webp'))
          el.alt = tr('photo.photoUnavailableDot') + ' ' + photo.place.name
        else el.src = photoUrl(photo)
      }}
    />
  )
}
export function Profile({ trip }: { trip: Trip }) {
  const { distance, ascent, elevations } = trip.route
  return (
    <section className="profile">
      <div className="flex items-center justify-between">
        <span>
          <RouteIcon />
          {numberText(distance)} km
        </span>
        {ascent && (
          <span>
            <ArrowUpRight />+{ascent.toLocaleString(locale())} m
          </span>
        )}
        {elevations && (
          <span>
            <Mountain />
            {Math.max(...elevations).toLocaleString(locale())} m
          </span>
        )}
      </div>
      {elevations && (
        <svg
          viewBox="0 0 300 60"
          preserveAspectRatio="none"
          role="img"
          aria-label={tr('photo.illustrativeElevationProfile')}
        >
          <path
            fill="currentColor"
            fillOpacity=".15"
            stroke="currentColor"
            d={
              'M0,60 ' +
              elevations
                .map(
                  (y, i) =>
                    'L' +
                    (i * 300) / (elevations.length - 1) +
                    ',' +
                    (58 - (y * 54) / Math.max(...elevations)),
                )
                .join(' ') +
              ' L300,60'
            }
          />
        </svg>
      )}
    </section>
  )
}
interface Props {
  trip: Trip
  pin: Photo
  theme: PrototypeTheme
  index: number
  count: number
  replay: boolean
  read: () => void
  open: (photo: Photo) => void
  step: (delta: number) => void
  locate: (photo: Photo) => void
  favorite: () => void
}
export function Memory({
  trip,
  pin,
  theme,
  index,
  count,
  replay,
  read,
  open,
  step,
  locate,
  favorite,
}: Props) {
  const field = theme === 'expedition-journal',
    cinema = theme === 'cinematic-earth'
  const [lng, lat] = pin.place.position
  const caption = field
    ? tr('photo.chapter') + ' ' + String(index + 1).padStart(2, '0') + '  /  ' + label(trip.type)
    : cinema
      ? tr('photo.nowExploring')
      : tr('photo.travelJournal')
  const controls = (
    <div className="memory-nav flex items-center justify-between">
      <span className="mono">{caption}</span>
      <div>
        {count > 1 && (
          <>
            <button aria-label={tr('photo.previousTrip')} onClick={() => step(-1)}>
              <ChevronLeft />
            </button>
            <button aria-label={tr('photo.nextTrip')} onClick={() => step(1)}>
              <ChevronRight />
            </button>
          </>
        )}
      </div>
    </div>
  )
  const title = <h1>{trip.title}</h1>
  const image = (
    <button
      className="cover"
      onClick={() => open(pin)}
      aria-label={tr('photo.viewPhotoOf') + ' ' + pin.place.name}
    >
      <Picture photo={pin} large />
    </button>
  )
  const notes = (
    <div className="memory-text">
      <button className="location" onClick={() => locate(pin)}>
        <MapPin size={15} />
        {pin.place.name}, {countryName(pin.place.country)}
      </button>
      {!field && title}
      <div className="date">
        {formatDate(trip.startDate)} &nbsp;·&nbsp; {quantity('days', days(trip))} &nbsp;·&nbsp;{' '}
        {quantity('photos', trip.entries.length)}
      </div>
      <p>{trip.description}</p>
      {field && (
        <>
          <div className="mono">
            {Math.abs(lat).toLocaleString(locale(), {
              minimumFractionDigits: 3,
              maximumFractionDigits: 3,
            })}
            ° {lat > 0 ? 'N' : 'S'} &nbsp;{' '}
            {Math.abs(lng).toLocaleString(locale(), {
              minimumFractionDigits: 3,
              maximumFractionDigits: 3,
            })}
            ° {lng > 0 ? 'E' : 'W'}
          </div>
          <Profile trip={trip} />
        </>
      )}
      <div className="memory-actions flex items-center justify-between">
        <button className="read" onClick={read}>
          {field && <BookOpen size={16} />}
          {field
            ? tr('photo.readChapter')
            : replay
              ? tr('photo.exploreMemory')
              : tr('photo.openJournal')}{' '}
          <ArrowRight size={17} />
        </button>
        <button
          className="round"
          onClick={favorite}
          aria-label={tr('photo.favoriteTrip')}
          aria-pressed={trip.favorite}
        >
          <Heart fill={trip.favorite ? 'currentColor' : 'none'} />
        </button>
      </div>
    </div>
  )
  return (
    <motion.aside
      className="memory"
      key={pin.id}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
    >
      {controls}
      {field && title}
      {image}
      {notes}
    </motion.aside>
  )
}
export function Reader({
  trip,
  open,
  locate,
  close,
}: {
  trip: Trip
  open: (p: Photo) => void
  locate: (p: Photo) => void
  close: () => void
}) {
  return (
    <article className="reader">
      <button className="back" autoFocus onClick={close}>
        <ChevronLeft /> {tr('photo.backToWorld')}
      </button>
      <button className="cover" onClick={() => open(trip.cover)}>
        <Picture photo={trip.cover} large />
      </button>
      <div className="reader-body">
        <span className="mono">
          {label(trip.type)} ·{' '}
          {unique(trip.entries.map((e) => countryName(e.place.country))).join(' / ')}
        </span>
        <h1>{trip.title}</h1>
        <small>
          {formatDate(trip.startDate)} — {formatDate(trip.endDate)}
        </small>
        <p>{trip.description}</p>
        <Profile trip={trip} />
        <h3>{tr('photo.alongTheRoute')}</h3>
        {trip.entries.map(({ photo, note, date, place }, index) => (
          <section key={photo.id}>
            <button onClick={() => open(photo)}>
              <Picture photo={photo} />
            </button>
            <div>
              <small>
                {index + 1} · {formatDate(date)}
              </small>
              <button className="location" onClick={() => locate(photo)}>
                <MapPin size={15} />
                {place.name}
              </button>
              <p>{note}</p>
            </div>
          </section>
        ))}
      </div>
    </article>
  )
}
