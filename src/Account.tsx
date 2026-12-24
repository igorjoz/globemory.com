import { localizeValidation, clearValidation } from './i18n/validation'
import { LanguagePicker } from './i18n/Language'
import { tr, type Message } from './i18n'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, MailCheck, UserRound, Eye, EyeOff, CircleCheck, Trash2 } from 'lucide-react'
import { api, ApiError, session, type Viewer } from './data/userJournal'
import { Dialog } from './components/Dialog'
import { JournalStatus } from './components/JournalStatus'
import { useJournal } from './hooks/useJournal'
import { useRegistration } from './data/registration'
import { Turnstile } from './components/Turnstile'
import './styles/account.css'

const invalidCredentials = 'auth.checkYourEmailAndPassword'

const screens = {
  register: ['auth.createYourAccount', 'home.createAccount', 'sign-up/email'],
  login: ['home.signIn', 'home.signIn', 'sign-in/email'],
  'forgot-password': ['auth.forgotYourPassword', 'auth.sendResetLink', 'request-password-reset'],
  'reset-password': ['auth.setANewPassword', 'auth.savePassword', 'reset-password'],
  'verify-email': ['auth.checkYourInbox', 'auth.resendEmail', 'send-verification-email'],
} as const
export type AccountScreen = keyof typeof screens

function notify() {
  if ('BroadcastChannel' in window) {
    const channel = new BroadcastChannel('globemory-session')
    channel.postMessage('changed')
    channel.close()
  }
}

// The atlas also redirects to /login once the session is gone, and that
// navigation can win the race and drop the location state. Remember the
// deletion in this tab so the login screen confirms it either way.
let deletedAt = 0
const recentlyDeleted = () => Date.now() - deletedAt < 15000

function DeleteAccount({ cancel }: { cancel: () => void }) {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<Message | ''>('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await api('auth/delete-account', {
        password: new FormData(event.currentTarget).get('password'),
      })
      deletedAt = Date.now()
      navigate('/login', { replace: true, state: { notice: 'auth.accountDeleted' } })
      notify()
    } catch (err) {
      setBusy(false)
      if (err instanceof ApiError && err.status === 401) {
        notify()
        navigate('/login', { replace: true })
      } else if (err instanceof ApiError && err.status === 429) setError('auth.rateLimited')
      else if (err instanceof ApiError && err.status === 400) setError('auth.incorrectPassword')
      else setError('auth.couldntDeleteAccount')
    }
  }
  return (
    <form
      className="account-delete"
      onInput={clearValidation}
      onInvalid={localizeValidation}
      onSubmit={submit}
    >
      <span className="mono">{tr('auth.deleteAccount')}</span>
      <h2>{tr('auth.deleteAccountTitle')}</h2>
      <p>{tr('auth.deleteAccountWarning')}</p>
      <p>
        {tr('auth.deleteAccountFinal')} {tr('auth.confirmWithPassword')}
      </p>
      <PasswordField name="password" label={tr('auth.password')} login />
      {error && <p role="alert">{tr(error)}</p>}
      <div className="account-delete-actions">
        <button type="submit" className="start-primary" disabled={busy}>
          <Trash2 size={16} />
          {busy ? tr('auth.pleaseWait') : tr('auth.deleteAccountPermanently')}
        </button>
        <button type="button" disabled={busy} onClick={cancel}>
          {tr('plans.cancel')}
        </button>
      </div>
    </form>
  )
}

