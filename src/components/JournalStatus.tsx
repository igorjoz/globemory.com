import { Link } from 'react-router-dom'

export function JournalStatus({ retry }: { retry?: () => void }) {
  if (!retry)
    return (
      <div className="loading" role="status">
        Opening the atlas…
      </div>
    )
  return (
    <div className="loading">
      <div className="journal-error">
        <h1 role="alert">We couldn't open your journal.</h1>
        <button onClick={retry}>Try again</button>
        <Link to="/">Back home</Link>
      </div>
    </div>
  )
}
