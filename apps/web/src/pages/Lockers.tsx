import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { SimCompartment, SimLocker } from '../api/types'
import { Badge, ErrorBox, Notice, PageTitle, Spinner } from '../components/ui'
import { Icon, type IconName } from '../components/Icon'
import { useI18n } from '../i18n'
import { useAsync } from '../lib/hooks'
import { usePresentation } from '../state/presentation'

const ST: Record<SimCompartment['status'], { icon: IconName; tone: 'ok' | 'info' | 'warn' | 'bad' }> = {
  FREE: { icon: 'check', tone: 'ok' },
  RESERVED: { icon: 'clock', tone: 'warn' },
  OCCUPIED: { icon: 'lock', tone: 'info' },
  OUT_OF_SERVICE: { icon: 'x', tone: 'bad' },
}

function Compartment({
  l,
  c,
  techMode,
  onDone,
}: {
  l: SimLocker
  c: SimCompartment
  techMode: boolean
  onDone: () => void
}) {
  const { t } = useI18n()
  const [temp, setTemp] = useState(c.celsius ?? 4)
  const [err, setErr] = useState<unknown>(null)
  useEffect(() => setTemp(c.celsius ?? 4), [c.celsius])

  async function act(action: string, body?: { code?: string; celsius?: number }) {
    setErr(null)
    try {
      await api.simLockerAction(l.id, c.slot, action, body)
    } catch (e) {
      setErr(e)
    } finally {
      onDone()
    }
  }

  const s = ST[c.status]
  const isCold = c.zone === 'REFRIGERATED'
  const hot = isCold && c.celsius != null && c.celsius > 8

  return (
    <li className="card flex flex-col justify-between gap-3.5 p-4">
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-brand-dark">
              {t('lock.slot', { n: c.slot })}
            </h3>
            <p className="text-xs font-medium text-muted">
              {c.size} · {c.zone === 'REFRIGERATED' ? t('offer.lockerCold') : t('offer.lockerAmbient')}
            </p>
          </div>
          <Badge icon={s.icon} tone={s.tone}>
            {t(`lock.status.${c.status}`)}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-paper px-2.5 py-1 text-xs font-semibold text-ink">
            <Icon name={c.door === 'OPEN' ? 'x' : 'lock'} className="h-3.5 w-3.5 text-muted" />
            {c.door === 'OPEN' ? t('lock.open') : t('lock.closed')}
          </span>
          {c.celsius != null && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold tabular ${
                hot
                  ? 'bg-danger-soft text-danger'
                  : isCold
                    ? 'bg-brand-soft text-brand-dark'
                    : 'bg-paper text-muted'
              }`}
            >
              <Icon name="therm" className="h-3.5 w-3.5" />
              {c.celsius.toFixed(1)} °C{hot ? ` · ${t('lock.tooHot')}` : ''}
            </span>
          )}
        </div>
      </div>

      {!!err && <ErrorBox error={err} />}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-secondary !min-h-10 flex-1 !px-3 text-xs"
          onClick={() => act('open_door')}
        >
          {t('lock.openBtn')}
        </button>
        <button
          type="button"
          className="btn btn-secondary !min-h-10 flex-1 !px-3 text-xs"
          onClick={() => act('close_door')}
        >
          {t('lock.close')}
        </button>
      </div>

      {techMode && (
        <div className="space-y-2.5 rounded-2xl border border-dashed border-line bg-paper/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.06em] text-muted">
              <Icon name="tool" className="h-3.5 w-3.5" /> {t('lock.techSim')}
            </span>
            <button
              type="button"
              className="btn btn-danger !min-h-8 !px-3 text-xs"
              onClick={() => act('fail')}
            >
              {t('lock.fail')}
            </button>
          </div>
          <label className="block space-y-1 text-xs font-semibold text-ink tabular">
            <div className="flex items-center justify-between">
              <span>{t('lock.temp')}</span>
              <span className={hot ? 'text-danger' : 'text-brand-dark'}>{temp.toFixed(1)} °C</span>
            </div>
            <input
              type="range"
              min={0}
              max={20}
              step={0.5}
              value={temp}
              className="h-8 w-full accent-brand"
              onChange={(e) => setTemp(Number(e.target.value))}
              onPointerUp={() => act('set_temperature', { celsius: temp })}
              onKeyUp={() => act('set_temperature', { celsius: temp })}
            />
          </label>
        </div>
      )}
    </li>
  )
}

function Keypad({ l, c, onDone }: { l: SimLocker; c: SimCompartment[]; onDone: () => void }) {
  const { t } = useI18n()
  const [code, setCode] = useState('')
  const [slot, setSlot] = useState(c.find((x) => x.status === 'OCCUPIED')?.slot ?? c[0]?.slot ?? 1)
  const [res, setRes] = useState<{ ok: boolean; err?: unknown } | null>(null)

  async function enter() {
    try {
      await api.simLockerAction(l.id, slot, 'enter_code', { code })
      setRes({ ok: true })
      setCode('')
      onDone()
    } catch (e) {
      setRes({ ok: false, err: e })
    }
  }

  return (
    <div className="card space-y-4 p-5 lg:sticky lg:top-6">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold text-brand-dark">{t('lock.keypad')}</h3>
        <Icon name="lock" className="h-5 w-5 text-brand" />
      </div>

      <label className="block">
        <span className="label">{t('lock.slotSel')}</span>
        <select
          className="input tabular"
          value={slot}
          onChange={(e) => setSlot(Number(e.target.value))}
        >
          {c.map((x) => (
            <option key={x.slot} value={x.slot}>
              {t('lock.slot', { n: x.slot })} · {t(`lock.status.${x.status}`)}
            </option>
          ))}
        </select>
      </label>

      <output
        className="flex min-h-16 items-center justify-end rounded-2xl bg-brand-dark px-4 py-3 font-mono text-3xl font-bold tracking-[0.22em] text-white tabular"
        aria-label={t('lock.codeLabel')}
      >
        {code || '••••••'}
      </output>

      <div className="grid grid-cols-3 gap-2.5">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'].map((k) => {
          const isOk = k === 'OK'
          const isClear = k === 'C'
          return (
            <button
              key={k}
              type="button"
              className={`btn !min-h-14 text-lg font-bold tabular ${
                isOk ? 'btn-primary' : isClear ? 'btn-ghost border border-line' : 'btn-secondary'
              }`}
              onClick={() =>
                isClear ? setCode('') : isOk ? enter() : setCode((x) => (x + k).slice(0, 12))
              }
            >
              {k}
            </button>
          )
        })}
      </div>

      {res?.ok && <Notice icon="check">{t('lock.codeOk')}</Notice>}
      {res && !res.ok && <ErrorBox error={res.err} />}
    </div>
  )
}

export function LockersPage() {
  const { t } = useI18n()
  const { techMode } = usePresentation()
  const res = useAsync(() => api.simLockers(), [])
  const { reload } = res

  useEffect(() => {
    const i = window.setInterval(reload, 4000)
    return () => window.clearInterval(i)
  }, [reload])

  return (
    <div className="space-y-8">
      <PageTitle sub={t('lock.sub')}>{t('lock.title')}</PageTitle>
      {res.loading && <Spinner />}
      {!!res.error && <ErrorBox error={res.error} onRetry={res.reload} />}
      {res.data?.items.map((l) => (
        <section key={l.id} className="space-y-4" aria-label={l.device_id}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-display text-xl font-bold text-brand-dark">{l.device_id}</h2>
              <Badge icon="wifi" tone={l.online === false ? 'bad' : 'ok'}>
                {l.online === false ? t('lock.offline') : t('lock.online')}
              </Badge>
            </div>
            {techMode && (
              <div className="flex items-center gap-2 rounded-full border border-dashed border-line bg-canvas px-3 py-1">
                <span className="text-xs font-semibold text-muted">{t('lock.techSim')}</span>
                <button
                  type="button"
                  className="btn btn-secondary !min-h-9 !px-3.5 text-xs"
                  onClick={() => api.simLockerNetwork(l.id, l.online === false).finally(reload)}
                >
                  {l.online === false ? t('lock.restore') : t('lock.cut')}
                </button>
              </div>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr] lg:items-start">
            <ul className="grid gap-3.5 sm:grid-cols-2">
              {l.compartments.map((c) => (
                <Compartment key={c.slot} l={l} c={c} techMode={techMode} onDone={reload} />
              ))}
            </ul>
            <Keypad l={l} c={l.compartments} onDone={reload} />
          </div>
        </section>
      ))}
    </div>
  )
}
