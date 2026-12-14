import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom'
import { Icon, type IconName } from './Icon'
import { UserAvatar } from './UserAvatar'
import { useI18n } from '../i18n'
import { useAuth } from '../state/auth'
import { usePresentation } from '../state/presentation'
import { useServerTime } from '../state/servertime'
import { useLive, useLiveConnected } from '../state/live'
import { useToast } from '../state/toast'
import { useOnline } from '../lib/hooks'
import type { Notification } from '../api/types'

interface NavItem {
  to: string
  label: string
  icon: IconName
}

/** Navegación por rol (§6.1). Las herramientas de demo NO van aquí: solo en modo técnico. */
function navFor(role: string | undefined, t: (k: string) => string): NavItem[] {
  if (!role) {
    return [
      { to: '/', label: t('nav.offers'), icon: 'home' },
      { to: '/entrar', label: t('nav.login'), icon: 'user' },
    ]
  }
  if (role === 'PRODUCER') {
    return [
      { to: '/productor', label: t('nav.panel'), icon: 'home' },
      { to: '/productor/publicar', label: t('nav.publish'), icon: 'plus' },
      { to: '/productor/pedidos', label: t('nav.orders'), icon: 'bag' },
      { to: '/productor/ofertas', label: t('nav.myOffers'), icon: 'box' },
      { to: '/productor/liquidaciones', label: t('nav.payouts'), icon: 'euro' },
    ]
  }
  if (role === 'MANAGER' || role === 'ADMIN') {
    return [
      { to: '/admin', label: t('nav.impact'), icon: 'chart' },
      { to: '/admin/puestos', label: t('nav.stalls'), icon: 'store' },
      { to: '/admin/donaciones', label: t('nav.donations'), icon: 'therm' },
      { to: '/admin/calidad', label: t('nav.quality'), icon: 'check' },
      { to: '/admin/barandillas', label: t('nav.guardrails'), icon: 'lock' },
    ]
  }
  return [
    { to: '/', label: t('nav.offers'), icon: 'home' },
    { to: '/pedidos', label: t('nav.orders'), icon: 'bag' },
    { to: '/puntos', label: t('nav.points'), icon: 'star' },
    { to: '/perfil', label: t('nav.profile'), icon: 'user' },
  ]
}

function BrandMark({ compact = false, isProducer = false }: { compact?: boolean; isProducer?: boolean }) {
  return (
    <Link
      to={isProducer ? '/productor' : '/'}
      className="group inline-flex min-h-11 items-center gap-2.5 whitespace-nowrap rounded-xl px-1 font-display font-extrabold tracking-tight text-brand-dark"
    >
      <span
        className={`flex shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-[1.03] ${
          isProducer ? 'bg-brand text-[#061522]' : 'bg-brand text-white'
        } ${compact ? 'h-8 w-8' : 'h-9 w-9'}`}
      >
        <Icon name="leaf" className={compact ? 'h-4 w-4' : 'h-5 w-5'} />
      </span>
      <span className={compact ? 'text-base' : 'text-lg'}>Mercat-Conect</span>
    </Link>
  )
}

function LangSwitcher({ compact = false }: { compact?: boolean }) {
  const { lang, setLang, t } = useI18n()
  return (
    <div
      role="group"
      aria-label={t('lang.switch')}
      className={`inline-grid grid-cols-2 rounded-full border border-line bg-paper p-0.5 ${compact ? '' : 'w-full'}`}
    >
      <button
        type="button"
        lang="es"
        aria-pressed={lang === 'es'}
        onClick={() => setLang('es')}
        className={`rounded-full font-semibold transition-all ${
          compact ? 'min-h-8 px-2.5 text-xs' : 'min-h-9 px-3 text-xs'
        } ${
          lang === 'es'
            ? 'bg-canvas text-brand-dark shadow-[0_1px_2px_rgba(15,27,36,0.08)]'
            : 'text-muted hover:text-ink'
        }`}
      >
        {compact ? 'ES' : 'Castellano'}
      </button>
      <button
        type="button"
        lang="ca"
        aria-pressed={lang === 'va'}
        onClick={() => setLang('va')}
        className={`rounded-full font-semibold transition-all ${
          compact ? 'min-h-8 px-2.5 text-xs' : 'min-h-9 px-3 text-xs'
        } ${
          lang === 'va'
            ? 'bg-canvas text-brand-dark shadow-[0_1px_2px_rgba(15,27,36,0.08)]'
            : 'text-muted hover:text-ink'
        }`}
      >
        {compact ? 'VA' : 'Valencià'}
      </button>
    </div>
  )
}

