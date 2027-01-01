import type { ReactNode } from 'react'
import { AlertTriangle, X, type LucideIcon } from 'lucide-react'

// The pieces every list screen is built from. They live here instead of inside
// one page so Clients, Employees, Users and the screens still to come all look
// the same and only have to be corrected in one place.

export type Tone = 'brand' | 'success' | 'error' | 'warn' | 'info' | 'purple'

export type Toast = { text: string; tone: 'success' | 'warn' | 'error' }

export const inputClass =
  'w-full rounded-[10px] border border-line-strong bg-card px-3 py-2 text-sm text-ink outline-none transition placeholder:text-subtle focus:border-brand focus:ring-4 focus:ring-brand/10'

export const initial = (name: string) => (name || 'U').charAt(0).toUpperCase()

// Pakistani mobile numbers read as 0300 1234567. Anything else is left exactly
// as it was typed, so a landline or a foreign number is not mangled.
export const formatPhone = (phone: string | null) => {
  if (!phone) return ''
  const digits = phone.replace(/\D/g, '')
  return digits.length === 11 && digits.startsWith('0')
    ? `${digits.slice(0, 4)} ${digits.slice(4)}`
    : phone
}

const iconTone: Record<Tone, string> = {
  brand: 'bg-brand-soft text-brand',
  success: 'bg-success/12 text-success',
  error: 'bg-error/10 text-error',
  warn: 'bg-warning/12 text-warning',
  info: 'bg-info/12 text-info',
  purple: 'bg-purple/10 text-purple',
}

