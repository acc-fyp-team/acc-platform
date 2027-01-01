import { useEffect, useMemo, useState } from 'react'
import {
  Check,
  Pencil,
  Plus,
  RefreshCw,
  ScrollText,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
  type LucideIcon,
} from 'lucide-react'
import AppLayout from '../components/AppLayout'
import {
  CloseButton,
  DetailRow,
  EmptyState,
  Overlay,
  formatDateTime,
  initial,
} from '../components/ListUI'
import { SkeletonRows } from '../components/Skeleton'
import { api, errorMessage } from '../lib/api'

type AuditEntry = {
  auditEntryID: number
  timestamp: string
  userID: number | null
  userName: string
  userRole: string
  action: string
  module: string
  targetID: number | null
  targetName: string
  summary: string
  hash: string
  previousHash: string
}

type Verification = {
  intact: boolean
  checked: number
  brokenAtID: number | null
  message: string
}

// The most the API will return in one request.
const PAGE = 500

const actionIcon: Record<string, LucideIcon> = {
  Created: Plus,
  Updated: Pencil,
  Deleted: Trash2,
  Approved: Check,
  Rejected: X,
  Changed: ShieldCheck,
}

const actionTone: Record<string, string> = {
  Created: 'bg-success/12 text-success-strong',
  Updated: 'bg-info/12 text-info-strong',
  Deleted: 'bg-error/10 text-error',
  Approved: 'bg-success/12 text-success-strong',
  Rejected: 'bg-error/10 text-error',
  Changed: 'bg-purple/10 text-purple',
}

// A full hash is 64 characters, which is unreadable in a row. The ends are
// what a person compares, so the middle is dropped.
const shortHash = (hash: string) =>
  hash.length <= 16 ? hash : `${hash.slice(0, 8)}...${hash.slice(-8)}`

