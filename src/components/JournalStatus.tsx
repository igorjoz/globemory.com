import { tr } from '../i18n'
import { Link } from 'react-router-dom'

export function JournalStatus({ retry }: { retry?: () => void }) {
  if (!retry)
    return (
      <div className="loading" role="status">
        {tr('common.openingTheAtlas')}
      </div>
    )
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
