import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { api, ApiError } from '../api/client'
import { Badge, ErrorBox, Notice, PageTitle, Spinner } from '../components/ui'
import { Icon } from '../components/Icon'
import { UserAvatar } from '../components/UserAvatar'
import { useI18n } from '../i18n'
import { useAuth } from '../state/auth'
import { useLive } from '../state/live'
import { useServerTime } from '../state/servertime'
import { useAsync } from '../lib/hooks'
import { dateLong, dateTime } from '../lib/format'

export function PointsPage() {
  const { t, lang } = useI18n()
  const { points, refreshPoints } = useAuth()
  useLive('order.updated', () => void refreshPoints())
  if (!points) return <Spinner />
  const pct = points.allowance ? Math.min(100, Math.round((points.left / points.allowance) * 100)) : 0

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageTitle>{t('points.title')}</PageTitle>

      <section className="card space-y-6 p-6 sm:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-muted">{t('points.label')}</p>
            <p className="mt-1 font-display text-4xl font-extrabold tracking-tight text-brand-dark tabular-nums sm:text-5xl">
              {points.left}
              <span className="text-xl font-semibold text-muted"> / {points.allowance}</span>
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3.5 py-1.5 text-sm font-bold text-brand-dark tabular-nums">
            <Icon name="star" className="h-4 w-4 text-brand" />
            {pct}%
          </span>
        </div>

        <div
          className="h-3 overflow-hidden rounded-full bg-paper-2"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={points.allowance}
          aria-valuenow={points.left}
          aria-label={t('points.title')}
        >
          <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-paper p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('points.title')}</p>
            <p className="mt-1 text-sm font-bold text-ink tabular-nums">{t('points.spent', { n: points.spent })}</p>
          </div>
          <div className="rounded-2xl bg-paper p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('ui.today')}</p>
            <p className="mt-1 text-sm font-bold text-ink tabular-nums">{t('points.renews', { date: dateLong(points.renews_at, lang) })}</p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl border border-line bg-paper/60 p-4 text-sm text-muted">
          <Icon name="info" className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
          <div className="space-y-1">
            <p className="font-semibold text-ink">
              {t('offer.pointsExplainShort', {}, 'Los puntos sirven para repartir el género entre más vecinos; no tienen valor en dinero.')}
            </p>
            <p>{t('points.explain')}</p>
          </div>
        </div>
      </section>
    </div>
  )
}

export function ProfilePage() {
  const { t, lang, setLang } = useI18n()
  const { user, logout, setUser } = useAuth()
  const { demoMode } = useServerTime()
  const nav = useNavigate()
  const res = useAsync(() => api.notifications(), [])
  useLive('notification.created', res.reload)
  const [confirmDel, setConfirmDel] = useState(false)
  const [delErr, setDelErr] = useState<unknown>(null)

  async function del() {
    setDelErr(null)
    try {
      await api.deleteMe()
      setUser(null)
      nav('/')
    } catch (e) {
      setDelErr(e)
    }
  }

  if (!user) return null

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <UserAvatar email={user.email} name={user.display_name} size="xl" />
        <div className="min-w-0 flex-1">
          <PageTitle sub={user.email}>{user.display_name}</PageTitle>
        </div>
      </div>

      <section className="card space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div className="space-y-0.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">{t('profile.role')}</p>
            <p className="font-display text-lg font-bold text-brand-dark">{t(`role.${user.role}`)}</p>
          </div>
          <Badge tone={user.age_verified ? 'ok' : 'warn'} icon={user.age_verified ? 'check' : 'alert'}>
            {user.age_verified ? t('profile.ageOk') : t('profile.agePending')}
          </Badge>
        </div>

        {!user.age_verified && (
          <Link className="btn btn-accent w-full sm:w-auto" to="/verificar-edad">
            {t('age.cta')}
          </Link>
        )}

        <div className="space-y-2">
          <span className="label" id="lang-l">{t('profile.language')}</span>
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby="lang-l">
            <button className="chip" aria-pressed={lang === 'es'} onClick={() => setLang('es')}>Castellano</button>
            <button className="chip" aria-pressed={lang === 'va'} onClick={() => setLang('va')}>Valencià</button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            className="btn btn-secondary"
            onClick={async () => {
              await logout()
              nav('/')
            }}
          >
            <Icon name="logout" className="h-4.5 w-4.5" /> {t('auth.logout')}
          </button>
        </div>

        <div className="space-y-3 border-t border-line pt-5">
          {demoMode ? (
            <div className="space-y-2.5">
              <Notice icon="lock" tone="info">
                {t('profile.delDemoDisabled', {}, 'En la demo abierta no se eliminan cuentas para que cualquier persona pueda volver a probar el recorrido.')}
              </Notice>
              <button className="btn btn-secondary opacity-60 cursor-not-allowed" disabled aria-disabled="true">
                <Icon name="trash" className="h-4.5 w-4.5" /> {t('profile.delAcc')}
              </button>
            </div>
          ) : (
            <>
              {!!delErr && (delErr instanceof ApiError && delErr.status === 409 ? <Notice icon="alert" tone="warn">{t('profile.delBusy')}</Notice> : <ErrorBox error={delErr} />)}
              {confirmDel ? (
                <div className="space-y-3 rounded-2xl border border-danger/30 bg-danger-soft/60 p-4">
                  <Notice icon="alert" tone="bad">{t('profile.delWarn')}</Notice>
                  <div className="flex flex-wrap gap-2">
                    <button className="btn btn-danger" onClick={del}>
                      <Icon name="trash" className="h-4.5 w-4.5" /> {t('profile.delConfirm')}
                    </button>
                    <button className="btn btn-secondary" onClick={() => setConfirmDel(false)}>{t('common.cancel')}</button>
                  </div>
                </div>
              ) : (
                <button className="btn btn-danger" onClick={() => setConfirmDel(true)}>
                  <Icon name="trash" className="h-4.5 w-4.5" /> {t('profile.delAcc')}
                </button>
              )}
            </>
          )}
        </div>
      </section>

      <section aria-labelledby="notif-h" className="space-y-3">
        <h2 id="notif-h" className="font-display text-xl font-bold text-brand-dark">{t('notif.title')}</h2>
        {res.loading && <Spinner />}
        {!!res.error && <ErrorBox error={res.error} onRetry={res.reload} />}
        {res.data && !res.data.items.length && <Notice>{t('notif.empty')}</Notice>}
        <ul className="space-y-2.5">
          {res.data?.items.map((n) => {
            const p = n.payload as Record<string, unknown>
            return (
              <li key={n.id} className="card flex items-start gap-3.5 p-4">
                <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${n.read_at ? 'bg-paper text-muted' : 'bg-brand-soft text-brand-dark'}`}>
                  <Icon name="bell" className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className={`text-sm ${n.read_at ? 'text-ink' : 'font-bold text-brand-dark'}`}>
                    {t(`notif.${n.kind}`, { slot: p.slot ?? p.locker_slot ?? '' }, t('notif.generic'))}
                  </p>
                  <p className="text-xs text-muted tabular-nums">{dateTime(n.created_at, lang)}</p>
                </div>
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
