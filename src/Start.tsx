import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, BookOpen, Compass, Moon, Sun } from 'lucide-react'
import { Dialog } from './components/Dialog'
import { JournalStatus } from './components/JournalStatus'
import { AccountForm, AccountMenu, SessionGate, type AccountScreen } from './Account'
import { userJournal, type Viewer } from './data/userJournal'
import { PersonalAtlas, type AtlasMap } from './components/PersonalAtlas'
import { readUserJournal } from './domain/journal'
import { useAtlasSettings } from './hooks/useAtlasSettings'
import { useJournal } from './hooks/useJournal'
import '@fontsource-variable/caveat'
import './styles/explorer.css'
import './styles/responsive.css'
import './styles/atlas.css'
import './styles/atlas-mobile.css'
import './styles/signature.css'
import './styles/start.css'
import './styles/countries.css'
import './styles/journeys.css'

const StartGlobe = lazy(() => import('./globe/StartGlobe'))
async function read() {
  const [journal, catalog] = await Promise.all([
    readUserJournal(userJournal),
    userJournal.listCountries(),
  ])
  return { journal, catalog }
}

function AuthorCredit() {
  return (
    <a
      className="author-credit"
      href="https://igorjoz.com/"
      target="_blank"
      rel="noopener noreferrer"
    >
      <span>
        Crafted by <strong>Igor Józefowicz</strong>
      </span>
      <ArrowUpRight size={14} aria-hidden="true" />
    </a>
  )
}

function Guide({ close }: { close: () => void }) {
  return (
    <Dialog title="How it works" close={close} className="start-preview">
      <span className="mono">Globemory</span>
      <h2>How it works</h2>
      <p>
        Mark countries, save journeys with stops and notes, or keep a list of places you want to
        visit.
      </p>
      <p>Explore the demo to see travel stories and replay a journey from stop to stop.</p>
      <Link to="/demo" className="start-primary">
        Explore demo <ArrowRight size={18} />
      </Link>
      <AuthorCredit />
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
          Create account <ArrowRight size={19} />
        </Link>
        <Link className="start-demo" to="/demo">
          <Compass size={20} /> Explore demo
        </Link>
      </div>
      <div className="start-sign-in">
        Already have an account? <Link to="/login">Sign in</Link>
      </div>
      <AuthorCredit />
    </>
  )
}

function MyAtlas({ viewer, onMap }: { viewer: Viewer; onMap: (map?: AtlasMap) => void }) {
  const { result, retry } = useJournal(read)
  if (!result) return <JournalStatus />
  if (result.status === 'error')
    return (
      <>
        <AccountMenu viewer={viewer} />
        <JournalStatus retry={retry} />
      </>
    )
  return <PersonalAtlas {...result.data} viewer={viewer} onMap={onMap} />
}

export default function Start({
  atlas = false,
  screen,
}: {
  atlas?: boolean
  screen?: AccountScreen
}) {
  const [map, setMap] = useState<AtlasMap>()
  const [panel, setPanel] = useState(false)
  const { dark, changeLighting } = useAtlasSettings()
  // Keep the globe mounted across home/atlas navigation, but close the previous view's dialog.
  useEffect(() => setPanel(false), [atlas, screen])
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
              onClick={() => setPanel(true)}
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
            <StartGlobe dark={dark} {...(atlas ? map : undefined)} />
          </Suspense>
        </section>
        <section className="start-copy">
          {atlas ? (
            <SessionGate atlas>
              {(viewer) => viewer && <MyAtlas key={viewer.id} viewer={viewer} onMap={setMap} />}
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
      {panel && <Guide close={() => setPanel(false)} />}
    </main>
  )
}
