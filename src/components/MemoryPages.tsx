import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { tr, countryName } from '../i18n'
import { journeyName, journeyDate } from '../domain/journeys'
import { formatDate } from '../domain/history'
import type { UserTrip } from '../domain/journal'
import type { Country } from '../domain/model'
import { album } from '../domain/memories'
import { Dialog } from './Dialog'
import { PrivateViewer, type ViewerActions } from './JourneyPhotos'

export function Album({
  trips,
  countries,
  code,
  filter,
  open,
  photo,
}: {
  trips: UserTrip[]
  countries: Country[]
  code?: string
  filter: (code: string) => void
  open: (id: string) => void
  photo: (t: UserTrip, id: string) => void
}) {
  const groups = album(trips, code)
  return (
    <>
      <select
        aria-label={tr('countries.countries')}
        value={code ?? ''}
        onChange={(e) => filter(e.target.value)}
      >
        <option value="">{tr('plans.allCountries')}</option>
        {countries.map((c) => (
          <option key={c.code} value={c.code}>
            {countryName(c)}
          </option>
        ))}
      </select>
      {!groups.length && <p role="status">{tr('common.noPhotosMatchTheseFilters')}</p>}
      {groups.map(({ trip, photos }, i) => {
        const date = journeyDate(trip)
        return (
          <section key={trip.id}>
            {!date && (!i || journeyDate(groups[i - 1].trip)) && <h3>{tr('memories.undated')}</h3>}
            <button className="memory-link" onClick={() => open(trip.id)}>
              {journeyName(trip)} <small>{date && formatDate(date)}</small>
              <ChevronRight size={16} />
            </button>
            <div className="photo-grid">
              {photos.map(({ stop, id }, index) => (
                <button
                  key={id}
                  onClick={() => photo(trip, id)}
                  aria-label={tr('photo.openAt', { name: stop.place.name, index: index + 1 })}
                >
                  <img alt="" loading="lazy" src={'/api/v1/photos/' + id + '/thumbnail'} />
                </button>
              ))}
            </div>
          </section>
        )
      })}
    </>
  )
}

export function Story({
  trip,
  close,
  open,
  ...viewer
}: ViewerActions & { trip: UserTrip; close: () => void; open?: () => void }) {
  const [selected, select] = useState<string>()
  const date = journeyDate(trip)
  const single =
    trip.stops.length === 1 && trip.stops[0].photoIds.length === 1 ? trip.stops[0] : undefined
  const cover = single?.photoIds[0] ?? trip.coverPhotoId
  const title = journeyName(trip)
  return (
    <Dialog
      title={tr('atlas.openStory')}
      className={single ? 'memory-story single-memory' : 'memory-story'}
      close={close}
    >
      <article>
        <header>
          {cover && (
            <button onClick={() => select(cover)}>
              <img alt={title} src={'/api/v1/photos/' + cover + '/display'} />
            </button>
          )}
          <div>
            <small>{date ? formatDate(date) : tr('memories.undated')}</small>
            <h1>{title}</h1>
            {single && (
              <>
                <div className="memory-place">
                  {title.trim() !== single.place.name.trim() && single.place.name + ' · '}
                  {countryName(single.place.country)}
                </div>
                {single.note && <p>{single.note}</p>}
              </>
            )}
            {open && (
              <button className="text-action" onClick={open}>
                {tr('atlas.viewJourney')} <ChevronRight size={17} />
              </button>
            )}
          </div>
        </header>
        {!single &&
          trip.stops.map((stop, i) => (
            <section key={stop.id}>
              <small>
                {String(i + 1).padStart(2, '0')} / {countryName(stop.place.country)}
              </small>
              <h2>{stop.place.name}</h2>
              {stop.note && <p>{stop.note}</p>}
              <div>
                {stop.photoIds.map((id, j) => (
                  <button
                    key={id}
                    onClick={() => select(id)}
                    aria-label={tr('photo.openAt', { name: stop.place.name, index: j + 1 })}
                  >
                    <img
                      loading="lazy"
                      alt={stop.place.name}
                      src={'/api/v1/photos/' + id + '/thumbnail'}
                    />
                  </button>
                ))}
              </div>
            </section>
          ))}
      </article>
      {selected && (
        <PrivateViewer
          {...viewer}
          trip={trip}
          initialPhoto={selected}
          close={() => select(undefined)}
        />
      )}
    </Dialog>
  )
}