export default function AuditTrailPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)

  const [verification, setVerification] = useState<Verification | null>(null)
  const [verifying, setVerifying] = useState(false)

  const [search, setSearch] = useState('')
  const [moduleFilter, setModuleFilter] = useState('All')
  const [actionFilter, setActionFilter] = useState('All')

  const [detail, setDetail] = useState<AuditEntry | null>(null)

  const load = () => {
    setLoading(true)
    api
      .get<AuditEntry[]>(`/api/audit?limit=${PAGE}`)
      .then((res) => {
        setEntries(res.data)
        setListError(null)
      })
      .catch((err) => setListError(errorMessage(err, 'Could not load the audit trail.')))
      .finally(() => setLoading(false))
  }

  const verify = () => {
    setVerifying(true)
    api
      .get<Verification>('/api/audit/verify')
      .then((res) => setVerification(res.data))
      .catch(() => setVerification(null))
      .finally(() => setVerifying(false))
  }

  useEffect(() => {
    load()
    verify()
  }, [])

  const modules = useMemo(
    () => Array.from(new Set(entries.map((e) => e.module))).sort(),
    [entries],
  )

  const actions = useMemo(
    () => Array.from(new Set(entries.map((e) => e.action))).sort(),
    [entries],
  )

  const filtered = useMemo(() => {
    let list = entries

    if (moduleFilter !== 'All') list = list.filter((e) => e.module === moduleFilter)
    if (actionFilter !== 'All') list = list.filter((e) => e.action === actionFilter)

    const q = search.trim().toLowerCase()
    if (q) {
      list = list.filter((e) =>
        [e.summary, e.userName, e.targetName, e.module].some((v) =>
          v?.toLowerCase().includes(q),
        ),
      )
    }

    return list
  }, [entries, moduleFilter, actionFilter, search])

  return (
    <AppLayout title="Audit Trail">
      <div className="mb-5">
        <h2 className="font-heading text-lg font-semibold text-ink">Audit Trail</h2>
        <p className="mt-1 text-sm text-muted">
          Every change, in the order it happened. Entries cannot be edited or removed.
        </p>
      </div>

      {/* Whether the chain still checks out */}
      {verification && (
        <div
          className={[
            'mb-5 flex flex-wrap items-center gap-3 rounded-card border px-5 py-4',
            verification.intact
              ? 'border-success/30 bg-success/8'
              : 'border-error/30 bg-error/8',
          ].join(' ')}
        >
          <span
            className={[
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
              verification.intact
                ? 'bg-success/15 text-success'
                : 'bg-error/15 text-error',
            ].join(' ')}
          >
            {verification.intact ? <ShieldCheck size={20} /> : <ShieldAlert size={20} />}
          </span>

          <div className="min-w-0 flex-1">
            <strong
              className={[
                'block text-sm font-semibold',
                verification.intact ? 'text-success' : 'text-error',
              ].join(' ')}
            >
              {verification.intact ? 'Chain verified' : 'Chain broken'}
            </strong>
            <span className="text-xs text-muted">
              {verification.message}
              {verification.brokenAtID !== null && ` First mismatch at entry ${verification.brokenAtID}.`}
            </span>
          </div>

          <button
            onClick={verify}
            disabled={verifying}
            className="flex items-center gap-1.5 rounded-[10px] border border-line-strong bg-card px-3 py-2 text-sm font-medium text-ink transition hover:border-brand hover:text-brand disabled:opacity-60"
          >
            <RefreshCw size={15} className={verifying ? 'animate-spin' : ''} />
            {verifying ? 'Checking...' : 'Re-check'}
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="mb-6 flex flex-wrap items-stretch gap-3.5 sm:items-center">
        <div className="flex min-w-[240px] flex-1 items-center gap-2.5 rounded-[10px] border border-line bg-card px-4">
          <Search size={18} className="shrink-0 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by what happened, who, or which record..."
            autoComplete="off"
            className="flex-1 bg-transparent py-[13px] text-[14.5px] text-ink outline-none placeholder:text-subtle"
          />
        </div>

        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          className="min-w-[150px] rounded-[10px] border border-line bg-card px-4 py-[13px] text-sm font-medium text-ink outline-none focus:border-brand"
        >
          <option value="All">All Modules</option>
          {modules.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="min-w-[150px] rounded-[10px] border border-line bg-card px-4 py-[13px] text-sm font-medium text-ink outline-none focus:border-brand"
        >
          <option value="All">All Actions</option>
          {actions.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>
      </div>

      {listError && (
        <div className="mb-4 rounded-[10px] bg-error/10 px-4 py-3 text-sm text-error">
          {listError}
        </div>
      )}

      {/* Entries */}
      {loading ? (
        <SkeletonRows />
      ) : filtered.length === 0 ? (
        <EmptyState
          Icon={ScrollText}
          title={entries.length === 0 ? 'Nothing recorded yet' : 'No entries match your filters'}
          text={
            entries.length === 0
              ? 'Changes to clients, employees, users, permissions and approvals appear here.'
              : 'Try adjusting your search or filters.'
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((e) => {
            const Icon = actionIcon[e.action] ?? ScrollText
            const tone = actionTone[e.action] ?? 'bg-brand-soft text-brand'

            return (
              <div
                key={e.auditEntryID}
                onClick={() => setDetail(e)}
                className="flex cursor-pointer items-center gap-4 rounded-card border border-line bg-card px-5 py-4 transition hover:border-line-strong hover:shadow-sm"
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] ${tone}`}
                >
                  <Icon size={18} />
                </span>

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium break-words text-ink">{e.summary}</p>

                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-subtle">
                    <span>
                      {e.userName}
                      {e.userRole && ` (${e.userRole})`}
                    </span>
                    <span>{formatDateTime(e.timestamp)}</span>
                    <span className="rounded bg-page px-1.5 py-0.5 font-mono text-[11px] text-muted">
                      {shortHash(e.hash)}
                    </span>
                  </div>
                </div>

                <span className="hidden shrink-0 rounded-full bg-page px-2.5 py-1 text-[11px] font-semibold tracking-wide text-muted uppercase sm:inline">
                  {e.module}
                </span>
              </div>
            )
          })}
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <p className="mt-4 text-sm text-subtle">
          {filtered.length} entr{filtered.length === 1 ? 'y' : 'ies'}
          {entries.length === PAGE && ' — showing the most recent 500'}
        </p>
      )}

      {/* Detail */}
      {detail && (
        <Overlay onClose={() => setDetail(null)}>
          <div className="relative w-full max-w-[460px] rounded-card bg-card px-7 pt-8 pb-7">
            <CloseButton onClick={() => setDetail(null)} />

            <div className="mb-[22px] flex items-center gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-brand-dark text-base font-semibold text-white">
                {initial(detail.userName)}
              </span>
              <div className="min-w-0">
                <h3 className="font-heading text-[17px] font-bold text-ink">
                  Entry {detail.auditEntryID}
                </h3>
                <span className="text-xs text-muted">{formatDateTime(detail.timestamp)}</span>
              </div>
            </div>

            <div className="mb-[22px] rounded-[10px] bg-page px-[18px] py-2">
              <DetailRow label="What happened">{detail.summary}</DetailRow>
              <DetailRow label="By">
                {detail.userName}
                {detail.userRole && ` (${detail.userRole})`}
              </DetailRow>
              <DetailRow label="Module">{detail.module}</DetailRow>
              <DetailRow label="Action">{detail.action}</DetailRow>
              {detail.targetName && <DetailRow label="Record">{detail.targetName}</DetailRow>}
            </div>

            {/* The chain itself, for anyone who wants to check it by hand */}
            <div className="rounded-[10px] border border-line px-[18px] py-3">
              <span className="mb-2 block text-xs font-semibold tracking-[0.5px] text-muted uppercase">
                Chain
              </span>
              <div className="space-y-2">
                <div>
                  <span className="block text-[11px] text-subtle">Previous</span>
                  <code className="block font-mono text-[11px] break-all text-muted">
                    {detail.previousHash}
                  </code>
                </div>
                <div>
                  <span className="block text-[11px] text-subtle">This entry</span>
                  <code className="block font-mono text-[11px] break-all text-ink">
                    {detail.hash}
                  </code>
                </div>
              </div>
            </div>
          </div>
        </Overlay>
      )}
    </AppLayout>
  )
}
