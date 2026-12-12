import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import type { Order, OrderStatus } from '../api/types'
import { Icon } from './Icon'
import { orderTitle } from './OrderBits'
import { useI18n } from '../i18n'
import { money, timeHM } from '../lib/format'

/**
 * Deterministic 4-digit stall deposit code derived from order.id + assigned slot.
 * Returned formatted as "48 21" so stallholders can read and key it in at the locker bay.
 */
export function stallDepositCode(orderId: string, slot?: number | null): string {
  const seed = `${orderId}:${slot ?? 0}:stall-drop`
  let hash = 2166136261
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  const num = 1000 + (Math.abs(hash) % 9000)
  const raw = String(num).padStart(4, '0')
  return `${raw.slice(0, 2)} ${raw.slice(2)}`
}

export function formatSlot(slot?: number | null): string {
  if (!slot) return '--'
  return String(slot).padStart(2, '0')
}

export function isColdSlot(slot?: number | null): boolean {
  return typeof slot === 'number' && slot >= 1 && slot <= 6
}

/** Compact tactile badge showing the assigned locker compartment & deterministic stall PIN. */
export function StallDepositPin({
  orderId,
  slot,
  marketName,
  status,
  compact = false,
}: {
  orderId: string
  slot?: number | null
  marketName?: string | null
  status?: OrderStatus
  compact?: boolean
}) {
  const { t } = useI18n()
  if (!slot) return null

  const pin = stallDepositCode(orderId, slot)
  const deposited = status === 'IN_LOCKER' || status === 'PICKED_UP'
  const cold = isColdSlot(slot)

  const tone = deposited
    ? 'border-[#34d399]/40 bg-[#34d399]/12 text-[#34d399]'
    : 'border-[#f5b82e]/45 bg-[#f5b82e]/14 text-[#f5b82e]'

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-2 rounded-2xl border px-3 py-1.5 font-mono text-xs font-bold tracking-tight tabular ${tone}`}
    >
      <span className="inline-flex items-center gap-1.5">
        <Icon name={deposited ? 'check' : 'lock'} className="h-3.5 w-3.5 shrink-0" />
        <span>
          {t('lockerHandoff.compartmentLabel')} #{formatSlot(slot)}
        </span>
      </span>
      <span className="opacity-45" aria-hidden="true">
        ·
      </span>
      <span className="tracking-[0.08em]">{t('lockerHandoff.pinShort', { pin })}</span>
      {!compact && (
        <>
          <span className="opacity-45" aria-hidden="true">
            ·
          </span>
          <span className="inline-flex items-center gap-1 font-sans text-[11px] font-semibold opacity-90">
            <Icon name={cold ? 'therm' : 'box'} className="h-3 w-3 shrink-0" />
            {cold ? t('lockerHandoff.coldChain') : t('lockerHandoff.ambientZone')}
          </span>
          {marketName && (
            <span className="hidden font-sans text-[11px] font-medium text-muted sm:inline">
              · {marketName}
            </span>
          )}
        </>
      )}
    </div>
  )
}

export interface LockerDepositPanelProps {
  order: Order
  mode?: 'PREPARING' | 'IN_LOCKER'
  onConfirmDeposit: () => Promise<void> | void
  busy?: boolean
  onClose: () => void
  error?: unknown
}

const COLD_SLOTS = [1, 2, 3, 4, 5, 6] as const
const AMBIENT_SLOTS = [7, 8, 9, 10, 11, 12] as const

export function LockerDepositPanel({
  order,
  mode,
  onConfirmDeposit,
  busy = false,
  onClose,
}: LockerDepositPanelProps) {
  const { t, lang } = useI18n()
  const activeMode = mode ?? (order.status === 'IN_LOCKER' ? 'IN_LOCKER' : 'PREPARING')
  const isDeposited = activeMode === 'IN_LOCKER'
  const slot = order.locker?.slot ?? null
  const marketName = order.locker?.market_name ?? ''
  const pin = stallDepositCode(order.id, slot)
  const cold = isColdSlot(slot)
  const slotLabel = formatSlot(slot)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  function renderSlotCell(n: number) {
    const isTarget = slot === n
    const base =
      'relative flex flex-col items-center justify-between rounded-xl border p-2.5 font-mono transition-all duration-300'

    if (isTarget && isDeposited) {
      return (
        <div
          key={n}
          aria-current="true"
          className={`${base} border-[#34d399] bg-[#34d399]/20 text-[#34d399] shadow-[0_0_24px_rgba(52,211,153,0.34)] ring-2 ring-[#34d399]/60`}
        >
          <div className="flex w-full items-center justify-between text-[11px] font-bold">
            <span>#{formatSlot(n)}</span>
            <Icon name="check" className="h-3.5 w-3.5" />
          </div>
          <span className="mt-2 text-[10px] font-sans font-bold uppercase tracking-wider text-[#34d399]">
            {t('lockerHandoff.slotLocked')}
          </span>
        </div>
      )
    }

    if (isTarget) {
      return (
        <div
          key={n}
          aria-current="true"
          className={`${base} border-[#f5b82e] bg-[#f5b82e]/20 text-[#f5b82e] shadow-[0_0_26px_rgba(245,184,46,0.38)] ring-2 ring-[#f5b82e]/65`}
        >
          <div className="flex w-full items-center justify-between text-[11px] font-extrabold">
            <span>#{formatSlot(n)}</span>
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#f5b82e]" aria-hidden="true" />
          </div>
          <span className="mt-2 text-[10px] font-sans font-bold uppercase tracking-wider text-[#f5b82e]">
            {t('lockerHandoff.slotAssigned')}
          </span>
        </div>
      )
    }

    return (
      <div
        key={n}
        className={`${base} border-line bg-[#061522]/75 text-muted/65`}
      >
        <div className="flex w-full items-center justify-between text-[11px] font-semibold">
          <span>#{formatSlot(n)}</span>
          <span className="h-3 w-0.5 rounded-full bg-white/15" aria-hidden="true" />
        </div>
        <span className="mt-2 h-1 w-6 rounded-full bg-white/8" aria-hidden="true" />
      </div>
    )
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#020b14]/80 p-3 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="locker-handoff-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose()
      }}
    >
      <div className="relative max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line bg-canvas p-5 text-ink shadow-[0_24px_80px_rgba(0,0,0,0.65)] sm:p-7">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider ${
                  isDeposited
                    ? 'border-[#34d399]/40 bg-[#34d399]/15 text-[#34d399]'
                    : 'border-[#f5b82e]/40 bg-[#f5b82e]/15 text-[#f5b82e]'
                }`}
              >
                <Icon name={isDeposited ? 'check' : 'lock'} className="h-3.5 w-3.5" />
                {isDeposited ? t('lockerHandoff.titleDeposited') : t('lockerHandoff.titlePreparing')}
              </span>
              <span className="text-xs font-medium text-muted tabular">
                {t('order.pickupUntil', { to: timeHM(order.pickup_until, lang) })}
              </span>
            </div>
            <h2
              id="locker-handoff-title"
              className="truncate font-display text-xl font-extrabold text-brand-dark sm:text-2xl"
            >
              {orderTitle(order)}
            </h2>
            <p className="text-sm font-semibold text-muted tabular">
              {money(order.total_cents ?? 0, lang)}
              {marketName ? ` · ${marketName}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label={t('lockerHandoff.close')}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-line bg-paper text-muted transition-colors hover:border-white/25 hover:text-brand-dark disabled:opacity-40"
          >
            <Icon name="x" className="h-5 w-5" />
          </button>
        </div>

        {/* Compartment & Stall PIN Hero Readout */}
        <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
          <div
            className={`rounded-2xl border p-4 ${
              isDeposited
                ? 'border-[#34d399]/35 bg-[#34d399]/10'
                : 'border-[#f5b82e]/35 bg-[#f5b82e]/10'
            }`}
          >
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
              {t('lockerHandoff.compartmentLabel')}
            </p>
            <div className="mt-1.5 flex items-baseline justify-between gap-2">
              <p
                className={`font-mono text-4xl font-extrabold tracking-tight tabular sm:text-5xl ${
                  isDeposited ? 'text-[#34d399]' : 'text-[#f5b82e]'
                }`}
              >
                #{slotLabel}
              </p>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold ${
                  cold
                    ? 'border-sky-400/35 bg-sky-400/12 text-sky-300'
                    : 'border-amber-300/30 bg-amber-300/10 text-amber-200'
                }`}
              >
                <Icon name={cold ? 'therm' : 'box'} className="h-3.5 w-3.5" />
                {cold ? t('lockerHandoff.coldChain') : t('lockerHandoff.ambientZone')}
              </span>
            </div>
            {marketName && (
              <p className="mt-2 truncate text-xs font-semibold text-ink/85">
                <Icon name="pin" className="mr-1 inline h-3.5 w-3.5 text-muted" />
                {marketName}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-paper p-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
              {t('lockerHandoff.pinLabel')}
            </p>
            <p
              className="mt-1.5 font-mono text-4xl font-extrabold tracking-[0.2em] text-brand-dark tabular sm:text-5xl"
              aria-label={t('order.codeAria', { code: pin })}
            >
              {pin}
            </p>
            <p className="mt-2 text-xs font-medium text-muted">
              {t('lockerHandoff.bayTitle')}
            </p>
          </div>
        </div>

        {/* 12-Compartment Locker Bay Schematic */}
        <div className="mt-5 space-y-4 rounded-2xl border border-line bg-paper/90 p-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-sky-300">
              <span className="inline-flex items-center gap-1.5">
                <Icon name="therm" className="h-3.5 w-3.5" />
                {t('lockerHandoff.zoneColdTitle')}
              </span>
              <span className="font-mono text-[11px] text-muted">01–06</span>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {COLD_SLOTS.map(renderSlotCell)}
            </div>
          </div>

          <div className="space-y-2 border-t border-line pt-3.5">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-amber-200/90">
              <span className="inline-flex items-center gap-1.5">
                <Icon name="box" className="h-3.5 w-3.5" />
                {t('lockerHandoff.zoneAmbientTitle')}
              </span>
              <span className="font-mono text-[11px] text-muted">07–12</span>
            </div>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {AMBIENT_SLOTS.map(renderSlotCell)}
            </div>
          </div>
        </div>

        {/* State-specific footer: 3-step guide + Confirm CTA vs Confirmed Emerald state */}
        {isDeposited ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-start gap-3.5 rounded-2xl border border-[#34d399]/40 bg-[#34d399]/12 p-4 text-[#34d399]">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#34d399]/20">
                <Icon name="check" className="h-6 w-6" />
              </span>
              <div className="space-y-0.5">
                <p className="font-display text-base font-extrabold text-[#34d399]">
                  {t('lockerHandoff.confirmedTitle')}
                </p>
                <p className="text-sm text-ink/85">{t('lockerHandoff.confirmedSub')}</p>
              </div>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                to="/sim/taquillas"
                onClick={onClose}
                className="btn !min-h-13 flex-1 border border-[#34d399]/45 bg-[#34d399]/15 text-[#34d399] hover:bg-[#34d399]/25"
              >
                <Icon name="lock" className="h-5 w-5" />
                {t('lockerHandoff.viewLiveLocker')}
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="btn !min-h-13 flex-1 bg-[#f5b82e] font-extrabold text-[#061522] hover:bg-[#ffc745]"
              >
                {t('lockerHandoff.done')}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <ol className="grid gap-2 rounded-2xl border border-line bg-paper/70 p-3.5 text-xs font-medium text-ink/90 sm:grid-cols-3 sm:gap-3">
              <li className="rounded-xl bg-canvas/80 p-2.5 leading-snug">
                {t('lockerHandoff.step1')}
              </li>
              <li className="rounded-xl bg-canvas/80 p-2.5 leading-snug">
                {t('lockerHandoff.step2', { n: slotLabel })}
              </li>
              <li className="rounded-xl bg-canvas/80 p-2.5 leading-snug">
                {t('lockerHandoff.step3')}
              </li>
            </ol>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                disabled={busy}
                onClick={() => void onConfirmDeposit()}
                className="btn !min-h-14 flex-1 bg-[#f5b82e] px-6 text-base font-extrabold text-[#061522] shadow-[0_8px_28px_rgba(245,184,46,0.32)] hover:bg-[#ffc745] disabled:opacity-50"
              >
                <Icon name="check" className="h-5 w-5" />
                {busy
                  ? t('lockerHandoff.confirming')
                  : slot
                    ? t('lockerHandoff.confirmBtn', { n: slotLabel })
                    : t('lockerHandoff.confirmBtnFallback')}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="btn !min-h-14 border border-line bg-paper px-5 text-sm font-semibold text-ink hover:border-white/25"
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
