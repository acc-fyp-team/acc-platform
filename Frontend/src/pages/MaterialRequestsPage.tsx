import { useEffect, useMemo, useState } from 'react'
import { Inbox } from 'lucide-react'
import AppLayout from '../components/AppLayout'
import Modal from '../components/Modal'
import {
  EmptyState,
  Field,
  ToastBox,
  formatDateTime,
  inputClass,
  type Toast,
} from '../components/ListUI'
import { SkeletonRows } from '../components/Skeleton'
import { api, errorMessage } from '../lib/api'

type MaterialRequest = {
  requestID: number
  materialID: number
  materialName: string
  unit: string
  quantity: number
  availableStock: number
  projectID: number | null
  projectTitle: string
  phaseID: number | null
  phaseName: string | null
  note: string | null
  status: string
  requestedByName: string
  createdAt: string
  resolvedByName: string | null
  resolvedAt: string | null
  resolveNote: string | null
}

type Filter = 'Pending' | 'Approved' | 'Rejected' | 'All'

const FILTERS: Filter[] = ['Pending', 'Approved', 'Rejected', 'All']

const qty = (value: number) =>
  value === Math.floor(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, '')

export default function MaterialRequestsPage() {
  const [requests, setRequests] = useState<MaterialRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)

  const [filter, setFilter] = useState<Filter>('Pending')
  const [busy, setBusy] = useState<number | null>(null)

  const [rejecting, setRejecting] = useState<MaterialRequest | null>(null)
  const [rejectNote, setRejectNote] = useState('')

  const [toast, setToast] = useState<Toast | null>(null)
  const showToast = (text: string, tone: Toast['tone'] = 'success') => setToast({ text, tone })

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(timer)
  }, [toast])

  const load = (quiet = false) => {
    if (!quiet) setLoading(true)
    api
      .get<MaterialRequest[]>('/api/materialrequests')
      .then((res) => {
        setRequests(res.data)
        setListError(null)
      })
      .catch((err) => setListError(errorMessage(err, 'Could not load requests.')))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  const counts = useMemo(
    () => ({
      Pending: requests.filter((r) => r.status === 'Pending').length,
      Approved: requests.filter((r) => r.status === 'Approved').length,
      Rejected: requests.filter((r) => r.status === 'Rejected').length,
      All: requests.length,
    }),
    [requests],
  )

  const visible = useMemo(
    () => (filter === 'All' ? requests : requests.filter((r) => r.status === filter)),
    [requests, filter],
  )

  async function approve(request: MaterialRequest) {
    if (busy !== null) return
    setBusy(request.requestID)
    try {
      await api.post(`/api/materialrequests/${request.requestID}/approve`)
      showToast(
        `Approved \u2014 ${qty(request.quantity)} ${request.unit} of ${request.materialName} issued.`,
      )
      load(true)
    } catch (err) {
      showToast(errorMessage(err, 'Could not approve.'), 'error')
    } finally {
      setBusy(null)
    }
  }

  async function reject() {
    if (!rejecting || busy !== null) return
    setBusy(rejecting.requestID)
    try {
      await api.post(`/api/materialrequests/${rejecting.requestID}/reject`, {
        note: rejectNote.trim() || null,
      })
      showToast('Request rejected.', 'warn')
      setRejecting(null)
      setRejectNote('')
      load(true)
    } catch (err) {
      showToast(errorMessage(err, 'Could not reject.'), 'error')
    } finally {
      setBusy(null)
    }
  }

  const statusTone: Record<string, string> = {
    Pending: 'bg-warning/12 text-warning-strong',
    Approved: 'bg-success/12 text-success-strong',
    Rejected: 'bg-error/10 text-error',
  }

  const borderTone: Record<string, string> = {
    Pending: 'border-l-warning-strong',
    Approved: 'border-l-success',
    Rejected: 'border-l-error',
  }

  return (
    <AppLayout title="Material Requests">
      {/* Filters */}
      <div className="mb-[18px] flex flex-wrap gap-2.5">
        {FILTERS.map((key) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={[
              'inline-flex items-center gap-2 rounded-full border px-[18px] py-[9px] text-[13.5px] font-semibold transition',
              filter === key
                ? 'border-brand bg-brand text-white'
                : 'border-line bg-card text-muted hover:border-brand hover:text-brand',
            ].join(' ')}
          >
            {key}
            <span
              className={[
                'rounded-full px-2 py-px text-[11.5px] font-bold',
                filter === key ? 'bg-white/25 text-white' : 'bg-page text-muted',
              ].join(' ')}
            >
              {counts[key]}
            </span>
          </button>
        ))}
      </div>

      {listError && (
        <div className="mb-4 rounded-[10px] bg-error/10 px-4 py-3 text-sm text-error">
          {listError}
        </div>
      )}

      {loading ? (
        <SkeletonRows />
      ) : visible.length === 0 ? (
        <EmptyState
          Icon={Inbox}
          title="Nothing here"
          text={
            filter === 'Pending'
              ? 'No pending material requests from the field.'
              : `No ${filter.toLowerCase()} requests.`
          }
        />
      ) : (
        <div className="flex flex-col gap-3.5">
          {visible.map((r) => {
            // A pending request for more than there is cannot be fulfilled,
            // and whoever reviews it should see that before approving.
            const short = r.status === 'Pending' && r.quantity > r.availableStock

            return (
              <div
                key={r.requestID}
                className={[
                  'flex flex-wrap items-center justify-between gap-[18px] rounded-card border border-l-4 border-line bg-card px-5 py-[18px]',
                  borderTone[r.status] ?? 'border-l-line',
                ].join(' ')}
              >
                <div className="min-w-[240px] flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-heading text-base font-extrabold text-ink">
                      {qty(r.quantity)} {r.unit} &middot; {r.materialName}
                    </span>
                    <span
                      className={[
                        'rounded-full px-[11px] py-[3px] text-[10.5px] font-bold',
                        statusTone[r.status] ?? 'bg-hover text-muted',
                      ].join(' ')}
                    >
                      {r.status}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-3.5 text-[12.5px] text-muted">
                    <span>
                      <strong className="font-semibold text-ink">{r.projectTitle}</strong>
                      {r.phaseName ? ` \u00b7 ${r.phaseName}` : ''}
                    </span>
                    <span>by {r.requestedByName}</span>
                    <span>{formatDateTime(r.createdAt)}</span>
                  </div>

                  {r.note && <div className="mt-2 text-[13px] text-muted italic">"{r.note}"</div>}

                  {r.status === 'Pending' && (
                    <div
                      className={[
                        'mt-2 text-[12.5px] font-semibold',
                        short ? 'text-error' : 'text-success',
                      ].join(' ')}
                    >
                      In stock: {qty(r.availableStock)} {r.unit}
                      {short ? ' \u2014 not enough to fulfil' : ''}
                    </div>
                  )}

                  {r.status === 'Rejected' && r.resolveNote && (
                    <div className="mt-2 inline-block rounded-[10px] bg-error/10 px-3 py-[7px] text-[12.5px] text-error">
                      Reason: {r.resolveNote}
                    </div>
                  )}

                  {r.status !== 'Pending' && r.resolvedByName && (
                    <div className="mt-2 text-[12.5px] text-subtle">
                      {r.status === 'Approved' ? 'Approved' : 'Rejected'} by {r.resolvedByName}
                      {r.resolvedAt ? ` on ${formatDateTime(r.resolvedAt)}` : ''}
                    </div>
                  )}
                </div>

                {r.status === 'Pending' && (
                  <div className="flex shrink-0 gap-2.5">
                    <button
                      onClick={() => approve(r)}
                      disabled={busy !== null}
                      className="rounded-[10px] bg-brand px-5 py-2.5 text-[13.5px] font-bold text-white transition hover:bg-brand-dark disabled:opacity-60"
                    >
                      {busy === r.requestID ? '...' : 'Approve & Issue'}
                    </button>
                    <button
                      onClick={() => {
                        setRejecting(r)
                        setRejectNote('')
                      }}
                      disabled={busy !== null}
                      className="rounded-[10px] border border-line bg-card px-[18px] py-2.5 text-[13.5px] font-semibold text-muted transition hover:border-error hover:text-error disabled:opacity-60"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {!loading && visible.length > 0 && (
        <p className="mt-4 text-sm text-subtle">{visible.length} request(s)</p>
      )}

      {/* Reject with a reason */}
      <Modal
        open={rejecting !== null}
        title="Reject request?"
        onClose={() => setRejecting(null)}
      >
        {rejecting && (
          <>
            <p className="mb-[18px] text-[13px] text-muted">
              {qty(rejecting.quantity)} {rejecting.unit} of {rejecting.materialName} for{' '}
              {rejecting.projectTitle}.
            </p>

            <Field label="Reason">
              <input
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value)}
                maxLength={255}
                placeholder="e.g. order from central store instead"
                autoFocus
                className={inputClass}
              />
            </Field>

            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setRejecting(null)}
                disabled={busy !== null}
                className="flex-1 rounded-[10px] bg-page py-3 text-[14.5px] font-semibold text-muted transition hover:bg-hover disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                onClick={reject}
                disabled={busy !== null}
                className="flex-[1.3] rounded-[10px] bg-error py-3 text-[14.5px] font-bold text-white transition hover:brightness-90 disabled:opacity-60"
              >
                {busy !== null ? '...' : 'Reject'}
              </button>
            </div>
          </>
        )}
      </Modal>

      {toast && <ToastBox toast={toast} />}
    </AppLayout>
  )
}
