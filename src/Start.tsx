import credits from './data/credits.json'
import { LanguagePicker } from './i18n/Language'
import { tr } from './i18n'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, BookOpen, Compass, Moon, Sun } from 'lucide-react'
import { Dialog } from './components/Dialog'
import { JournalStatus } from './components/JournalStatus'
import { DiscoveryStamp, Uncharted } from './components/Uncharted'
import { AccountForm, AccountMenu, SessionGate, type AccountScreen } from './Account'
import { userJournal, type Viewer } from './data/userJournal'
import type { AtlasMap } from './components/PersonalAtlas'
import { readUserJournal } from './domain/journal'
import { useAtlasSettings } from './hooks/useAtlasSettings'
import { useJournal } from './hooks/useJournal'
import '@fontsource-variable/caveat'
import './styles/explorer.css'
import './styles/responsive.css'
import './styles/atlas.css'
import './styles/atlas-mobile.css'
import './styles/mobile-journal.css'
import './styles/signature.css'
import './styles/start.css'
import './styles/countries.css'
import './styles/journeys.css'
import './styles/refinement.css'

const PersonalAtlas = lazy(() =>
  import('./components/PersonalAtlas').then((m) => ({ default: m.PersonalAtlas })),
)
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
        {tr('home.craftedBy')} <strong>Igor Józefowicz</strong>
      </span>
      <ArrowUpRight size={14} aria-hidden="true" />
    </a>
  )
}

function Guide({ close }: { close: () => void }) {
  return (
    <Dialog title={tr('home.howItWorks')} close={close} className="start-preview">
      <span className="mono">Globemory</span>
      <h2>{tr('home.howItWorks')}</h2>
      <p>{tr('home.guide')}</p>
      <p>{tr('home.demoGuide')}</p>
      <Link to="/demo" className="start-primary">
        {tr('home.exploreDemo')} <ArrowRight size={18} />
      </Link>
      <details className="sample-credits">
        <summary>{tr('home.photoCredits')}</summary>
        {[16, 19, 38].map((id) => (
          <a key={id} href={credits[id].source} target="_blank" rel="noreferrer">
            {credits[id].credit}
          </a>
        ))}
      </details>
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
        {tr('home.everyJourney')} <br />
        {tr('home.leaves')} <em>{tr('home.aTrace')}</em>
      </h1>
      <p>{tr('home.introduction')}</p>
      <div className="start-actions">
        <Link className="start-primary" to="/register">
          {tr('home.createAccount')} <ArrowRight size={19} />
        </Link>
        <Link className="start-demo" to="/demo">
          <Compass size={20} /> {tr('home.exploreDemo')}
        </Link>
      </div>
      <div className="start-sign-in">
        {tr('home.alreadyHaveAnAccount')} <Link to="/login">{tr('home.signIn')}</Link>
      </div>
      <AuthorCredit />
      <nav className="legal-links" aria-label={tr('legal.links')}>
        <Link className="privacy-link" to="/privacy">
          {tr('privacy.title')}
        </Link>
        <Link className="privacy-link" to="/terms">
          {tr('terms.title')}
        </Link>
      </nav>
    </>
  )
}

function MyAtlas({ viewer, onMap }: { viewer: Viewer; onMap: (map?: AtlasMap) => void }) {
  const { result, retry } = useJournal(read)
  if (!result) return <JournalStatus panel />
  if (result.status === 'error')
    return (
      <>
        <AccountMenu viewer={viewer} />
        <JournalStatus retry={retry} />
      </>
    )
  return (
    <Suspense fallback={<JournalStatus panel />}>
      <PersonalAtlas {...result.data} viewer={viewer} onMap={onMap} />
    </Suspense>
  )
}

export default function Start({
  landing = 'a',
  demoPhase,
  atlas = false,
  lost = false,
  screen,
}: {
  landing?: 'a' | 'b' | 'c'
  demoPhase?: number
  atlas?: boolean
  lost?: boolean
  screen?: AccountScreen
}) {
  const [map, setMap] = useState<AtlasMap>()
  const [panel, setPanel] = useState(false)
  const [visits, setVisits] = useState(0)
  const discover = () => setVisits((count) => count + 1)
  const { dark, changeLighting } = useAtlasSettings()
  // Keep the globe mounted across home/atlas navigation, but close the previous view's dialog.
  useEffect(() => {
    setPanel(false)
    setVisits(0)
  }, [atlas, screen, lost])
  return (
    <main
      data-layout={atlas ? 'c' : undefined}
      className={
        'start-page signature-atlas photo-atlas atlas-v2' +
        (atlas ? ' journal-layout' : '') +
        (screen ? ' account-page' : '') +
        (lost ? ' lost' : '') +
        (atlas && map?.mobile ? ' mobile-journal' : '') +
        (map?.pinRequest ? ' picking-pin' : '') +
        (dark ? ' night' : '')
      }
    >
      {!screen && (
        <title>
          {tr(
            lost
              ? 'lost.title'
              : atlas
                ? 'home.myAtlasGlobemory'
                : 'home.globemoryYourPersonalTravelAtlas',
          )}
        </title>
      )}
      <header inert={!!map?.pinRequest} className="start-header">
        <Link to="/" className="start-logo" aria-label={tr('home.globemoryHome')}>
          <img width="40" height="40" src="/mark.svg" alt="" />
          Globemory
        </Link>
        {atlas && map?.mobile ? (
          <AccountMenu viewer={map.viewer} compact />
        ) : atlas || screen ? (
          <Link to="/demo">
            <Compass size={18} /> {tr('home.exploreDemo')}
          </Link>
        ) : (
          <>
            {!lost && (
              <button
                className="start-guide"
                aria-label={tr('home.howItWorks')}
                onClick={() => setPanel(true)}
                aria-haspopup="dialog"
              >
                <BookOpen size={18} /> {tr('home.howItWorks')}
              </button>
            )}
            <Link to="/login">{tr('home.signIn')}</Link>
          </>
        )}
        <LanguagePicker compact />
        <button
          className="start-light"
          aria-label={dark ? tr('home.lightMode') : tr('home.darkMode')}
          onClick={() => changeLighting(dark ? 'Day' : 'Blue hour')}
        >
          {dark ? <Sun size={20} /> : <Moon size={20} />}
        </button>
      </header>
      <div className="start-spread">
        <section className="start-map" aria-label={tr('home.worldGlobe')}>
          <Suspense
            fallback={
              <div className="map-status" role="status">
                {tr('home.drawingTheWorld')}
              </div>
            }
          >
            <StartGlobe
              demoPhase={demoPhase}
              landing={!lost && !atlas && !screen ? landing : undefined}
              dark={dark}
              island={lost ? { visits, discover } : undefined}
              {...(atlas ? map : undefined)}
            />
          </Suspense>
          {lost && <DiscoveryStamp visits={visits} />}
        </section>
        <section inert={!!map?.pinRequest} className="start-copy">
          {lost ? (
            <Uncharted discover={discover} />
          ) : atlas ? (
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
