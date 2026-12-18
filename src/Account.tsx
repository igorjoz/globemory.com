import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, MailCheck, UserRound, Eye, EyeOff, CircleCheck } from 'lucide-react'
import { api, ApiError, session, type Viewer } from './data/userJournal'
import { Dialog } from './components/Dialog'
import { JournalStatus } from './components/JournalStatus'
import { useJournal } from './hooks/useJournal'
import './styles/account.css'

const invalidCredentials = 'Check your email and password.'

const screens = {
  register: ['Create your account', 'Create account', 'sign-up/email'],
  login: ['Sign in', 'Sign in', 'sign-in/email'],
  'forgot-password': ['Forgot your password?', 'Send reset link', 'request-password-reset'],
  'reset-password': ['Set a new password', 'Save password', 'reset-password'],
  'verify-email': ['Check your inbox', 'Resend email', 'send-verification-email'],
} as const
export type AccountScreen = keyof typeof screens

function notify() {
  if ('BroadcastChannel' in window) {
    const channel = new BroadcastChannel('globemory-session')
    channel.postMessage('changed')
    channel.close()
  }
}

export function AccountMenu({ viewer }: { viewer: Viewer }) {
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  async function logout() {
    setBusy(true)
    try {
      await api('auth/sign-out', {})
      notify()
      navigate('/login', { replace: true })
    } catch {
      setFailed(true)
      setBusy(false)
    }
  }
  return (
    <>
      <button
        className="account-button"
        aria-label="My account"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <UserRound size={18} />
        <span>Account</span>
      </button>
      {open && (
        <Dialog title="My account" className="start-preview" close={() => setOpen(false)}>
          <span className="mono">My account</span>
          <h2 className="account-email">{viewer.email}</h2>
          {failed && <p role="alert">Couldn’t sign out. Please try again.</p>}
          <button type="button" disabled={busy} className="start-primary" onClick={logout}>
            Sign out
          </button>
        </Dialog>
      )}
    </>
  )
}

export function SessionGate({
  children,
  atlas = false,
}: {
  children: (viewer: Viewer | null) => React.ReactNode
  atlas?: boolean
}) {
  const { result, retry } = useJournal(session)
  const viewer = result?.status === 'ready' ? result.data : undefined
  useEffect(() => {
    let active = true
    const channel = 'BroadcastChannel' in window ? new BroadcastChannel('globemory-session') : null
    if (channel) channel.onmessage = retry
    const refresh = () => {
      if (document.visibilityState === 'visible' && viewer !== undefined)
        void session()
          .then((next) => {
            if (active && viewer?.id !== next?.id) retry()
          })
          .catch(() => {
            if (active && viewer) retry()
          })
    }
    const timer = window.setInterval(refresh, 60000)
    window.addEventListener('focus', refresh)
    window.addEventListener('pageshow', refresh)
    window.addEventListener('globemory-expired', retry)
    return () => {
      active = false
      channel?.close()
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('pageshow', refresh)
      window.removeEventListener('globemory-expired', retry)
    }
  }, [viewer, retry])
  if (!result) return <JournalStatus />
  if (result.status === 'error') return <JournalStatus retry={retry} />
  if (atlas && !result.data) return <Navigate to="/login" replace />
  if (!atlas && result.data) return <Navigate to="/atlas" replace />
  return children(result.data)
}

function PasswordField({
  label,
  name,
  login = false,
}: {
  label: string
  name: string
  login?: boolean
}) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="password-field">
      <label htmlFor={name}>{label}</label>
      <div>
        <input
          id={name}
          name={name}
          type={visible ? 'text' : 'password'}
          required
          minLength={8}
          maxLength={128}
          autoComplete={login ? 'current-password' : 'new-password'}
        />
        <button
          type="button"
          aria-label={
            (visible ? 'Hide ' : 'Show ') +
            (label === 'Create password' ? 'password' : label.toLowerCase())
          }
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </div>
      {!login && name === 'password' && <small>At least 8 characters</small>}
    </div>
  )
}

