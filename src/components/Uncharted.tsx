import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, Compass, MapPin } from 'lucide-react'
import { locale, numberText, tr } from '../i18n'
import '../styles/uncharted.css'

const coordinates = () => numberText(40.4) + '° S · ' + numberText(40.4) + '° W'

export function Uncharted({ discover }: { discover: () => void }) {
  // Only the path: the query and fragment can carry tokens.
  const { pathname } = useLocation()
  return (
    <>
      <span className="mono">
        404 · Terra incognita <span className="lost-position">{coordinates()}</span>
      </span>
      <h1>
        {tr('lost.heading')} <em>{tr('lost.map')}</em>
      </h1>
      <p>{tr('lost.explanation')}</p>
      <code className="lost-path" title={pathname}>
        {pathname}
      </code>
      <div className="start-actions">
        <Link className="start-primary" to="/">
          {tr('common.backHome')} <ArrowRight size={19} />
        </Link>
        <Link className="start-demo" to="/demo">
          <Compass size={20} /> {tr('home.exploreDemo')}
        </Link>
      </div>
      <button className="lost-discover" onClick={discover}>
        <MapPin size={18} /> {tr('lost.discover')}
      </button>
    </>
  )
}

export function DiscoveryStamp({ visits }: { visits: number }) {
  return (
    <div role="status" className="discovery">
      {visits > 0 && (
        <div key={visits} className="discovery-stamp">
          <small>Terra incognita</small>
          <strong>{tr('lost.discovered')}</strong>
          <span>
            {new Date().toLocaleDateString(locale(), {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </span>
          <small>{coordinates()}</small>
        </div>
      )}
    </div>
  )
}
