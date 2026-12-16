import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  MoveRight,
} from 'lucide-react'
import { motion } from 'motion/react'
import type { Trip, Photo } from '../../domain/model'
import { days, formatDate, yearOf } from '../../domain/history'
import { coordinates } from '../../domain/atlas'
import type { useAtlasNavigation } from '../../hooks/useAtlasNavigation'
import { Picture } from '../../components/Memory'
type Nav = ReturnType<typeof useAtlasNavigation>

export function CountryChapter({ nav, replay }: { nav: Nav; replay?: () => void }) {
  const history = nav.country!
  const { visits, country, photos } = history
  const last = photos.at(-1)!
  function localCover(trip: Trip) {
    if (trip.cover.place.country.code === country.code) return trip.cover
    return photos.find((photo) => photo.tripId === trip.id) ?? trip.cover
  }
  return (
    <div className="country-page">
      <div className="folio">
        <button onClick={nav.back}>
          <ArrowLeft />
          Back to {!replay && nav.previous === 'journey' ? 'trip' : nav.previous}
        </button>
        <span>{country.continent}</span>
      </div>
      <h1>{country.name}</h1>
      <i>
        First visited {formatDate(history.firstDate)}
        {replay && ' · Last visited ' + formatDate(last.date)}
      </i>
      <div className="country-strip">
        {visits.slice(-3).map((t) => (
          <button
            key={t.id}
            onClick={() => nav.openTrip(t, localCover(t))}
            aria-label={'Explore ' + t.title}
          >
            <Picture photo={localCover(t)} />
          </button>
        ))}
      </div>
      <div className="date">
        {visits.length} {visits.length === 1 ? 'journey' : 'journeys'} · {history.days} travel days
        · {photos.length} photos
      </div>
      {replay && (
        <button className="country-replay" onClick={replay}>
          Replay this country <MoveRight size={17} />
        </button>
      )}
      <div className="folio">Visits through {yearOf(last.date)}</div>
      {visits.map((t) => (
        <button key={t.id} className="visit" onClick={() => nav.openTrip(t, localCover(t))}>
          <small>{yearOf(t.startDate)}</small>
          {t.title}
          <ArrowRight />
        </button>
      ))}
    </div>
  )
}
interface Props {
  trip: Trip
  pin: Photo
  nav: Nav
  index: number
  count: number
  replay: boolean
  read: () => void
  open: (photo: Photo) => void
  step: (delta: number) => void
  favorite: () => void
}
export function ModernAtlas({
  trip,
  pin,
  nav,
  index,
  count,
  replay,
  read,
  open,
  step,
  favorite,
}: Props) {
  if (nav.country && !replay) return <CountryChapter nav={nav} />
  const entry = trip.entries.find((e) => e.photo.id === pin.id)
  return (
    <motion.div
      key={trip.id}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="editorial"
    >
      <div className="folio">
        {nav.previous && !replay ? (
          <button onClick={nav.back}>
            <ArrowLeft />
            Back to {!replay && nav.previous === 'journey' ? 'trip' : nav.previous}
          </button>
        ) : (
          <span>
            Plate {String(index + 1).padStart(2, '0')} &nbsp; / &nbsp; {trip.type}
          </span>
        )}
        {count > 1 && (
          <div>
            <button aria-label="Previous trip" onClick={() => step(-1)}>
              <ChevronLeft />
            </button>
            <button aria-label="Next trip" onClick={() => step(1)}>
              <ChevronRight />
            </button>
          </div>
        )}
      </div>
      <button
        className="atlas-image"
        onClick={() => open(pin)}
        aria-label={'View photo of ' + pin.place.name}
      >
        <Picture photo={pin} large />
      </button>
      <div className="plate-meta">
        <button onClick={() => nav.openCountry(pin.place.country.code)}>
          <MapPin size={14} />
          {pin.place.name}, {pin.place.country.name}
        </button>
        <span>{coordinates(pin.place.position)}</span>
      </div>
      <h1>{trip.title}</h1>
      <div className="date">
        {formatDate(trip.startDate)} &nbsp;·&nbsp; {days(trip)} days &nbsp;·&nbsp;{' '}
        {trip.route.distance} km
      </div>
      <p>{nav.level === 'place' ? entry?.note : trip.description}</p>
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
      <div className="journal-links">
        <button onClick={read}>
          {replay ? 'Explore memory' : 'Open journal'}
          <MoveRight />
        </button>
        <button aria-label="Favorite trip" aria-pressed={trip.favorite} onClick={favorite}>
          <Heart fill={trip.favorite ? 'currentColor' : 'none'} />
        </button>
      </div>
    </motion.div>
  )
}