function DemoRoleSwitcher({ compact = false }: { compact?: boolean }) {
  const { user, switchDemoAccount } = useAuth()
  const { demoMode } = useServerTime()
  const { t } = useI18n()
  const nav = useNavigate()
  const [busy, setBusy] = useState<string | null>(null)

  if (!demoMode) return null

  const roles = [
    { email: 'marta@demo.test', role: 'NEIGHBOR', label: t('demo.roleBuyer', {}, 'Vecina'), home: '/' },
    { email: 'pepa@demo.test', role: 'PRODUCER', label: t('demo.roleSeller', {}, 'Puesto'), home: '/productor' },
    { email: 'gestion@demo.test', role: 'MANAGER', label: t('demo.roleAdmin', {}, 'Gestión'), home: '/admin' },
  ] as const

  async function pick(email: string, home: string) {
    if (busy || user?.email === email) return
    setBusy(email)
    try {
      const u = await switchDemoAccount(email)
      if (u) nav(home)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className={compact ? '' : 'space-y-1.5'}>
      {!compact && (
        <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-muted">
          {t('demo.switchRole', {}, 'Probar como')}
        </p>
      )}
      <div
        role="group"
        aria-label={t('demo.switchRole', {}, 'Probar como')}
        className={`inline-grid grid-cols-3 rounded-full border border-line bg-paper p-0.5 ${compact ? '' : 'w-full'}`}
      >
        {roles.map((r) => {
          const active = user?.role === r.role
          return (
            <button
              key={r.email}
              type="button"
              disabled={busy !== null}
              aria-pressed={active}
              onClick={() => void pick(r.email, r.home)}
              className={`rounded-full font-semibold transition-all ${
                compact ? 'min-h-8 px-2.5 text-[11px]' : 'min-h-8 px-2 text-[11px]'
              } ${
                active
                  ? user?.role === 'PRODUCER'
                    ? 'bg-brand font-bold text-[#061522] shadow-[0_1px_3px_rgba(0,0,0,0.25)]'
                    : 'bg-brand text-white shadow-[0_1px_3px_rgba(15,27,36,0.16)]'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {busy === r.email ? '…' : r.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function NavList({ items, variant }: { items: NavItem[]; variant: 'bottom' | 'side' }) {
  return (
    <ul className={variant === 'bottom' ? 'mx-auto flex max-w-xl justify-around px-1 py-1' : 'flex flex-col gap-1'}>
      {items.map((l) => (
        <li key={l.to} className={variant === 'bottom' ? 'flex-1' : ''}>
          <NavLink
            to={l.to}
            end={l.to === '/' || l.to === '/productor' || l.to === '/admin'}
            className={({ isActive }) =>
              variant === 'bottom'
                ? `flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-xs font-semibold transition-colors ${
                    isActive ? 'text-brand-dark' : 'text-muted hover:text-ink'
                  }`
                : `flex min-h-11 items-center gap-3 rounded-full px-3.5 text-sm transition-colors ${
                    isActive
                      ? 'bg-brand-soft font-bold text-brand-dark'
                      : 'font-medium text-muted hover:bg-paper hover:text-ink'
                  }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={
                    variant === 'bottom'
                      ? `flex items-center justify-center rounded-full px-4 py-1 transition-colors ${
                          isActive ? 'bg-brand-soft text-brand-dark' : ''
                        }`
                      : isActive
                        ? 'text-brand'
                        : 'text-muted'
                  }
                >
                  <Icon name={l.icon} className={variant === 'bottom' ? 'h-5 w-5' : 'h-[18px] w-[18px]'} />
                </span>
                <span className={variant === 'bottom' ? 'text-[11px] leading-tight' : ''}>{l.label}</span>
              </>
            )}
          </NavLink>
        </li>
      ))}
    </ul>
  )
}

/** Herramientas técnicas de demo: ocultas por defecto (solo visibles en modo técnico). */
function DemoTools() {
  const { t } = useI18n()
  const { demoMode } = useServerTime()
  const { techMode, setTechMode } = usePresentation()
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!demoMode || !techMode) return null

  return (
    <div className="fixed bottom-20 right-4 z-40 lg:bottom-6 lg:right-6">
      {open && (
        <div
          role="dialog"
          aria-label={t('demo.tools')}
          className="card mb-3 w-64 p-2.5 shadow-[var(--shadow-lift)]"
        >
          <p className="mb-1.5 px-3 pt-1 text-xs font-semibold uppercase tracking-wider text-muted">
            {t('demo.tools')}
          </p>
          <Link
            to="/demo"
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink transition-colors hover:bg-paper"
          >
            <Icon name="play" className="h-4 w-4 text-brand" /> {t('demo.clock')}
          </Link>
          <Link
            to="/sim/taquillas"
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink transition-colors hover:bg-paper"
          >
            <Icon name="box" className="h-4 w-4 text-brand" /> {t('demo.lockers')}
          </Link>
          <div className="mt-1.5 border-t border-line pt-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                setTechMode(false)
              }}
              className="flex min-h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-xs font-semibold text-muted transition-colors hover:bg-paper hover:text-ink"
            >
              <Icon name="x" className="h-4 w-4" /> {t('demo.clientMode', {}, 'Modo presentación')}
            </button>
          </div>
        </div>
      )}
      <button
        ref={btn}
        type="button"
        aria-label={t('demo.tools')}
        className="btn btn-secondary !min-h-11 !px-4 !text-sm shadow-[var(--shadow-soft)]"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="tool" className="h-4 w-4 text-brand" />
        <span className="hidden sm:inline">{t('demo.tools')}</span>
      </button>
    </div>
  )
}

