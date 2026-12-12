import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import type { User } from '../api/types'
import { ErrorBox, Field, PageTitle } from '../components/ui'
import { UserAvatar } from '../components/UserAvatar'
import { useI18n } from '../i18n'
import { useAuth } from '../state/auth'
import { useServerTime } from '../state/servertime'

function home(u: User, from?: string): string {
  if (from && from !== '/entrar') return from
  if (u.role === 'PRODUCER') return '/productor'
  if (u.role === 'MANAGER' || u.role === 'ADMIN') return '/admin'
  return '/'
}

const DEMO_PERSONAS: { email: string; key: string; fallback: string }[] = [
  { email: 'marta@demo.test', key: 'auth.quickNeighbor', fallback: 'Vecina (Marta)' },
  { email: 'pepa@demo.test', key: 'auth.quickProducer', fallback: 'Puesto (Pepa)' },
  { email: 'gestion@demo.test', key: 'auth.quickManager', fallback: 'Ayuntamiento (Gestión)' },
]

export function Login() {
  const { t } = useI18n()
  const { setUser } = useAuth()
  const { demoMode } = useServerTime()
  const nav = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)

  async function doLogin(eMail: string, pass: string, ignoreFrom = false) {
    setBusy(true)
    setErr(null)
    try {
      const u = await api.login({ email: eMail, password: pass })
      setUser(u)
      nav(home(u, ignoreFrom ? undefined : from), { replace: true })
    } catch (x) {
      setErr(x)
    } finally {
      setBusy(false)
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    await doLogin(email, password)
  }

  return (
    <div className="mx-auto max-w-md space-y-5 py-4 sm:py-8">
      <form onSubmit={submit} className="card space-y-5 p-6 sm:p-8">
        <PageTitle sub={demoMode ? undefined : t('auth.demoHint')}>{t('auth.login')}</PageTitle>
        {!!err && <ErrorBox error={err} />}
        <div className="space-y-4">
          <Field label={t('auth.email')}>
            <input
              className="input"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field label={t('auth.password')}>
            <input
              className="input"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
        </div>
        <button className="btn btn-primary w-full" disabled={busy}>
          {busy ? t('common.loading') : t('auth.login')}
        </button>
        <p className="text-center text-sm text-muted">
          {t('auth.noAccount')}{' '}
          <Link className="font-semibold text-brand hover:underline" to="/registro">{t('auth.register')}</Link>
        </p>
      </form>

      {demoMode && (
        <section aria-labelledby="quick-demo-h" className="card space-y-3 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 id="quick-demo-h" className="text-xs font-bold uppercase tracking-wider text-muted">
              {t('auth.quickDemo', {}, 'Acceso rápido de demo')}
            </h2>
            <span className="rounded-full bg-paper px-2.5 py-0.5 text-[11px] font-semibold text-muted">
              1 clic
            </span>
          </div>
          <div className="grid gap-2">
            {DEMO_PERSONAS.map((p) => (
              <button
                key={p.email}
                type="button"
                disabled={busy}
                onClick={() => void doLogin(p.email, 'demo1234', true)}
                className="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl border border-line bg-canvas px-4 py-2.5 text-left transition hover:border-brand/35 hover:bg-paper disabled:opacity-50"
              >
                <span className="flex items-center gap-3">
                  <UserAvatar email={p.email} name={t(p.key, {}, p.fallback)} size="md" />
                  <span className="text-sm font-bold text-brand-dark">{t(p.key, {}, p.fallback)}</span>
                </span>
                <span className="text-xs font-medium text-muted">{p.email}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

export function Register() {
  const { t, lang } = useI18n()
  const { setUser } = useAuth()
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [err, setErr] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    try {
      const u = await api.register({ email, password, display_name: name, lang })
      setUser(u)
      nav('/verificar-edad', { replace: true }) // la cuenta queda PENDING hasta verificar la edad
    } catch (x) {
      setErr(x)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md py-4 sm:py-8">
      <form onSubmit={submit} className="card space-y-5 p-6 sm:p-8">
        <PageTitle sub={t('auth.registerSub')}>{t('auth.register')}</PageTitle>
        {!!err && <ErrorBox error={err} />}
        <div className="space-y-4">
          <Field label={t('auth.name')}>
            <input
              className="input"
              autoComplete="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label={t('auth.email')}>
            <input
              className="input"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field label={t('auth.password')} hint={t('auth.passwordHint')}>
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
        </div>
        <button className="btn btn-primary w-full" disabled={busy}>
          {busy ? t('common.loading') : t('auth.register')}
        </button>
        <p className="text-center text-sm text-muted">
          {t('auth.haveAccount')}{' '}
          <Link className="font-semibold text-brand hover:underline" to="/entrar">{t('auth.login')}</Link>
        </p>
      </form>
    </div>
  )
}
