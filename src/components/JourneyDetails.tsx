import { tr, label, countryName, type Message } from '../i18n'
import { JourneyPhotos } from './JourneyPhotos'
import type { Upload } from './PhotoUploads'
import { useEffect, useRef, useState } from 'react'
import { MapPin, ChevronLeft, Trash2 } from 'lucide-react'
import type { UserTrip } from '../domain/journal'
import { ApiError, userJournal } from '../data/userJournal'
import { journeyName } from '../domain/journeys'
import { formatDate } from '../domain/history'
import { Dialog } from './Dialog'

export function JourneyDetails({
  initialPhoto,
  initialStop,
  fromStats,
  tools,
  trip,
  compact,
  expand,
  locate,
  enqueue,
  refresh,
  uploading,
  back,
  edit,
  remove,
  reload,
}: {
  enqueue: (items: Upload[]) => void
  refresh: (id: string) => Promise<void>
  uploading: boolean
  initialPhoto?: string
  initialStop?: string
  tools: React.ReactNode
  fromStats?: boolean
  trip: UserTrip
  compact: boolean
  expand: () => void
  locate?: (s: UserTrip['stops'][number]) => void
  back: () => void
  edit: () => void
  remove: () => void
  reload: () => Promise<void>
}) {
  const target = useRef<HTMLLIElement>(null)
  useEffect(() => {
    target.current?.scrollIntoView({ block: 'nearest' })
  }, [initialStop])
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Message | ''>('')
  const [conflict, setConflict] = useState(false)
  async function destroy() {
    setBusy(true)
    try {
      await userJournal.removeTrip(trip)
      remove()
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return remove()
      if (err instanceof ApiError && err.status === 412) {
        setConflict(true)
        setError('journey.deleteConflict')
      } else setError('journey.couldNotDeleteTheJourneyTry')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="journey-detail">
      <button className="country-back" onClick={back}>
        <ChevronLeft size={17} /> {tr(fromStats ? 'stats.tab' : 'journey.yourTravels')}
      </button>
      <div className="country-title">
        <h1>{journeyName(trip)}</h1>
      </div>
      {(trip.startDate || trip.endDate || trip.type) && (
        <p>
          {trip.startDate && formatDate(trip.startDate)}
          {trip.endDate &&
            trip.endDate !== trip.startDate &&
            (trip.startDate ? ' – ' : tr('journey.ended') + ' ') + formatDate(trip.endDate)}
          {trip.type && (trip.startDate || trip.endDate ? ' · ' : '') + label(trip.type)}
        </p>
      )}
      {tools}
      <ol className="journey-stops">
        {trip.stops.map(({ id, place, note }, i) => (
          <li className="journey-row" key={id} ref={id === initialStop ? target : undefined}>
            <span className="stop-index">{i + 1}</span>
            <div className="stop-content">
              {locate ? (
                <button className="stop-location" onClick={() => locate(trip.stops[i])}>
                  <MapPin size={15} />
                  {trip.stops.length === 1 && journeyName(trip) === place.name ? (
                    countryName(place.country)
                  ) : (
                    <>
                      <strong>{place.name}</strong> · {countryName(place.country)}
                    </>
                  )}
                </button>
              ) : (
                <>
                  <strong>{place.name}</strong>
                  <small>{countryName(place.country)}</small>
                </>
              )}
              {note && <p>{note}</p>}
              <JourneyPhotos
                initialPhoto={
                  trip.stops[i].photoIds.includes(initialPhoto ?? '') ? initialPhoto : undefined
                }
                trip={trip}
                stop={trip.stops[i]}
                busy={uploading}
                refresh={refresh}
                enqueue={enqueue}
              />
            </div>
          </li>
        ))}
      </ol>
      {compact ? (
        <button className="text-action" onClick={expand}>
          {tr('mobile.details')}
        </button>
      ) : (
        <div className="journey-actions">
          <button className="start-primary" disabled={uploading} onClick={edit}>
            {tr('journey.editJourney')}
          </button>
          <button className="country-remove" disabled={uploading} onClick={() => setConfirm(true)}>
            <Trash2 size={16} /> {tr('journey.deleteJourney')}
          </button>
        </div>
      )}
      {confirm && (
        <Dialog
          title={tr('journey.deleteJourney')}
          close={() => {
            if (!busy) setConfirm(false)
          }}
          className="journey-dialog"
        >
          <h2>{tr('common.confirmTrip', { name: journeyName(trip) })}</h2>
          <p>
            {trip.stops.some((s) => s.photos?.length) && (
              <>
                {tr('common.deletePhotos', {
                  count: trip.stops.reduce((n, s) => n + (s.photos?.length ?? 0), 0),
                })}{' '}
              </>
            )}
            {tr('journey.deleteWarning')}
          </p>
          {error && <p role="alert">{tr(error)}</p>}
          <div className="journey-actions">
            {conflict ? (
              <button
                className="start-primary"
                onClick={() => void reload().catch(() => setError('plans.couldNotReloadTryAgain'))}
              >
                {tr('journey.reloadJourneys')}
              </button>
            ) : (
              <button className="start-primary" disabled={busy} onClick={() => void destroy()}>
                {tr('journey.deleteJourney')}
              </button>
            )}
            <button disabled={busy} onClick={() => setConfirm(false)}>
              {tr('plans.cancel')}
            </button>
          </div>
        </Dialog>
      )}
    </section>
  )
}
