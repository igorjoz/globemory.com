import { tr, label, countryName, quantity, numberText } from '../../i18n'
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
            <ArrowLeft /> {tr('atlas.backTo')} {label(nav.previous)}
          </button>
        ) : (
          <span>
            {replay ? tr('atlas.nowPlaying') : (dailyLabel ?? tr('atlas.fromTheJournal'))}
          </span>
        )}
        {count > 1 && (
          <div>
            {!replay && !journey && !place && (
              <button
                onClick={surprise}
                aria-label={tr('atlas.surpriseMe')}
                title={tr('atlas.surpriseMe')}
              >
                <Shuffle />
              </button>
            )}
            <button aria-label={tr('photo.previousTrip')} onClick={() => step(-1)}>
              <ChevronLeft />
            </button>
            <button aria-label={tr('photo.nextTrip')} onClick={() => step(1)}>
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
          {place ? formatDate(pin.date) : quantity('days', days(trip))} · {label(trip.type)}
        </div>
        <p>{place || replay ? entry?.note : trip.description}</p>
        <div className="journal-links">
          <button onClick={read}>
            {replay ? tr('photo.exploreMemory') : tr('atlas.openStory')}
            <ArrowRight />
          </button>
          {!replay && (
            <button
              aria-label={tr('photo.favoriteTrip')}
              aria-pressed={trip.favorite}
              onClick={favorite}
            >
              <Heart fill={trip.favorite ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>
      </div>
      {!replay && (
        <div className="explore-links">
          <button onClick={() => nav.openCountry(pin.place.country.code)}>
            <MapPin />
            {countryName(pin.place.country)}
          </button>
          {journey ? (
            <button onClick={() => start({ kind: 'journey', tripId: trip.id })}>
              <Play />
              {tr('atlas.replayThisJourney')}
            </button>
          ) : (
            <button
              onClick={() =>
                place && nav.previous === 'journey' ? nav.back() : nav.openTrip(trip, pin)
              }
            >
              <Route />
              {tr('atlas.viewJourney')}
            </button>
          )}
          {place && (
            <button onClick={album}>
              <Images />
              {tr('atlas.placePhotos')}
            </button>
          )}
        </div>
      )}
      {journey && (
        <div className="itinerary">
          <div className="stop-legend" aria-label={tr('atlas.itinerary')}>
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
            <summary>
              {tr('atlas.routeDetailsDot')} {numberText(trip.route.distance)} km
            </summary>
            <Profile trip={trip} />
          </details>
        </div>
      )}
    </motion.div>
  )
}
