import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, MailCheck, UserRound } from 'lucide-react'
import { api, ApiError, session, type Viewer } from './data/userJournal'
import { Dialog } from './components/Dialog'
import { JournalStatus } from './components/JournalStatus'
import { useJournal } from './hooks/useJournal'
import './styles/account.css'

const screens = {
  register: ['Create your globe', 'Create account', 'sign-up/email'],
  login: ['Welcome back', 'Sign in', 'sign-in/email'],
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

export function AccountForm({ screen }: { screen: AccountScreen }) {
  const location = useLocation()
  const navigate = useNavigate()
  const [email, setEmail] = useState<string>(location.state?.email ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState<string>(location.state?.notice ?? '')
  const [unverified, setUnverified] = useState(false)
  const token = location.hash.slice(1)
  const verify = screen === 'verify-email'
  const reset = screen === 'reset-password'
  const login = screen === 'login'
  const forgot = screen === 'forgot-password'
  const confirming = verify && !!token
  const [title, action, path] = confirming
    ? ['Confirm your email', 'Confirm email', 'verify-email']
    : screens[screen]
  const needPassword = login || screen === 'register' || reset
  const resend = () => navigate('/verify-email', { replace: true, state: { email } })
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const password = new FormData(event.currentTarget).get('password')
    setError('')
    setNotice('')
    setBusy(true)
    try {
      await api(
        'auth/' + path,
        confirming
          ? { token }
          : reset
            ? { token, newPassword: password }
            : needPassword
              ? { email, password }
              : { email },
      )
      if (login) {
        notify()
        navigate('/atlas', { replace: true })
      } else if (screen === 'register') resend()
      else if (confirming || reset) {
        notify()
        navigate('/login', {
          replace: true,
          state: {
            notice: reset
              ? 'Password saved. Sign in again.'
              : 'Email confirmed. You can sign in now.',
          },
        })
      } else
        setNotice(
          forgot
            ? 'If the account exists, we’ll send a reset link.'
            : 'If your email needs confirmation, we’ll send a fresh link.',
        )
    } catch (err) {
      if (err instanceof ApiError && err.status === 429)
        setError('Too many attempts. Please wait a minute.')
      else if (err instanceof ApiError && err.message === 'INVITE_REQUIRED')
        setError('This test is open to invited email addresses only.')
      else if (err instanceof ApiError && err.message === 'EMAIL_NOT_VERIFIED') {
        setError('Confirm your email before signing in.')
        setUnverified(true)
      } else if (!(err instanceof ApiError) || err.status >= 500)
        setError('Couldn’t reach Globemory. Please try again.')
      else if (confirming || reset) setError('This link is invalid or has expired.')
      else
        setError(
          login ? 'Check your email and password.' : 'Check your email address and try again.',
        )
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="account-form">
      <title>{title + ' — Globemory'}</title>
      <span className="mono">{verify && <MailCheck size={18} />}Closed testing</span>
      <h1>{title}</h1>
      {screen === 'register' && (
        <p>Globemory is open to invited testers. Use the email address from your invitation.</p>
      )}
      {login && <p>Sign in with your invited email address.</p>}
      {verify && !confirming && (
        <p>Follow the link in your email to activate your atlas. Need a new link?</p>
      )}
      {confirming && <p>Confirm this address to finish setting up your atlas.</p>}
      {reset && !token ? (
        <p role="alert">Open the link in your password reset email.</p>
      ) : (
        <form onSubmit={submit}>
          {!reset && !confirming && (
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
            <label>
              {reset ? 'New password' : 'Password'}
              <input
                name="password"
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete={login ? 'current-password' : 'new-password'}
              />
              {!login && <small>At least 8 characters</small>}
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
          <button className="start-primary" disabled={busy}>
            {busy ? 'Please wait…' : action}
            <ArrowRight size={17} />
          </button>
        </form>
      )}
      <div className="account-links">
        {login ? (
          <>
            <Link to="/forgot-password">Forgot password?</Link>
            <Link to="/register">Create account</Link>
          </>
        ) : (
          <Link to="/login">Sign in</Link>
        )}
        {unverified && <button onClick={resend}>Resend verification</button>}
        {confirming && error && <button onClick={resend}>Request a new link</button>}
        {reset && <Link to="/forgot-password">Request a new link</Link>}
      </div>
    </div>
  )
}
