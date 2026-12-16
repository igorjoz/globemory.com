import { ArrowRight, ChevronLeft, ChevronRight, Heart, History } from 'lucide-react'
import { motion } from 'motion/react'
import type { Trip, Photo } from '../../domain/model'
import { days, formatDate } from '../../domain/history'
import { anniversary, decodePhoto, heroSizes } from '../../domain/atlas'
import { Picture } from '../../components/Memory'

interface Props {
  trip: Trip
  pin: Photo
  trips: Trip[]
  replay: boolean
  read: () => void
  step: (delta: number) => void
  favorite: () => void
  select: (p: Photo) => void
}
export function LivingAtlas({ trip, pin, trips, replay, read, step, favorite, select }: Props) {
  const memory = anniversary(trips)
  return (
    <motion.div
      key={pin.id}
      className="keepsake"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38 }}
    >
      <div className="folio">
        <span>The world through my eyes</span>
        {trips.length > 1 && (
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
        className="print-cover"
        onPointerEnter={() => void decodePhoto(pin, heroSizes(pin))}
        onFocus={() => void decodePhoto(pin, heroSizes(pin))}
        onClick={read}
        aria-label={'Open story of ' + pin.place.name}
      >
        <Picture photo={pin} large sizes="(max-width:680px) 36vw, 42vw" />
        <span>
          {pin.place.name}, {pin.place.country.name}
          <small>{formatDate(pin.date)}</small>
        </span>
      </button>
      <div className="script-copy">
        <h1>{trip.title}</h1>
        <div className="date">
          {formatDate(trip.startDate)} &nbsp; · &nbsp; {days(trip)} days &nbsp; · &nbsp;{' '}
          {trip.entries.flatMap((e) => e.photos).length} photos
        </div>
        <p>{trip.description}</p>
        <div className="journal-links">
          <button onClick={read}>
            {replay ? 'Explore memory' : 'Open journal'} <ArrowRight />
          </button>
          <button onClick={favorite} aria-label="Favorite trip" aria-pressed={trip.favorite}>
            <Heart fill={trip.favorite ? 'currentColor' : 'none'} />
          </button>
        </div>
        {memory && !replay && (
          <button className="anniversary" onClick={() => select(memory.entry.photo)}>
            <History size={15} />
            {memory.delta === 0 ? 'On this day' : 'Around this day'}, {memory.years}{' '}
            {memory.years === 1 ? 'year' : 'years'} ago · {memory.entry.place.name}
          </button>
        )}
      </div>
    </motion.div>
  )
}
