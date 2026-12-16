import { PhotoPrint } from '../../components/PhotoPrint'
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  Play,
  Shuffle,
  Images,
  Route,
} from 'lucide-react'
import { motion } from 'motion/react'
import type { Trip, Photo, ReplayScope } from '../../domain/model'
import { days, formatDate } from '../../domain/history'
import { Profile } from '../../components/Memory'
import type { useAtlasNavigation } from '../../hooks/useAtlasNavigation'
import { CountryChapter } from '../modern-atlas/ModernAtlas'

interface Props {
  trip: Trip
  pin: Photo
  nav: ReturnType<typeof useAtlasNavigation>
  dailyLabel?: string
  count: number
  replay: boolean
  start: (scope: ReplayScope) => void
  read: () => void
  album: () => void
  step: (delta: number) => void
  favorite: () => void
  surprise: () => void
}

export function SignatureAtlas({
  trip,
  pin,
  nav,
  dailyLabel,
  count,
  replay,
  start,
  read,
  album,
  step,
  favorite,
  surprise,
}: Props) {
  const code = nav.country?.country.code
  if (code && !replay)
    return <CountryChapter nav={nav} replay={() => start({ kind: 'country', code })} />
  const place = nav.level === 'place' && !replay
  const journey = nav.level === 'journey' && !replay
  const entry = trip.entries.find((e) => e.photos.some((p) => p.id === pin.id))
  return (
    <motion.div
      key={pin.id + nav.level}
      className="keepsake"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.32 }}
    >
      <div className="folio">
        {nav.previous && !replay ? (
          <button onClick={nav.back}>
            <ArrowLeft /> Back to {nav.previous}
          </button>
        ) : (
          <span>{replay ? 'Now playing' : (dailyLabel ?? 'From the journal')}</span>
        )}
        {count > 1 && (
          <div>
            {!replay && !journey && !place && (
              <button onClick={surprise} aria-label="Surprise me" title="Surprise me">
                <Shuffle />
              </button>
            )}
            <button aria-label="Previous trip" onClick={() => step(-1)}>
              <ChevronLeft />
            </button>
            <button aria-label="Next trip" onClick={() => step(1)}>
              <ChevronRight />
            </button>
          </div>
        )}
      </div>
      <PhotoPrint pin={pin} read={read} />
      <div className="script-copy">
        <h1>{place ? pin.place.name : trip.title}</h1>
        <div className="date">
          {place ? trip.title : formatDate(trip.startDate)} ·{' '}
          {place ? formatDate(pin.date) : days(trip) + ' days'} · {trip.type}
        </div>
        <p>{place || replay ? entry?.note : trip.description}</p>
        <div className="journal-links">
          <button onClick={read}>
            {replay ? 'Explore memory' : 'Open story'}
            <ArrowRight />
          </button>
          {!replay && (
            <button aria-label="Favorite trip" aria-pressed={trip.favorite} onClick={favorite}>
              <Heart fill={trip.favorite ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>
      </div>
      {!replay && (
        <div className="explore-links">
          <button onClick={() => nav.openCountry(pin.place.country.code)}>
            <MapPin />
            {pin.place.country.name}
          </button>
          {journey ? (
            <button onClick={() => start({ kind: 'journey', tripId: trip.id })}>
              <Play />
              Replay this journey
            </button>
          ) : (
            <button
              onClick={() =>
                place && nav.previous === 'journey' ? nav.back() : nav.openTrip(trip, pin)
              }
            >
              <Route />
              View journey
            </button>
          )}
          {place && (
            <button onClick={album}>
              <Images />
              Place photos
            </button>
          )}
        </div>
      )}
      {journey && (
        <div className="itinerary">
          <div className="stop-legend" aria-label="Itinerary">
            {trip.entries.map(({ place, photo }, i) => (
              <button
                key={photo.id}
                aria-pressed={photo.id === pin.id}
                onClick={() => nav.openPlace(photo)}
              >
                <b>{i + 1}</b>
                {place.name}
              </button>
            ))}
          </div>
          <details>
            <summary>Route details · {trip.route.distance} km</summary>
            <Profile trip={trip} />
          </details>
        </div>
      )}
    </motion.div>
  )
}