export function Layout() {
  const { t } = useI18n()
  const { user, points, refreshPoints, logout } = useAuth()
  const { techMode, toggleTechMode } = usePresentation()
  const { demoMode } = useServerTime()
  const nav = useNavigate()
  const online = useOnline()
  const live = useLiveConnected()
  const toast = useToast()

  async function handleLogout() {
    await logout()
    nav('/entrar', { replace: true })
  }

  useLive('notification.created', (d) => {
    const n = d as Notification
    const p = (n.payload ?? {}) as Record<string, unknown>
    const slot = p.slot ?? p.locker_slot ?? ''
    toast(t(`notif.${n.kind}`, { slot }, t('notif.generic')), 'info')
  })
  useLive('order.updated', () => void refreshPoints())

  const items = navFor(user?.role, t)
  const neighbor = !!user && user.role === 'NEIGHBOR'
  const isProducer = user?.role === 'PRODUCER'
  const showTechOverlay = demoMode && techMode
  const pointsPct = points && points.allowance > 0 ? Math.min(100, Math.max(0, (points.left / points.allowance) * 100)) : 0

  return (
    <div data-role={isProducer ? 'producer' : undefined} className="min-h-dvh bg-paper text-ink">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-9 focus:z-50 focus:rounded-full focus:bg-canvas focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-brand-dark focus:shadow-[var(--shadow-soft)]"
      >
        {t('common.skip')}
      </a>

      {/* Franja DEMO sobria y fina */}
      <div
        className={`sticky top-0 z-50 flex h-7 items-center justify-center gap-2 px-3 text-[11px] font-medium tracking-wide lg:fixed lg:inset-x-0 lg:top-0 ${
          isProducer
            ? 'border-b border-line bg-[#040e17] text-ink/90'
            : 'bg-brand-dark text-white/90'
        }`}
        role="note"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-accent-fill" aria-hidden="true" />
        <span>{t('banner.demo')}</span>
        {demoMode && techMode && (
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-accent-fill">
            {t('demo.techModeOn', {}, 'Modo técnico activo')}
          </span>
        )}
      </div>

      {!online && (
        <div
          role="alert"
          className="flex items-center justify-center gap-2 bg-ink px-3 py-2 text-xs font-medium text-white lg:mt-7"
        >
          <Icon name="wifi" className="h-4 w-4" /> {t('offline.banner')}
        </div>
      )}

      {/* Navegación lateral (escritorio) — solo Vecino / Anónimo / Ayuntamiento */}
      {!isProducer && (
        <aside className="fixed inset-y-0 left-0 top-7 z-40 hidden w-60 flex-col gap-6 border-r border-line bg-canvas px-4 py-6 lg:flex">
          <BrandMark />

          {neighbor && points && (
            <Link
              to="/puntos"
              className="block rounded-2xl border border-brand/12 bg-brand-soft/75 p-4 transition-colors hover:bg-brand-soft"
            >
              <p className="text-xs font-semibold text-brand">{t('points.label')}</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-brand-dark tabular-nums">
                {t('points.chip', { n: points.left })}
              </p>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-brand/12" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-brand transition-[width] duration-300"
                  style={{ width: `${pointsPct}%` }}
                />
              </div>
            </Link>
          )}

          <nav aria-label={t('nav.main')} className="flex-1">
            <NavList items={items} variant="side" />
          </nav>

          <div className="space-y-3 border-t border-line pt-4">
            <DemoRoleSwitcher />
            {user && (
              <div className="flex items-center gap-1.5 rounded-2xl border border-line bg-paper/70 p-1.5">
                <Link
                  to="/perfil"
                  className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-canvas"
                >
                  <UserAvatar email={user.email} name={user.display_name} size="sm" />
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold text-ink">{user.display_name}</span>
                    <span className="block truncate text-[11px] font-medium text-muted">
                      {t(`role.${user.role}`, {}, user.role)}
                    </span>
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  aria-label={t('auth.logout')}
                  title={t('auth.logout')}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                >
                  <Icon name="logout" className="h-4 w-4" />
                </button>
              </div>
            )}
            <LangSwitcher />
            {user && (
              <span className="sr-only" aria-live="polite">
                {live ? t('live.on') : t('live.off')}
              </span>
            )}
          </div>
        </aside>
      )}

      <div className={isProducer ? 'flex min-h-dvh flex-col lg:pt-7' : 'flex min-h-dvh flex-col lg:pl-60 lg:pt-7'}>
        {/* Barra superior de mando (escritorio) — solo Productor ("El Otro Lado") */}
        {isProducer && user && (
          <header className="sticky top-7 z-40 hidden border-b border-line bg-canvas/95 backdrop-blur lg:block">
            <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-6 py-3 lg:px-10">
              <BrandMark isProducer />

              <nav aria-label={t('nav.main')} className="flex items-center">
                <ul className="flex items-center gap-1.5">
                  {items.map((l) => (
                    <li key={l.to}>
                      <NavLink
                        to={l.to}
                        end={l.to === '/productor'}
                        className={({ isActive }) =>
                          `inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full px-4 text-sm transition-all ${
                            isActive
                              ? 'bg-brand font-bold text-[#061522] shadow-[0_2px_12px_rgba(245,184,46,0.28)]'
                              : 'font-semibold text-muted hover:bg-paper-2 hover:text-ink'
                          }`
                        }
                      >
                        <Icon name={l.icon} className="h-[18px] w-[18px]" />
                        <span>{l.label}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </nav>

              <div className="flex items-center gap-2.5">
                <DemoRoleSwitcher compact />
                <LangSwitcher compact />
                <Link
                  to="/perfil"
                  className="inline-flex min-h-11 items-center gap-2.5 rounded-full border border-line bg-paper/80 py-1 pl-1.5 pr-3 transition-colors hover:border-brand/40 hover:bg-paper-2"
                >
                  <UserAvatar email={user.email} name={user.display_name} size="sm" />
                  <span className="hidden max-w-28 truncate text-xs font-bold text-ink xl:inline">
                    {user.display_name}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  aria-label={t('auth.logout')}
                  title={t('auth.logout')}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-paper/80 text-muted transition-colors hover:border-danger/40 hover:bg-danger-soft hover:text-danger"
                >
                  <Icon name="logout" className="h-4 w-4" />
                </button>
                <span className="sr-only" aria-live="polite">
                  {live ? t('live.on') : t('live.off')}
                </span>
              </div>
            </div>
          </header>
        )}

        {/* Cabecera móvil */}
        <header className="sticky top-7 z-30 flex items-center justify-between gap-2 border-b border-line bg-canvas/95 px-4 py-2.5 backdrop-blur lg:hidden">
          <BrandMark compact isProducer={isProducer} />
          <div className="flex items-center gap-1.5">
            <div className="hidden sm:block">
              <DemoRoleSwitcher compact />
            </div>
            {neighbor && points && (
              <Link
                to="/puntos"
                className="flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-brand-soft px-3 text-xs font-bold text-brand-dark tabular-nums"
                aria-label={t('points.chipLabel', { n: points.left })}
              >
                <Icon name="star" className="h-3.5 w-3.5 text-brand" />
                {t('points.chip', { n: points.left })}
              </Link>
            )}
            {user && (
              <div className="flex items-center gap-1">
                <Link
                  to="/perfil"
                  aria-label={t('nav.profile')}
                  title={t('nav.profile')}
                  className="inline-flex rounded-full transition-opacity hover:opacity-90"
                >
                  <UserAvatar email={user.email} name={user.display_name} size="sm" />
                </Link>
                {!neighbor && (
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    aria-label={t('auth.logout')}
                    title={t('auth.logout')}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-paper text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                  >
                    <Icon name="logout" className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
            <LangSwitcher compact />
          </div>
        </header>

        <main
          id="main"
          tabIndex={-1}
          className={`mx-auto w-full flex-1 px-4 pt-5 focus:outline-none sm:px-6 lg:px-10 lg:pt-8 ${
            isProducer ? 'max-w-[1320px] text-[1.03rem]' : 'max-w-[1160px]'
          } ${showTechOverlay ? 'pb-36 lg:pb-24' : 'pb-28 lg:pb-12'}`}
        >
          <Outlet />

          <footer
            className={`mt-14 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-xs text-muted ${
              showTechOverlay ? 'pr-16 sm:pr-56' : ''
            }`}
          >
            <p>{t('ui.credits')}</p>
            {demoMode && (
              <button
                type="button"
                onClick={toggleTechMode}
                title="Shift+Alt+D"
                aria-pressed={techMode}
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-muted/85 transition-colors hover:bg-paper-2 hover:text-ink"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${techMode ? 'bg-accent-fill' : 'bg-muted/40'}`}
                  aria-hidden="true"
                />
                <Icon name="sliders" className="h-3.5 w-3.5" />
                <span>
                  {techMode
                    ? t('demo.clientMode', {}, 'Modo presentación')
                    : t('demo.techModeToggle', {}, 'Modo técnico')}
                </span>
              </button>
            )}
          </footer>
        </main>
      </div>

      {/* Barra inferior (móvil) */}
      <nav
        aria-label={t('nav.main')}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-canvas/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <NavList items={items} variant="bottom" />
      </nav>

      <DemoTools />
    </div>
  )
}
