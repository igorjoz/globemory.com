import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, Compass, MapPinned, Moon, Route, Sun } from 'lucide-react'
import { Dialog } from './components/Dialog'
import { JournalStatus } from './components/JournalStatus'
import { AccountForm, AccountMenu, SessionGate, type AccountScreen } from './Account'
import { userJournal, type Viewer } from './data/userJournal'
import { isEmptyJournal, readUserJournal } from './domain/journal'
import { useAtlasSettings } from './hooks/useAtlasSettings'
import { useJournal } from './hooks/useJournal'
import '@fontsource-variable/caveat'
import './styles/explorer.css'
import './styles/responsive.css'
import './styles/atlas.css'
import './styles/atlas-mobile.css'
import './styles/signature.css'
import './styles/start.css'

const StartGlobe = lazy(() => import('./globe/StartGlobe'))
const read = () => readUserJournal(userJournal)

const choices = {
  countries: {
    title: 'Mark countries',
    caption: 'Color in the places you’ve been.',
    detail:
      'Choose countries on the globe or find them in a list. Add a year if you remember it. You can fill in the details of each trip later.',
    Icon: MapPinned,
  },
  journey: {
    title: 'Add a journey',
    caption: 'Tell the story of a trip.',
    detail:
      'Start with a name, a date and a place. Add stops in the order you visited them, then bring each stop to life with photos and notes.',
    Icon: Route,
  },
}
type Panel = keyof typeof choices | 'guide'

function Preview({ panel, close }: { panel: Panel; close: () => void }) {
  const title = panel === 'guide' ? 'How it works' : choices[panel].title
  return (
    <Dialog title={title} close={close} className="start-preview">
      <span className="mono">Globemory preview</span>
      <h2>{title}</h2>
      {panel === 'guide' ? (
        <p>
          Spin the globe in the demo and select a photo to open a travel story. Choose a year to see
          where the traveler went, or replay a journey from stop to stop.
        </p>
      ) : (
        <p>{choices[panel].detail}</p>
      )}
      <p>Saving your own travels is coming soon. For now, explore the demo journal.</p>
      <Link to="/demo" className="start-primary">
        Explore demo <ArrowRight size={18} />
      </Link>
    </Dialog>
  )
}

function Welcome() {
  return (
    <>
      <svg aria-hidden="true" className="flight-path" viewBox="0 0 208 74" fill="none">
        <circle cx="6" cy="50" r="4" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M16 49C54 44 66 8 103 20C132 30 104 70 85 51C64 26 134 72 176 24"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.6"
          strokeDasharray="4 6"
        />
        <path
          d="M192 14 174 10l3-4 21 3 6-7q4-3 3 3l-5 9-2 21-4 4-2-18-10 9-1 8-3 2-2-9-9-4 3-2 8 1z"
          fill="currentColor"
        />
      </svg>
      <h1>
        Every journey
        <br />
        leaves <em>a trace.</em>
      </h1>
      <p>Turn your favorite places, photos and stories into a personal travel atlas.</p>
      <div className="start-actions">
        <Link className="start-primary" to="/register">
          Create my globe <ArrowRight size={19} />
        </Link>
        <Link className="start-demo" to="/demo">
          <Compass size={20} /> Explore demo
        </Link>
      </div>
    </>
  )
}

function MyAtlas({ viewer, open }: { viewer: Viewer; open: (panel: Panel) => void }) {
  const { result, retry } = useJournal(read)
  if (!result) return <JournalStatus />
  if (result.status === 'error')
    return (
      <>
        <AccountMenu viewer={viewer} />
        <JournalStatus retry={retry} />
      </>
    )
  const journal = result.data
  const empty = isEmptyJournal(journal)
  return (
    <>
      <div className="atlas-owner">
        <span className="mono">My atlas</span>
        <AccountMenu viewer={viewer} />
      </div>
      <h1>
        {empty ? (
          <>
            Your world
            <br />
            starts <em>here.</em>
          </>
        ) : (
          'Your travels'
        )}
      </h1>
      {empty ? (
        <p>Where have you been?</p>
      ) : (
        <ul className="personal-list">
          {journal.countries.map(({ country, year }) => (
            <li key={country.code}>
              {country.name} {year}
            </li>
          ))}
          {journal.trips.map((trip) => (
            <li key={trip.id}>
              {trip.title} · {trip.startDate}
              <small>{trip.stops.map((stop) => stop.place.name).join(' → ')}</small>
            </li>
          ))}
        </ul>
      )}
      <div className="start-choices">
        {(['countries', 'journey'] as const).map((key) => {
          const { Icon, title, caption } = choices[key]
          return (
            <button key={key} onClick={() => open(key)} aria-haspopup="dialog">
              <Icon size={25} />
              <span>
                {title}
                <small>{caption}</small>
              </span>
              <ArrowRight size={19} />
            </button>
          )
        })}
      </div>
    </>
  )
}

export default function Start({
  atlas = false,
  screen,
}: {
  atlas?: boolean
  screen?: AccountScreen
}) {
  const [panel, setPanel] = useState<Panel>()
  const { dark, changeLighting } = useAtlasSettings()
  // Keep the globe mounted across home/atlas navigation, but close the previous view's dialog.
  useEffect(() => setPanel(undefined), [atlas, screen])
  return (
    <main
      className={
        'start-page signature-atlas photo-atlas atlas-v2' +
        (screen ? ' account-page' : '') +
        (dark ? ' night' : '')
      }
    >
      {!screen && (
        <title>{atlas ? 'My atlas — Globemory' : 'Globemory — Your personal travel atlas'}</title>
      )}
      <header className="start-header">
        <Link to="/" className="start-logo" aria-label="Globemory home">
          <img width="40" height="40" src="/mark.svg" alt="" />
          Globemory
        </Link>
        {atlas || screen ? (
          <Link to="/demo">
            <Compass size={18} /> Explore demo
          </Link>
        ) : (
          <>
            <button
              className="start-guide"
              aria-label="How it works"
              onClick={() => setPanel('guide')}
              aria-haspopup="dialog"
            >
              <BookOpen size={18} /> How it works
            </button>
            <Link to="/login">Sign in</Link>
          </>
        )}
        <button
          className="start-light"
          aria-label={dark ? 'Light mode' : 'Dark mode'}
          onClick={() => changeLighting(dark ? 'Day' : 'Blue hour')}
        >
          {dark ? <Sun size={20} /> : <Moon size={20} />}
        </button>
      </header>
      <div className="start-spread">
        <section className="start-map" aria-label="World globe">
          <Suspense fallback={<div className="map-status">Drawing the world…</div>}>
            <StartGlobe dark={dark} />
          </Suspense>
        </section>
        <section className="start-copy">
          {atlas ? (
            <SessionGate atlas>
              {(viewer) => viewer && <MyAtlas key={viewer.id} viewer={viewer} open={setPanel} />}
            </SessionGate>
          ) : screen === 'login' || screen === 'register' ? (
            <SessionGate>{() => <AccountForm key={screen} screen={screen} />}</SessionGate>
          ) : screen ? (
            <AccountForm key={screen} screen={screen} />
          ) : (
            <Welcome />
          )}
        </section>
      </div>
      {panel && <Preview panel={panel} close={() => setPanel(undefined)} />}
    </main>
  )
}
