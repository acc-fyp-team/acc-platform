import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AlertTriangle, ChevronLeft, Layers, Lock, Wallet, X } from 'lucide-react'
import AppLayout from '../components/AppLayout'
import { ToastBox, formatDateTime, moneyFull, type Toast } from '../components/ListUI'
import { api, errorMessage } from '../lib/api'

type Material = {
  materialID: number
  name: string
  category: string
  unit: string
  currentStock: number
  lastRate: number
}

type Movement = {
  transactionID: number
  type: string
  quantity: number
  rate: number
  amount: number
  projectID: number | null
  projectName: string | null
  phaseID: number | null
  supplierName: string | null
  note: string | null
  isCancelled: boolean
  recordedByName: string
  createdAt: string
}

type Tab = 'All' | 'Restock' | 'Issue'

const qty = (value: number) =>
  value === Math.floor(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, '')

export default function MaterialHistoryPage() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [material, setMaterial] = useState<Material | null>(null)
  const [movements, setMovements] = useState<Movement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [tab, setTab] = useState<Tab>('All')
  const [confirmCancel, setConfirmCancel] = useState<Movement | null>(null)
  const [busy, setBusy] = useState(false)

  const [toast, setToast] = useState<Toast | null>(null)
  const showToast = (text: string, tone: Toast['tone'] = 'success') => setToast({ text, tone })

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(timer)
  }, [toast])

  function load() {
    setLoading(true)
    Promise.all([
      api.get<Material>(`/api/materials/${id}`),
      api.get<Movement[]>(`/api/materials/${id}/history`),
    ])
      .then(([one, history]) => {
        setMaterial(one.data)
        setMovements(history.data)
        setError(null)
      })
      .catch((err) => setError(errorMessage(err, 'Could not load this material.')))
      .finally(() => setLoading(false))
  }

  useEffect(load, [id])

  const stats = useMemo(() => {
    // Cancelled movements count for nothing here either, so the totals match
    // the stock figure on the card.
    const live = movements.filter((m) => !m.isCancelled)

    return {
      in: live.filter((m) => m.type === 'Restock').reduce((s, m) => s + m.quantity, 0),
      out: live.filter((m) => m.type === 'Issue').reduce((s, m) => s + m.quantity, 0),
      cost: live.filter((m) => m.type === 'Restock').reduce((s, m) => s + m.amount, 0),
      count: live.length,
    }
  }, [movements])

  const counts = useMemo(
    () => ({
      All: movements.length,
      Restock: movements.filter((m) => m.type === 'Restock').length,
      Issue: movements.filter((m) => m.type === 'Issue').length,
    }),
    [movements],
  )

  const shown = useMemo(
    () => (tab === 'All' ? movements : movements.filter((m) => m.type === tab)),
    [movements, tab],
  )

  async function cancelMovement(movement: Movement) {
    if (busy) return
    setBusy(true)
    try {
      await api.post(`/api/materials/transactions/${movement.transactionID}/cancel`)
      showToast('Movement cancelled.', 'warn')
      setConfirmCancel(null)
      load()
    } catch (err) {
      showToast(errorMessage(err, 'Could not cancel the movement.'), 'error')
      setConfirmCancel(null)
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <AppLayout title="Stock history">
        <p className="py-16 text-center text-muted">Loading...</p>
      </AppLayout>
    )
  }

  if (error || !material) {
    return (
      <AppLayout title="Stock history">
        <button
          onClick={() => navigate('/materials')}
          className="mb-4 flex items-center gap-1 text-[15px] font-medium text-muted transition hover:text-ink"
        >
          <ChevronLeft size={18} />
          Back to Materials
        </button>
        <div className="rounded-[10px] bg-error/10 px-4 py-3.5 text-sm text-error">
          {error ?? 'Material not found.'}
        </div>
      </AppLayout>
    )
  }

  const unit = material.unit

  const statCells = [
    {
      key: 'in',
      mark: '+',
      tone: 'bg-success/12 text-success-strong',
      value: `${qty(stats.in)} ${unit}`,
      label: 'Stock In',
      sub: 'Everything taken in',
    },
    {
      key: 'out',
      mark: '\u2212',
      tone: 'bg-error/10 text-error',
      value: `${qty(stats.out)} ${unit}`,
      label: 'Stock Out',
      sub: 'Everything issued to projects',
    },
    {
      key: 'cost',
      icon: <Wallet size={22} />,
      tone: 'bg-purple/10 text-purple',
      value: moneyFull(stats.cost),
      label: 'Total Cost',
      sub: 'What this material has cost',
    },
    {
      key: 'count',
      icon: <Layers size={22} />,
      tone: 'bg-info/12 text-info-strong',
      value: String(stats.count),
      label: 'Movements',
      sub: 'Cancelled ones not counted',
    },
  ]

  return (
    <AppLayout title={`${material.name} - stock history`}>
      <button
        onClick={() => navigate('/materials')}
        className="mb-4 flex items-center gap-1 py-1.5 text-[15px] font-medium text-muted transition hover:text-ink"
      >
        <ChevronLeft size={18} />
        Back to Materials
      </button>

      {/* Banner */}
      <div className="mb-[18px] rounded-card bg-[linear-gradient(120deg,#1a1d21_0%,#2a211c_100%)] p-5 sm:px-8 sm:py-7">
        <h2 className="mb-2 font-heading text-[22px] font-bold text-white sm:text-[28px]">
          {material.name}
        </h2>
        <div className="text-sm text-[#c6cbd2]">
          {material.category} &middot; In stock:{' '}
          <strong className="font-semibold text-white">
            {qty(material.currentStock)} {unit}
          </strong>
          {material.lastRate > 0 && (
            <>
              {' '}&middot; Last rate:{' '}
              <span className="font-semibold text-brand-light">
                {moneyFull(material.lastRate)} / {unit}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Totals */}
      <div className="mb-[18px] grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {statCells.map((cell) => (
          <div
            key={cell.key}
            className="flex items-start gap-3.5 rounded-card border border-line bg-card p-5"
          >
            <span
              className={`flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-[10px] text-[22px] font-bold ${cell.tone}`}
            >
              {cell.icon ?? cell.mark}
            </span>
            <span className="min-w-0">
              <span className="block font-heading text-[22px] leading-tight font-extrabold break-words text-ink">
                {cell.value}
              </span>
              <span className="mt-1 block text-[13px] text-muted">{cell.label}</span>
              <span className="mt-[3px] block text-xs text-muted">{cell.sub}</span>
            </span>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="mb-[18px] flex gap-[22px] border-b border-line">
        {(['All', 'Restock', 'Issue'] as Tab[]).map((key) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={[
              '-mb-px inline-flex items-center gap-2 border-b-2 px-0.5 py-3 text-[15px] font-semibold transition',
              tab === key
                ? 'border-brand text-brand'
                : 'border-transparent text-muted hover:text-ink',
            ].join(' ')}
          >
            {key}
            <span className="rounded-full bg-brand-soft px-2 py-px text-xs text-brand">
              {counts[key]}
            </span>
          </button>
        ))}
      </div>

      {/* Movements */}
      {shown.length === 0 ? (
        <div className="px-5 py-[60px] text-center text-muted">
          {movements.length === 0
            ? 'No stock has moved yet.'
            : `No ${tab.toLowerCase()} movements.`}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {shown.map((m) => {
            const isIssue = m.type === 'Issue'

            return (
              <div
                key={m.transactionID}
                className={[
                  'flex items-start gap-3.5 rounded-[10px] border border-l-4 border-line bg-card p-4',
                  isIssue ? 'border-l-error' : 'border-l-success',
                  m.isCancelled ? 'border-l-line-strong' : '',
                ].join(' ')}
              >
                <span
                  className={[
                    'flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-xl font-bold',
                    m.isCancelled
                      ? 'bg-hover text-muted'
                      : isIssue
                        ? 'bg-error/10 text-error'
                        : 'bg-success/12 text-success-strong',
                  ].join(' ')}
                >
                  {isIssue ? '\u2212' : '+'}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="text-[15px] font-bold text-ink">
                    {isIssue ? 'Issued' : 'Taken in'} {qty(m.quantity)} {unit}
                    {m.isCancelled && (
                      <span className="ml-2 rounded-full bg-hover px-2 py-0.5 align-middle text-[10px] font-bold tracking-[0.3px] text-muted">
                        CANCELLED
                      </span>
                    )}
                  </div>

                  <div className="mt-[3px] text-[13px] text-muted">
                    {isIssue ? (
                      <>
                        To <strong className="font-semibold text-ink">{m.projectName ?? 'a project'}</strong>
                      </>
                    ) : (
                      <>
                        At <strong className="font-semibold text-ink">{moneyFull(m.rate)}</strong> / {unit}
                        {m.supplierName && (
                          <>
                            {' '}from{' '}
                            <strong className="font-semibold text-ink">{m.supplierName}</strong>
                          </>
                        )}
                      </>
                    )}
                    {' '}&middot; by <strong className="font-semibold text-ink">{m.recordedByName}</strong>
                  </div>

                  {m.note && <div className="mt-1 text-[13px] text-muted italic">{m.note}</div>}

                  <div className="mt-1.5 text-xs text-muted">{formatDateTime(m.createdAt)}</div>
                </div>

                <div
                  className={[
                    'shrink-0 font-heading text-[15px] font-bold',
                    m.isCancelled ? 'text-muted line-through' : 'text-brand',
                  ].join(' ')}
                >
                  {moneyFull(m.amount)}
                </div>

                <div className="ml-3 flex shrink-0 items-center">
                  {m.isCancelled ? (
                    <span className="flex p-[7px] text-subtle" title="Already cancelled">
                      <Lock size={15} />
                    </span>
                  ) : (
                    <button
                      onClick={() => setConfirmCancel(m)}
                      aria-label="Cancel this movement"
                      className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-line bg-card text-muted transition hover:border-error hover:text-error"
                    >
                      <X size={15} strokeWidth={2.5} />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Cancel confirmation */}
      {confirmCancel && (
        <div
          onClick={() => setConfirmCancel(null)}
          className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/50 p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] rounded-card bg-card px-7 py-[30px] text-center"
          >
            <span className="mx-auto mb-4 flex h-[60px] w-[60px] items-center justify-center rounded-full bg-error/10 text-error">
              <AlertTriangle size={30} />
            </span>

            <h3 className="mb-2 font-heading text-xl font-bold text-ink">Cancel this movement?</h3>
            <p className="mb-3.5 text-sm leading-relaxed text-muted">
              {confirmCancel.type === 'Issue' ? 'Issued' : 'Taken in'}{' '}
              <strong className="text-ink">
                {qty(confirmCancel.quantity)} {unit}
              </strong>{' '}
              on {formatDateTime(confirmCancel.createdAt)}.
            </p>

            <div className="mb-5 rounded-[10px] bg-warning/12 px-3.5 py-2.5 text-[13px] text-warning">
              The stock figure will be worked out again without it. The record of the movement
              stays, marked cancelled.
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setConfirmCancel(null)}
                className="flex-1 rounded-[10px] border border-line bg-card py-3 text-[14.5px] font-semibold text-ink transition hover:bg-page"
              >
                Keep it
              </button>
              <button
                onClick={() => cancelMovement(confirmCancel)}
                disabled={busy}
                className="flex-1 rounded-[10px] bg-error py-3 text-[14.5px] font-semibold text-white transition hover:brightness-90 disabled:opacity-60"
              >
                {busy ? 'Cancelling...' : 'Cancel it'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <ToastBox toast={toast} />}
    </AppLayout>
  )
}
