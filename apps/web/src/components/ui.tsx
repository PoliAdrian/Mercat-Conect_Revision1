import type { ReactNode, ButtonHTMLAttributes } from 'react'
import { Icon, type IconName } from './Icon'
import { useI18n } from '../i18n'
import { errorText } from '../lib/hooks'

export function Spinner() {
  const { t } = useI18n()
  return (
    <div role="status" className="flex items-center justify-center gap-2.5 p-8 text-sm font-medium text-muted">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand/20 border-t-brand" aria-hidden="true" />
      <span>{t('common.loading')}</span>
    </div>
  )
}

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useI18n()
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3.5 text-sm text-danger"
    >
      <Icon name="alert" className="h-5 w-5 shrink-0" />
      <span className="flex-1 font-medium">{errorText(t, error)}</span>
      {onRetry && (
        <button type="button" className="btn btn-secondary !min-h-10 !px-4 !text-sm" onClick={onRetry}>
          {t('common.retry')}
        </button>
      )}
    </div>
  )
}

export function Notice({
  icon = 'info',
  tone = 'info',
  children,
}: {
  icon?: IconName
  tone?: 'info' | 'warn' | 'bad'
  children: ReactNode
}) {
  const cls =
    tone === 'bad'
      ? 'border-danger/25 bg-danger-soft text-danger'
      : tone === 'warn'
        ? 'border-accent/25 bg-accent-soft text-accent'
        : 'border-brand/15 bg-brand-soft text-brand-dark'
  return (
    <div className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm leading-relaxed ${cls}`}>
      <Icon name={icon} className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="font-medium">{children}</div>
    </div>
  )
}

/** Insignia: el estado nunca se comunica solo por color (icono + texto). */
export function Badge({
  children,
  icon,
  tone = 'info',
  className = '',
}: {
  children: ReactNode
  icon?: IconName
  tone?: 'info' | 'warn' | 'bad' | 'ok'
  className?: string
}) {
  const cls =
    tone === 'warn'
      ? 'bg-accent-soft text-accent border-accent/20'
      : tone === 'bad'
        ? 'bg-danger-soft text-danger border-danger/20'
        : tone === 'ok'
          ? 'bg-ok-soft text-ok border-ok/20'
          : 'bg-paper text-ink border-line'
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5 ${cls} ${className}`}
    >
      {icon && <Icon name={icon} className="h-3.5 w-3.5 shrink-0" />}
      {children}
    </span>
  )
}

export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="font-display text-2xl font-extrabold tracking-tight text-brand-dark sm:text-3xl">{children}</h1>
      {sub && <p className="mt-1 text-sm text-muted sm:text-base">{sub}</p>}
    </div>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-muted">{hint}</span>}
    </label>
  )
}

/** Botón con variantes del sistema de diseño (píldora con área táctil cómoda). */
export function Button({
  variant = 'primary',
  icon,
  children,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger'
  icon?: IconName
}) {
  const v =
    variant === 'accent'
      ? 'btn-accent'
      : variant === 'secondary'
        ? 'btn-secondary'
        : variant === 'ghost'
          ? 'btn-ghost'
          : variant === 'danger'
            ? 'btn-danger'
            : 'btn-primary'
  return (
    <button className={`btn ${v} ${className}`} {...rest}>
      {icon && <Icon name={icon} className="h-4 w-4 shrink-0" />}
      {children}
    </button>
  )
}

/** Esqueleto de carga con la forma de una tarjeta de oferta. */
export function Skeleton({ count = 4, compact = false }: { count?: number; compact?: boolean }) {
  const { t } = useI18n()
  return (
    <div
      role="status"
      aria-label={t('common.loading')}
      className={compact ? 'flex gap-4 overflow-hidden' : 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'}
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`card overflow-hidden ${compact ? 'w-[272px] shrink-0' : ''}`} aria-hidden="true">
          <div className={`skeleton rounded-none ${compact ? 'h-40' : 'h-44'}`} />
          <div className="space-y-3 p-4">
            <div className="skeleton h-3.5 w-2/5" />
            <div className="skeleton h-5 w-4/5" />
            <div className="skeleton h-7 w-1/3" />
            <div className="skeleton h-3.5 w-3/4" />
          </div>
        </div>
      ))}
    </div>
  )
}

/** Estado vacío amable: icono, explicación y, si se pasa, una acción. */
export function EmptyState({
  icon = 'basket',
  title,
  children,
  action,
}: {
  icon?: IconName
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">
        <Icon name={icon} className="h-7 w-7" />
      </span>
      <h3 className="font-display text-lg font-bold text-brand-dark">{title}</h3>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  )
}

/** Cifra destacada (KPI) con etiqueta y tono opcional. */
export function Stat({
  label,
  value,
  hint,
  icon,
  tone = 'brand',
  className = '',
}: {
  label: string
  value: ReactNode
  hint?: ReactNode
  icon?: IconName
  tone?: 'brand' | 'accent' | 'ink' | 'ok'
  className?: string
}) {
  const color =
    tone === 'accent'
      ? 'text-accent'
      : tone === 'ink'
        ? 'text-ink'
        : tone === 'ok'
          ? 'text-ok'
          : 'text-brand-dark'
  return (
    <div className={`card flex flex-col justify-between gap-2 p-5 ${className}`}>
      <div className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wider text-muted">
        <span>{label}</span>
        {icon && (
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-paper text-brand">
            <Icon name={icon} className="h-4 w-4" />
          </span>
        )}
      </div>
      <p className={`font-display text-3xl font-extrabold tabular-nums tracking-tight ${color}`}>{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  )
}