export function AccountMenu({ viewer, compact }: { viewer: Viewer; compact?: boolean }) {
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState(false)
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
        aria-label={tr('auth.myAccount')}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <UserRound size={18} />
        <span>{tr('auth.account')}</span>
      </button>
      {open && (
        <Dialog
          title={tr('auth.myAccount')}
          className="start-preview account-dialog"
          close={() => {
            setOpen(false)
            setDeleting(false)
          }}
        >
          {deleting ? (
            <DeleteAccount cancel={() => setDeleting(false)} />
          ) : (
            <>
              <span className="mono">{tr('auth.myAccount')}</span>
              <h2 className="account-email">{viewer.email}</h2>
              {compact && (
                <Link className="text-action" to="/demo">
                  {tr('home.exploreDemo')}
                </Link>
              )}
              <LanguagePicker />
              {failed && <p role="alert">{tr('auth.couldntSignOutPleaseTryAgain')}</p>}
              <button type="button" disabled={busy} className="start-primary" onClick={logout}>
                {tr('auth.signOut')}
              </button>
              <button
                type="button"
                className="account-delete-link"
                onClick={() => setDeleting(true)}
              >
                <Trash2 size={15} />
                {tr('auth.deleteAccount')}
              </button>
              <nav className="legal-links" aria-label={tr('legal.links')}>
                <Link className="privacy-link" to="/privacy">
                  {tr('privacy.title')}
                </Link>
                <Link className="privacy-link" to="/terms">
                  {tr('terms.title')}
                </Link>
              </nav>
            </>
          )}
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
  if (!result) return <JournalStatus panel message={tr('common.checkingSession')} />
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
            (visible ? tr('auth.hide') + ' ' : tr('auth.show') + ' ') +
            (name === 'repeat'
              ? tr('common.repeat')
              : label === tr('auth.createPassword')
                ? tr('auth.password').toLowerCase()
                : label.toLowerCase())
          }
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </div>
      {!login && name === 'password' && <small>{tr('auth.atLeast8Characters')}</small>}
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
            state: { notice: 'auth.verified' },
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
      <title>{tr('auth.confirmYourEmailGlobemory')}</title>
      <span className="mono">
        <MailCheck size={18} />
        {tr('auth.accountActivation')}{' '}
      </span>
      {failure ? (
        <>
          <h1>{tr('auth.letsTryAgain')}</h1>
          <p role="alert">
            {failure === 'limit' ? tr('auth.rateLimited') : tr('auth.checkConnection')}
          </p>
          <button
            className="start-primary retry-activation"
            onClick={() => {
              setFailure(undefined)
              setAttempt((n) => n + 1)
            }}
          >
            {tr('auth.tryAgain')}
          </button>
        </>
      ) : (
        <h1 role="status">{tr('auth.confirmingYourEmail')}</h1>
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
  const [error, setError] = useState<Message | ''>('')
  const [notice, setNotice] = useState<Message | ''>(
    location.state?.notice ??
      (screen === 'login' && recentlyDeleted() ? 'auth.accountDeleted' : ''),
  )
  const [unverified, setUnverified] = useState(false)
  const registration = useRegistration()
  const open = registration?.registration === 'open'
  const site = screen === 'register' ? registration?.turnstile : null
  const [human, setHuman] = useState('')
  const [attempt, setAttempt] = useState(0)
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
  const [titleKey, actionKey, path] = screens[screen]
  const title = tr(titleKey)
  const action = tr(actionKey)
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
      setError('auth.passwordMismatch')
      return
    }
    if (site && !human) {
      setError('auth.captchaRequired')
      return
    }
    setBusy(true)
    try {
      await api(
        'auth/' + path,
        reset
          ? { token, newPassword: password }
          : screen === 'register'
            ? { email, password, acceptTerms: true, ...(human && { turnstile: human }) }
            : needPassword
              ? { email, password }
              : { email },
      )
      if (login) {
        notify()
        navigate('/atlas', { replace: true })
      } else if (screen === 'register') resend(true)
      else if (reset) {
        notify()
        navigate('/login', { replace: true, state: { notice: 'auth.passwordSavedSignInAgain' } })
      } else {
        if (verify) {
          const time = Date.now()
          setNow(time)
          setUntil(time + 60000)
        }
        setNotice(forgot ? 'auth.resetSent' : 'auth.verificationSent')
      }
    } catch (err) {
      // Turnstile tokens are single-use: renew after every failed registration.
      if (site) setAttempt((n) => n + 1)
      const code = err instanceof ApiError ? err.message : ''
      if (code === 'CAPTCHA_FAILED') setError('auth.captchaFailed')
      else if (code === 'SIGNUP_LIMIT') setError('auth.signupLimit')
      else if (code === 'SIGNUP_PAUSED') setError('auth.signupPaused')
      else if (code === 'STORAGE_FULL') setError('auth.storageFull')
      else if (err instanceof ApiError && err.status === 429) setError('auth.rateLimited')
      else if (err instanceof ApiError && err.message === 'INVITE_REQUIRED')
        setError('auth.invitationRequired')
      else if (err instanceof ApiError && err.message === 'EMAIL_NOT_VERIFIED') {
        setError('auth.confirmYourEmailBeforeSigningIn')
        setUnverified(true)
      } else if (!(err instanceof ApiError) || err.status >= 500) setError('auth.connectionFailed')
      else if (reset) setError('auth.expired')
      else setError(login ? invalidCredentials : 'auth.invalidEmail')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="account-form">
      <title>{title + ' — Globemory'}</title>
      <span className="mono">
        {verify && <MailCheck size={20} />}
        {open ? 'Globemory' : tr('auth.closedTesting')}
      </span>
      <h1>{verify && !waiting ? tr('auth.requestANewLink') : title}</h1>
      {(login || screen === 'register') && (
        <nav className="account-switch" aria-label={tr('auth.accountAccess')}>
          <Link
            to="/login"
            state={{ email }}
            onClick={login ? (event) => event.preventDefault() : undefined}
            aria-current={login ? 'page' : undefined}
          >
            {tr('home.signIn')}{' '}
          </Link>
          <Link
            to="/register"
            state={{ email }}
            onClick={!login ? (event) => event.preventDefault() : undefined}
            aria-current={!login ? 'page' : undefined}
          >
            {tr('home.createAccount')}{' '}
          </Link>
        </nav>
      )}
      {notice && (
        <p className="account-success" role="status">
          <CircleCheck size={20} />
          {tr(notice)}
        </p>
      )}
      {screen === 'register' && <p>{tr(open ? 'auth.registerHelp' : 'auth.invitationHelp')}</p>}
      {login && !notice && <p>{tr('auth.welcomeBack')}</p>}
      {waiting && (
        <>
          <p>
            {tr('auth.ifYourEmailNeedsConfirmationCheck')}{' '}
            <strong className="recipient">{email}</strong> {tr('auth.forAnActivationLink')}
          </p>
          <p>{tr('auth.activationHelp')} </p>
        </>
      )}
      {invalid && <p role="alert">{tr('auth.invalidActivationLink')}</p>}
      {reset && !token ? (
        <p role="alert">{tr('auth.openTheLinkInYourPassword')}</p>
      ) : (
        <form onInput={clearValidation} onInvalid={localizeValidation} onSubmit={submit}>
          {!reset && !waiting && (
            <label>
              {tr('auth.emailAddress')}{' '}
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
              label={
                reset
                  ? tr('auth.newPassword')
                  : login
                    ? tr('auth.password')
                    : tr('auth.createPassword')
              }
              login={login}
            />
          )}
          {reset && <PasswordField name="repeat" label={tr('auth.repeatPassword')} />}
          {screen === 'register' && (
            <label className="terms-check">
              <input type="checkbox" name="acceptTerms" required />
              <span>
                {tr('auth.acceptTerms')}{' '}
                <Link to="/terms" target="_blank">
                  {tr('terms.title')}
                </Link>
                .
              </span>
            </label>
          )}
          {site && (
            <Turnstile
              site={site}
              attempt={attempt}
              onToken={setHuman}
              onFailure={() => setError('auth.captchaUnavailable')}
            />
          )}
          {screen === 'register' && (
            <p className="privacy-notice">
              {tr('auth.privacyNotice')}{' '}
              <Link to="/privacy" target="_blank">
                {tr('privacy.title')}
              </Link>
              .
            </p>
          )}
          {login && (
            <Link className="forgot-link" to="/forgot-password" state={{ email }}>
              {tr('auth.forgotPassword')}
            </Link>
          )}
          {error && (
            <p role="alert">
              {tr(error)}
              {login && error === invalidCredentials && (
                <>
                  {' '}
                  {tr('auth.firstTimeHere')}{' '}
                  <Link to="/register" state={{ email }}>
                    {tr('auth.createAnAccount')}
                  </Link>
                  .
                </>
              )}
            </p>
          )}
          <button type="submit" className="start-primary" disabled={busy || counting}>
            {busy
              ? tr('auth.pleaseWait')
              : counting
                ? tr('auth.resendIn') + ' ' + remaining + 's'
                : action}
            <ArrowRight size={17} />
          </button>
        </form>
      )}
      <div className="account-links">
        {waiting ? (
          <>
            <div>
              {tr('home.alreadyHaveAnAccount')}{' '}
              <Link to="/login" state={{ email }}>
                {tr('home.signIn')}{' '}
              </Link>
            </div>
            <Link to="/forgot-password" state={{ email }}>
              {tr('auth.forgotPassword')}
            </Link>
          </>
        ) : forgot || verify || reset ? (
          <Link to="/login" state={{ email }}>
            {tr('home.signIn')}{' '}
          </Link>
        ) : null}
        {waiting && (
          <Link to="/register" replace state={{ email }}>
            {tr('auth.changeEmailAddress')}
          </Link>
        )}
        {unverified && (
          <button onClick={() => resend(false)}>{tr('auth.resendVerification')}</button>
        )}
        {reset && <Link to="/forgot-password">{tr('auth.requestANewLink')}</Link>}
      </div>
    </div>
  )
}