// The API sends times in UTC. They are shown in the reader's own timezone,
// which for this team is Pakistan time.
export const formatDateTime = (value: string | null) => {
  if (!value) return ''
  const when = new Date(value)
  if (Number.isNaN(when.getTime())) return value

  return when.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

// ---------------------------------------------------------------- money
// Amounts here are read in lakhs and crores, not millions.

export const asDate = (value: string | null) =>
  value
    ? new Date(value + 'T00:00:00').toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : ''

export const dateRange = (from: string | null, to: string | null) => {
  if (!from && !to) return 'No dates set'
  if (from && to) return `${asDate(from)} \u2192 ${asDate(to)}`
  return from ? `From ${asDate(from)}` : `Due ${asDate(to)}`
}

export const moneyShort = (amount: number) => {
  if (amount >= 10_000_000) return `Rs. ${(amount / 10_000_000).toFixed(2)} Cr`
  if (amount >= 100_000) return `Rs. ${(amount / 100_000).toFixed(2)} Lac`
  return `Rs. ${amount.toLocaleString('en-IN')}`
}

// en-IN, not en-PK: it groups by lakh and crore the way these figures are
// written here, so 30 million reads as 3,00,00,000 rather than 30,000,000.
export const moneyFull = (amount: number) => `Rs. ${amount.toLocaleString('en-IN')}`

// Spelled out the way the amount would be said, so a long row of digits can
// be checked at a glance.
export const amountInWords = (amount: number) => {
  const crore = Math.floor(amount / 10_000_000)
  const lakh = Math.floor((amount % 10_000_000) / 100_000)
  const thousand = Math.floor((amount % 100_000) / 1000)

  const parts: string[] = []
  if (crore) parts.push(`${crore} Crore`)
  if (lakh) parts.push(`${lakh} Lakh`)
  if (thousand) parts.push(`${thousand} Thousand`)

  return parts.length === 0 ? '' : `${parts.join(' ')} Rupees`
}

// ---------------------------------------------------------------- counters

export type StatCard<K extends string> = {
  key: K
  label: string
  value: number
  Icon: LucideIcon
  tone: Tone
}

// The three counters at the top of a list. Each one is also the status filter,
// which is why they are buttons rather than plain cards.
export function StatCards<K extends string>({
  cards,
  active,
  onPick,
  loading,
  extra,
}: {
  cards: StatCard<K>[]
  active: K
  onPick: (key: K) => void
  loading?: boolean
  // A last cell that is only read, never filtered by - a total that does
  // not describe a subset of the list, such as a budget.
  extra?: ReactNode
}) {
  return (
    <div
      className={[
        'mb-[22px] grid gap-2.5 sm:gap-[18px]',
        extra ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-3',
      ].join(' ')}
    >
      {cards.map(({ key, label, value, Icon, tone }) => (
        <button
          key={key}
          onClick={() => onPick(key)}
          className={[
            'flex flex-col items-center gap-2 rounded-card border-2 p-3.5 text-center transition',
            'sm:flex-row sm:gap-4 sm:px-6 sm:py-5 sm:text-left',
            'hover:-translate-y-0.5 hover:shadow-md',
            active === key ? 'border-brand bg-brand-soft' : 'border-line bg-card',
          ].join(' ')}
        >
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] sm:h-[52px] sm:w-[52px] sm:rounded-card ${iconTone[tone]}`}
          >
            <Icon className="h-[18px] w-[18px] sm:h-6 sm:w-6" />
          </span>
          <span>
            <span className="block font-heading text-[22px] leading-none font-extrabold text-ink sm:text-[28px]">
              {loading ? '' : value}
            </span>
            <span className="mt-0.5 block text-xs text-muted sm:mt-1 sm:text-[13.5px]">
              {label}
            </span>
          </span>
        </button>
      ))}
      {extra}
    </div>
  )
}

// ---------------------------------------------------------------- states

export function EmptyState({
  Icon,
  title,
  text,
}: {
  Icon: LucideIcon
  title: string
  text: string
}) {
  return (
    <div className="flex flex-col items-center justify-center px-5 py-[70px] text-center">
      <span className="mb-[18px] flex h-[72px] w-[72px] items-center justify-center rounded-card bg-page text-subtle">
        <Icon size={34} strokeWidth={1.5} />
      </span>
      <h3 className="mb-1.5 text-lg text-ink">{title}</h3>
      <p className="text-sm text-muted">{text}</p>
    </div>
  )
}

// ---------------------------------------------------------------- overlays

export function Overlay({
  onClose,
  children,
}: {
  onClose: () => void
  children: ReactNode
}) {
  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/50 p-5"
    >
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[460px]">
        {children}
      </div>
    </div>
  )
}

export function CloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label="Close"
      className="absolute top-[18px] right-[18px] flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-page text-muted transition hover:bg-hover"
    >
      <X size={20} strokeWidth={2.5} />
    </button>
  )
}

// A delete that cannot be undone is always confirmed on its own screen, never
// with the browser's confirm box.
export function ConfirmDelete({
  question,
  name,
  note,
  busy,
  onCancel,
  onConfirm,
}: {
  question: string
  name: string
  note: string
  busy?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <Overlay onClose={onCancel}>
      <div className="w-full max-w-[400px] rounded-card bg-card px-7 py-8 text-center">
        <span className="mx-auto mb-[18px] flex h-16 w-16 items-center justify-center rounded-full bg-error/10 text-error">
          <AlertTriangle size={30} />
        </span>
        <h3 className="mb-2.5 font-heading text-[19px] font-bold text-ink">{question}</h3>
        <p className="mb-6 text-sm leading-relaxed text-muted">
          <strong className="text-ink">{name}</strong> {note}
        </p>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 rounded-[10px] bg-page py-3 text-[14.5px] font-semibold text-muted transition hover:bg-hover"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            className="flex-1 rounded-[10px] bg-error py-3 text-[14.5px] font-semibold text-white transition hover:brightness-90 disabled:opacity-60"
          >
            {busy ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </Overlay>
  )
}

// ---------------------------------------------------------------- bits

export function Badge({
  children,
  tone,
  gold,
}: {
  children: ReactNode
  tone?: 'success' | 'error' | 'warn' | 'info' | 'purple'
  gold?: boolean
}) {
  const base = 'rounded-full px-3 py-[3px] text-[11px] font-bold tracking-[0.4px] uppercase'

  if (gold) return <span className={`${base} acc-badge-gold`}>{children}</span>

  const tones = {
    success: 'bg-success/12 text-success-strong',
    error: 'bg-error/10 text-error',
    warn: 'bg-warning/12 text-warning-strong',
    info: 'bg-info/12 text-info-strong',
    purple: 'bg-purple/10 text-purple',
    default: 'bg-brand-soft text-brand',
  }

  return <span className={`${base} ${tones[tone ?? 'default']}`}>{children}</span>
}

export function InfoRow({
  icon,
  align = 'center',
  children,
}: {
  icon: ReactNode
  // Cards built around an avatar centre their rows; cards that lead with a
  // title read better left aligned.
  align?: 'center' | 'left'
  children: ReactNode
}) {
  return (
    <div
      className={[
        'flex items-center gap-2 text-[13px] break-words text-muted',
        align === 'center' ? 'justify-center text-center' : 'justify-start text-left',
      ].join(' ')}
    >
      <span className="shrink-0 text-brand">{icon}</span>
      {children}
    </div>
  )
}

export function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-[3px] border-b border-line py-[11px] last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
      <span className="shrink-0 text-xs font-semibold tracking-[0.5px] text-muted uppercase">
        {label}
      </span>
      <strong className="text-sm font-medium break-all text-ink sm:text-right">{children}</strong>
    </div>
  )
}

// Small label + field wrapper so the forms stay readable.
export function Field({
  label,
  required,
  children,
}: {
  label: string
  required?: boolean
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink">
        {label}
        {required && <span className="text-brand"> *</span>}
      </span>
      {children}
    </label>
  )
}

export function ToastBox({ toast }: { toast: Toast }) {
  return (
    <div
      className={[
        'fixed right-6 bottom-6 z-[2000] rounded-[10px] px-[22px] py-3.5 text-sm font-semibold text-white shadow-lg',
        toast.tone === 'success' ? 'bg-success' : toast.tone === 'warn' ? 'bg-muted' : 'bg-error',
      ].join(' ')}
    >
      {toast.text}
    </div>
  )
}
