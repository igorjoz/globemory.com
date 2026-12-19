import { tr } from '../i18n'
import { AtlasLoader } from './AtlasLoader'
import { Link } from 'react-router-dom'

export function JournalStatus({
  retry,
  panel = false,
  message,
}: {
  retry?: () => void
  panel?: boolean
  message?: string
}) {
  if (!retry) return <AtlasLoader size={panel ? 'panel' : 'page'} message={message} />
  return (
    <div className="loading">
      <div className="journal-error">
        <h1 role="alert">{tr('common.loadError')}</h1>
        <button onClick={retry}>{tr('auth.tryAgain')}</button>
        <Link to="/">{tr('common.backHome')}</Link>
      </div>
    </div>
  )
}