function Activation({ token }: { token: string }) {
  const navigate = useNavigate()
  const [failure, setFailure] = useState<'network' | 'limit'>()
  const [attempt, setAttempt] = useState(0)
  const request = useRef<{ attempt: number; promise: Promise<unknown> } | null>(null)
  useEffect(() => {
    let active = true
    // Share a pending request across effect replays. Only an explicit retry can start another.
    if (request.current?.attempt !== attempt)
      request.current = { attempt, promise: api('auth/verify-email', { token }) }
    void request.current.promise.then(
      () => {
        if (active)
          navigate('/login', {
            replace: true,
            state: { notice: 'Your email is confirmed. Sign in to start exploring your world.' },
          })
      },
      (err) => {
        if (!active) return
        const invalid = err instanceof ApiError && [400, 401, 403, 422].includes(err.status)
        if (invalid) navigate('/verify-email', { replace: true, state: { invalid: true } })
        else setFailure(err instanceof ApiError && err.status === 429 ? 'limit' : 'network')
      },
    )
    return () => {
      active = false
    }
  }, [attempt, navigate, token])
  return (
    <div className="account-form">
      <title>Confirm your email — Globemory</title>
      <span className="mono">
        <MailCheck size={18} />
        Account activation
      </span>
      {failure ? (
        <>
          <h1>Let’s try again.</h1>
          <p role="alert">
            {failure === 'limit'
              ? 'Too many attempts. Please wait a minute.'
              : 'Couldn’t reach Globemory. Check your connection.'}
          </p>
          <button
            className="start-primary retry-activation"
            onClick={() => {
              setFailure(undefined)
              setAttempt((n) => n + 1)
            }}
          >
            Try again
          </button>
        </>
      ) : (
        <h1 role="status">Confirming your email…</h1>
      )}
    </div>
  )
}

export function AccountForm({ screen }: { screen: AccountScreen }) {
  const location = useLocation()
  const token = location.hash.slice(1)
  if (screen === 'verify-email' && token) return <Activation key={token} token={token} />
  return <Credentials key={location.key} screen={screen} token={token} />
}

