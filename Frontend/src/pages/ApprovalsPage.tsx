import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronRight, ClipboardCheck, Trash2, X } from 'lucide-react'
import AppLayout from '../components/AppLayout'
import {
  CloseButton,
  ConfirmDelete,
  DetailRow,
  EmptyState,
  Overlay,
  ToastBox,
  formatDateTime,
  type Toast,
} from '../components/ListUI'
import Pagination, { usePagination } from '../components/Pagination'
import { usePermissions } from '../auth/PermissionContext'
import { SkeletonRows } from '../components/Skeleton'
import { api, errorMessage } from '../lib/api'

type ApprovalRequest = {
  pendingActionID: number
  requestedByUserID: number
  requestedByName: string
  requestedByRole: string
  module: string
  action: string
  targetID: number
  targetName: string
  status: string
  resolvedByName: string | null
  reason: string | null
  createdAt: string
  resolvedAt: string | null
}

type Tab = 'Pending' | 'Approved' | 'Rejected' | 'All'

// "Clients" reads better as "client" inside a sentence.
const singular = (module: string) => module.replace(/s$/, '').toLowerCase()

function StatusBadge({ status }: { status: string }) {
  const tone =
    status === 'Pending'
      ? 'bg-warning/12 text-warning-strong'
      : status === 'Approved'
        ? 'bg-success/12 text-success-strong'
        : 'bg-error/10 text-error'

  return (
    <span
      className={`rounded-full px-2.5 py-[3px] text-[11px] font-bold tracking-[0.4px] uppercase ${tone}`}
    >
      {status}
    </span>
  )
}

