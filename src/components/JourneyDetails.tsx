import { JourneyPhotos } from './JourneyPhotos'
import type { Upload } from './PhotoUploads'
import { useState } from 'react'
import { ChevronLeft, Trash2 } from 'lucide-react'
import type { UserTrip } from '../domain/journal'
import { ApiError, userJournal } from '../data/userJournal'
import { formatDate } from '../domain/history'
import { Dialog } from './Dialog'

export function JourneyDetails({
  trip,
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
  trip: UserTrip
  back: () => void
  edit: () => void
  remove: () => void
  reload: () => Promise<void>
}) {
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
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
        setError('This journey changed on another device. Reload before deleting.')
      } else setError('Could not delete the journey. Try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="journey-detail">
      <button className="country-back" onClick={back}>
        <ChevronLeft size={17} /> Your travels
      </button>
      <div className="country-title">
        <h1>{trip.title}</h1>
      </div>
      <p>
        {formatDate(trip.startDate)}
        {trip.endDate && ' – ' + formatDate(trip.endDate)}
        {trip.type && ' · ' + trip.type}
      </p>
      <ol className="journey-stops">
        {trip.stops.map(({ id, place, note }, i) => (
          <li className="journey-row" key={id}>
            <span className="stop-index">{i + 1}</span>
            <div className="stop-content">
              <strong>{place.name}</strong>
              <small>{place.country.name}</small>
              {note && <p>{note}</p>}
              <JourneyPhotos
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
      <div className="journey-actions">
        <button className="start-primary" disabled={uploading} onClick={edit}>
          Edit journey
        </button>
        <button className="country-remove" disabled={uploading} onClick={() => setConfirm(true)}>
          <Trash2 size={16} /> Delete journey
        </button>
      </div>
      {confirm && (
        <Dialog
          title="Delete journey"
          close={() => {
            if (!busy) setConfirm(false)
          }}
          className="journey-dialog"
        >
          <h2>Delete {trip.title}?</h2>
          <p>
            {trip.stops.some((s) => s.photos?.length) && (
              <>
                This will delete {trip.stops.reduce((n, s) => n + (s.photos?.length ?? 0), 0)}{' '}
                photo(s) and their originals.{' '}
              </>
            )}
            All stops and notes will be deleted. Countries you marked yourself will stay in your
            atlas.
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="journey-actions">
            {conflict ? (
              <button
                className="start-primary"
                onClick={() => void reload().catch(() => setError('Could not reload. Try again.'))}
              >
                Reload journeys
              </button>
            ) : (
              <button className="start-primary" disabled={busy} onClick={() => void destroy()}>
                Delete journey
              </button>
            )}
            <button disabled={busy} onClick={() => setConfirm(false)}>
              Cancel
            </button>
          </div>
        </Dialog>
      )}
    </section>
  )
}