function Credentials({ screen, token }: { screen: AccountScreen; token: string }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [email, setEmail] = useState<string>(location.state?.email ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState<string>(location.state?.notice ?? '')
  const [unverified, setUnverified] = useState(false)
  const [until, setUntil] = useState<number>(location.state?.until ?? 0)
  const [now, setNow] = useState(Date.now)
  const remaining = Math.max(0, Math.ceil((until - now) / 1000))
  const counting = remaining > 0
  useEffect(() => {
    if (!counting) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [counting])
  const verify = screen === 'verify-email'
  const reset = screen === 'reset-password'
  const login = screen === 'login'
  const forgot = screen === 'forgot-password'
  const [title, action, path] = screens[screen]
  const needPassword = login || screen === 'register' || reset
  const waiting = verify && !!location.state?.email
  const invalid = verify && location.state?.invalid && !notice
  const resend = (sent: boolean) =>
    navigate('/verify-email', {
      replace: true,
      state: { email, until: sent ? Date.now() + 60000 : 0 },
    })
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || counting) return
    const values = new FormData(event.currentTarget)
    const password = values.get('password')
    setError('')
    setNotice('')
    setUnverified(false)
    if (reset && password !== values.get('repeat')) {
      setError('Passwords don’t match. Please try again.')
      return
    }
    setBusy(true)
    try {
      await api(
        'auth/' + path,
        reset ? { token, newPassword: password } : needPassword ? { email, password } : { email },
      )
      if (login) {
        notify()
        navigate('/atlas', { replace: true })
      } else if (screen === 'register') resend(true)
      else if (reset) {
        notify()
        navigate('/login', { replace: true, state: { notice: 'Password saved. Sign in again.' } })
      } else {
        if (verify) {
          const time = Date.now()
          setNow(time)
          setUntil(time + 60000)
        }
        setNotice(
          forgot
            ? 'If the account exists, we’ll send a reset link.'
            : 'If your email needs confirmation, we’ll send a fresh link.',
        )
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 429)
        setError('Too many attempts. Please wait a minute.')
      else if (err instanceof ApiError && err.message === 'INVITE_REQUIRED')
        setError(
          'Globemory is currently available to invited testers only. Use the email address from your invitation.',
        )
      else if (err instanceof ApiError && err.message === 'EMAIL_NOT_VERIFIED') {
        setError('Confirm your email before signing in.')
        setUnverified(true)
      } else if (!(err instanceof ApiError) || err.status >= 500)
        setError('Couldn’t reach Globemory. Please try again.')
      else if (reset) setError('This link is invalid or has expired.')
      else setError(login ? invalidCredentials : 'Check your email address and try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="account-form">
      <title>{title + ' — Globemory'}</title>
      <span className="mono">{verify && <MailCheck size={20} />}Closed testing</span>
      <h1>{verify && !waiting ? 'Request a new link' : title}</h1>
      {(login || screen === 'register') && (
        <nav className="account-switch" aria-label="Account access">
          <Link
            to="/login"
            state={{ email }}
            onClick={login ? (event) => event.preventDefault() : undefined}
            aria-current={login ? 'page' : undefined}
          >
            Sign in
          </Link>
          <Link
            to="/register"
            state={{ email }}
            onClick={!login ? (event) => event.preventDefault() : undefined}
            aria-current={!login ? 'page' : undefined}
          >
            Create account
          </Link>
        </nav>
      )}
      {notice && (
        <p className="account-success" role="status">
          <CircleCheck size={20} />
          {notice}
        </p>
      )}
      {screen === 'register' && (
        <p>First time here? Use the email address from your invitation and choose a password.</p>
      )}
      {login && !notice && <p>Welcome back to your travel atlas.</p>}
      {waiting && (
        <>
          <p>
            If your email needs confirmation, check <strong className="recipient">{email}</strong>{' '}
            for an activation link.
          </p>
          <p>
            Open it within an hour to confirm your email and sign in. If it’s missing, check your
            spam folder.
          </p>
        </>
      )}
      {invalid && (
        <p role="alert">This link is invalid or has expired. Enter your email to get a new link.</p>
      )}
      {reset && !token ? (
        <p role="alert">Open the link in your password reset email.</p>
      ) : (
        <form onSubmit={submit}>
          {!reset && !waiting && (
            <label>
              Email address
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
          )}
          {needPassword && (
            <PasswordField
              name="password"
              label={reset ? 'New password' : login ? 'Password' : 'Create password'}
              login={login}
            />
          )}
          {reset && <PasswordField name="repeat" label="Repeat password" />}
          {login && (
            <Link className="forgot-link" to="/forgot-password" state={{ email }}>
              Forgot password?
            </Link>
          )}
          {error && (
            <p role="alert">
              {error}
              {login && error === invalidCredentials && (
                <>
                  {' '}
                  First time here?{' '}
                  <Link to="/register" state={{ email }}>
                    Create an account
                  </Link>
                  .
                </>
              )}
            </p>
          )}
          <button type="submit" className="start-primary" disabled={busy || counting}>
            {busy ? 'Please wait…' : counting ? 'Resend in ' + remaining + 's' : action}
            <ArrowRight size={17} />
          </button>
        </form>
      )}
      <div className="account-links">
        {waiting ? (
          <>
            <div>
              Already have an account?{' '}
              <Link to="/login" state={{ email }}>
                Sign in
              </Link>
            </div>
            <Link to="/forgot-password" state={{ email }}>
              Forgot password?
            </Link>
          </>
        ) : forgot || verify || reset ? (
          <Link to="/login" state={{ email }}>
            Sign in
          </Link>
        ) : null}
        {waiting && (
          <Link to="/register" replace state={{ email }}>
            Change email address
          </Link>
        )}
        {unverified && <button onClick={() => resend(false)}>Resend verification</button>}
        {reset && <Link to="/forgot-password">Request a new link</Link>}
      </div>
    </div>
  )
}