export default function ApprovalsPage() {
  const { can } = usePermissions()
  const [requests, setRequests] = useState<ApprovalRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)

  const [tab, setTab] = useState<Tab>('Pending')
  const [detail, setDetail] = useState<ApprovalRequest | null>(null)
  const [reason, setReason] = useState('')
  const [confirmDelete, setConfirmDelete] = useState<ApprovalRequest | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [busy, setBusy] = useState(false)

  const [toast, setToast] = useState<Toast | null>(null)
  const showToast = (text: string, tone: Toast['tone'] = 'success') => setToast({ text, tone })

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(timer)
  }, [toast])

  const load = (quiet = false) => {
    if (!quiet) setLoading(true)
    api
      .get<ApprovalRequest[]>('/api/approvals')
      .then((res) => {
        setRequests(res.data)
        setListError(null)
      })
      .catch((err) => setListError(errorMessage(err, 'Could not load approval requests.')))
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

  const filtered = useMemo(
    () => (tab === 'All' ? requests : requests.filter((r) => r.status === tab)),
    [requests, tab],
  )

  function openDetail(request: ApprovalRequest) {
    setReason('')
    setDetail(request)
  }

  async function handleResolve(status: 'Approved' | 'Rejected') {
    if (!detail || busy) return
    setBusy(true)

    try {
      await api.put(`/api/approvals/${detail.pendingActionID}/resolve`, {
        status,
        reason: reason.trim() || null,
      })
      showToast(
        status === 'Approved'
          ? `Approved. The ${singular(detail.module)} was deleted.`
          : 'Request rejected.',
        status === 'Approved' ? 'success' : 'warn',
      )
      setDetail(null)
      load(true)
    } catch (err) {
      // The server refuses a request you raised yourself, one already resolved,
      // and a record that can no longer be deleted. Its message says which.
      showToast(errorMessage(err, 'Could not resolve the request.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(request: ApprovalRequest) {
    if (busy) return
    setBusy(true)
    try {
      await api.delete(`/api/approvals/${request.pendingActionID}`)
      showToast('Request deleted.', 'error')
      setConfirmDelete(null)
      setDetail(null)
      load(true)
    } catch (err) {
      showToast(errorMessage(err, 'Could not delete the request.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleClearAll() {
    if (busy) return
    setBusy(true)
    try {
      const { data } = await api.delete<{ message: string }>('/api/approvals')
      showToast(data.message, 'error')
      setConfirmClear(false)
      setDetail(null)
      load(true)
    } catch (err) {
      showToast(errorMessage(err, 'Could not delete the requests.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  const tabs: Tab[] = ['Pending', 'Approved', 'Rejected', 'All']

  // Switching tab goes back to page one.
  const paging = usePagination(filtered, {
    resetKey: tab,
    getId: (r) => r.pendingActionID,
  })

  // How many of the requests about to go are still undecided, so the warning
  // can say so rather than leaving it to be discovered afterwards.
  const stillPending = requests.filter((r) => r.status === 'Pending').length

  return (
    <AppLayout title="Approvals">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-bold text-ink">Approval Requests</h2>
          <p className="mt-1 text-sm text-muted">
            Review and resolve action requests from your team.
          </p>
        </div>

        {requests.length > 0 && can('Approvals', 'Delete') && (
          <button
            onClick={() => setConfirmClear(true)}
            className="inline-flex shrink-0 items-center gap-[7px] rounded-[10px] border border-error/30 bg-card px-4 py-2.5 text-[13.5px] font-semibold text-error transition hover:bg-error/10"
          >
            <Trash2 size={16} />
            Delete All
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map((key) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={[
              'rounded-[10px] border px-4 py-2 text-sm font-medium transition',
              tab === key
                ? 'border-brand bg-brand-soft text-brand'
                : 'border-line bg-card text-muted hover:border-line-strong hover:text-ink',
            ].join(' ')}
          >
            {key} ({loading ? '' : counts[key]})
          </button>
        ))}
      </div>

      {listError && (
        <div className="mb-4 rounded-[10px] bg-error/10 px-4 py-3 text-sm text-error">
          {listError}
        </div>
      )}

      {/* List */}
      {loading ? (
        <SkeletonRows />
      ) : filtered.length === 0 ? (
        <EmptyState
          Icon={ClipboardCheck}
          title={tab === 'All' ? 'No requests' : `No ${tab.toLowerCase()} requests`}
          text="Requests that need your approval will appear here."
        />
      ) : (
        <div className="flex flex-col gap-3">
          {paging.pageItems.map((r) => (
            <div
              key={r.pendingActionID}
              onClick={() => openDetail(r)}
              className="flex cursor-pointer items-center gap-4 rounded-card border border-line bg-card px-5 py-4 transition hover:border-line-strong hover:shadow-sm"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-error/10 text-error">
                <Trash2 size={18} />
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="text-sm font-semibold text-ink">{r.requestedByName}</strong>
                  {r.requestedByRole && (
                    <span className="text-xs text-subtle">{r.requestedByRole}</span>
                  )}
                  <StatusBadge status={r.status} />
                </div>

                <p className="mt-1 text-sm break-words text-muted">
                  Requested to <strong className="text-ink">{r.action.toLowerCase()}</strong>{' '}
                  {singular(r.module)}: <strong className="text-ink">{r.targetName}</strong>
                </p>

                <span className="mt-1 block text-xs text-subtle">
                  {formatDateTime(r.createdAt)}
                </span>
              </div>

              <ChevronRight size={18} className="shrink-0 text-subtle" />
            </div>
          ))}
        </div>
      )}

      {!loading && filtered.length > 0 && <Pagination {...paging} label="requests" />}

      {/* Detail */}
      {detail && (
        <Overlay onClose={() => setDetail(null)}>
          <div className="relative w-full max-w-[460px] rounded-card bg-card px-7 pt-8 pb-7">
            <CloseButton onClick={() => setDetail(null)} />

            <div className="mb-[22px] flex items-center gap-3">
              <h3 className="font-heading text-[19px] font-bold text-ink">Approval Request</h3>
              <StatusBadge status={detail.status} />
            </div>

            <div className="mb-[22px] rounded-[10px] bg-page px-[18px] py-2">
              <DetailRow label="Requested by">
                {detail.requestedByName}
                {detail.requestedByRole && ` (${detail.requestedByRole})`}
              </DetailRow>
              <DetailRow label="Action">
                {detail.action} {singular(detail.module)}
              </DetailRow>
              <DetailRow label="Target">{detail.targetName}</DetailRow>
              <DetailRow label="Requested at">{formatDateTime(detail.createdAt)}</DetailRow>
              {detail.resolvedAt && (
                <DetailRow label="Resolved at">{formatDateTime(detail.resolvedAt)}</DetailRow>
              )}
              {detail.resolvedByName && <DetailRow label="Resolved by">{detail.resolvedByName}</DetailRow>}
              {detail.reason && <DetailRow label="Reason">{detail.reason}</DetailRow>}
            </div>

            {detail.status === 'Pending' ? (
              <>
                <label className="mb-[18px] block">
                  <span className="mb-1.5 block text-sm font-medium text-ink">
                    Reason <span className="font-normal text-subtle">(optional)</span>
                  </span>
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Add a note for the requester..."
                    className="w-full resize-none rounded-[10px] border border-line-strong bg-card px-3 py-2 text-sm text-ink outline-none transition placeholder:text-subtle focus:border-brand focus:ring-4 focus:ring-brand/10"
                  />
                </label>

                <div className="flex gap-2.5">
                  <button
                    onClick={() => handleResolve('Rejected')}
                    disabled={busy}
                    className="flex flex-1 items-center justify-center gap-[7px] rounded-[10px] border border-error/40 bg-card px-2 py-[11px] text-sm font-semibold text-error transition hover:bg-error/10 disabled:opacity-60"
                  >
                    <X size={16} strokeWidth={2.5} />
                    Reject
                  </button>
                  <button
                    onClick={() => handleResolve('Approved')}
                    disabled={busy}
                    className="flex flex-1 items-center justify-center gap-[7px] rounded-[10px] bg-brand px-2 py-[11px] text-sm font-semibold text-white transition hover:bg-brand-dark disabled:opacity-60"
                  >
                    <Check size={16} strokeWidth={2.5} />
                    {busy ? 'Saving...' : 'Approve'}
                  </button>
                </div>
              </>
            ) : (
              <button
                onClick={() => setConfirmDelete(detail)}
                className="flex w-full items-center justify-center gap-[7px] rounded-[10px] border border-error/40 bg-card px-2 py-[11px] text-sm font-semibold text-error transition hover:bg-error/10"
              >
                <Trash2 size={16} />
                Delete Request
              </button>
            )}
          </div>
        </Overlay>
      )}

      {confirmClear && (
        <ConfirmDelete
          question="Delete all requests?"
          name={`All ${requests.length} request(s)`}
          note={
            stillPending > 0
              ? `will be removed, including ${stillPending} still waiting on a decision. The records they referred to are not affected.`
              : 'will be removed from this list. The records they referred to are not affected.'
          }
          busy={busy}
          onCancel={() => setConfirmClear(false)}
          onConfirm={handleClearAll}
        />
      )}

      {confirmDelete && (
        <ConfirmDelete
          question="Delete this request?"
          name={`The request by ${confirmDelete.requestedByName}`}
          note="will be removed from this list. The record it referred to is not affected."
          busy={busy}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => handleDelete(confirmDelete)}
        />
      )}

      {toast && <ToastBox toast={toast} />}
    </AppLayout>
  )
}

