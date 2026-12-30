import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ChevronDown, ChevronLeft, HardHat, MapPin, Package, Plus, Users, X } from 'lucide-react'
import AppLayout from '../components/AppLayout'
import Modal from '../components/Modal'
import { EmptyState, Field, ToastBox, initial, inputClass, type Toast } from '../components/ListUI'
import { api, errorMessage } from '../lib/api'

type SiteCard = {
  projectID: number
  title: string
  location: string | null
  status: string
  progress: number
  currentPhase: string | null
  workersOnSite: number
  presentToday: number
  unmarkedToday: number
  pendingRequests: number
}

type MySite = {
  isFieldUser: boolean
  employeeName: string
  designation: string
  sites: SiteCard[]
}

type SiteInfo = {
  projectID: number
  title: string
  location: string | null
  projectType: string
  areaSize: string
  description: string | null
  startDate: string | null
  expectedEndDate: string | null
  status: string
  progress: number
  phases: Phase[]
}

type Phase = {
  phaseID: number
  name: string
  orderNo: number
  status: string
  progress: number
}

type Worker = {
  assignmentID: number
  employeeName: string
  role: string
  onSiteThisDate: boolean
  status: string | null
}

type Sheet = {
  projectTitle: string
  date: string
  isReadOnly: boolean
  monthlyStaff: Worker[]
  dailyWorkers: Worker[]
  presentCount: number
  absentCount: number
  unmarkedCount: number
}

type Request = {
  requestID: number
  materialName: string
  unit: string
  quantity: number
  projectID: number | null
  projectTitle: string
  phaseName: string | null
  note: string | null
  status: string
  resolveNote: string | null
  createdAt: string
}

type Options = {
  materials: { materialID: number; name: string; unit: string }[]
  phases: { phaseID: number; name: string }[]
}

type Tab = 'overview' | 'attendance' | 'progress' | 'requests'

const TABS: { key: Tab; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'attendance', label: 'Attendance' },
  { key: 'progress', label: 'Progress' },
  { key: 'requests', label: 'Requests' },
]

const STATUS_TONE: Record<string, string> = {
  'In Progress': 'bg-brand-soft text-brand-dark',
  'On Hold': 'bg-hover text-muted',
  Completed: 'bg-success/12 text-success-strong',
  Cancelled: 'bg-error/10 text-error',
}

const REQUEST_TONE: Record<string, string> = {
  Pending: 'border-l-warning',
  Approved: 'border-l-success',
  Rejected: 'border-l-error',
}

const today = () => new Date().toISOString().slice(0, 10)

const asDate = (value: string | null) =>
  value
    ? new Date(value + 'T00:00:00').toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '\u2014'

const qty = (value: number) =>
  value === Math.floor(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, '')

const PRESETS = [0, 25, 50, 75, 100]

export default function FieldViewPage() {
  const [mine, setMine] = useState<MySite | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [open, setOpen] = useState<SiteCard | null>(null)
  const [tab, setTab] = useState<Tab>('overview')

  const [info, setInfo] = useState<SiteInfo | null>(null)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [phases, setPhases] = useState<Phase[] | null>(null)
  const [requests, setRequests] = useState<Request[]>([])
  const [options, setOptions] = useState<Options | null>(null)

  const [marks, setMarks] = useState<Record<number, string>>({})
  const [showAway, setShowAway] = useState(false)
  const [progressEdits, setProgressEdits] = useState<Record<number, number>>({})

  const [askOpen, setAskOpen] = useState(false)
  const [ask, setAsk] = useState({ materialID: '', quantity: '', phaseID: '', note: '' })
  const [askError, setAskError] = useState<string | null>(null)

  const [busy, setBusy] = useState(false)
  const [toast, setToast] = useState<Toast | null>(null)
  const showToast = (text: string, tone: Toast['tone'] = 'success') => setToast({ text, tone })

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(timer)
  }, [toast])

  const loadMine = useCallback(() => {
    api
      .get<MySite>('/api/field/my-site')
      .then((res) => {
        setMine(res.data)
        setError(null)
      })
      .catch((err) => setError(errorMessage(err, 'Could not load your site.')))
      .finally(() => setLoading(false))
  }, [])

  useEffect(loadMine, [loadMine])

  // Each tab fetches only what it shows, so opening a site does not pull
  // everything about it at once.
  useEffect(() => {
    if (!open) return
    const id = open.projectID

    if (tab === 'overview' && !info) {
      api.get<SiteInfo>(`/api/field/site-info/${id}`).then((r) => setInfo(r.data)).catch(() => {})
    }
    if (tab === 'attendance' && !sheet) {
      api
        .get<Sheet>(`/api/field/sheet/${id}`, { params: { date: today() } })
        .then((r) => setSheet(r.data))
        .catch(() => {})
    }
    if (tab === 'progress' && !phases) {
      api.get<Phase[]>(`/api/field/phases/${id}`).then((r) => setPhases(r.data)).catch(() => {})
    }
    if (tab === 'requests') {
      api
        .get<Request[]>('/api/field/my-requests')
        .then((r) => setRequests(r.data.filter((x) => x.projectID === id)))
        .catch(() => {})
    }
  }, [open, tab, info, sheet, phases])

  function openSite(card: SiteCard) {
    setOpen(card)
    setTab('overview')
    setInfo(null)
    setSheet(null)
    setPhases(null)
    setRequests([])
    setMarks({})
    setProgressEdits({})
    setShowAway(false)
  }

  function closeSite() {
    setOpen(null)
    loadMine()
  }

  // ----------------------------------------------------------- attendance

  const statusOf = (w: Worker) => marks[w.assignmentID] ?? w.status

  async function saveAttendance() {
    if (!open || busy) return
    const entries = Object.entries(marks).map(([id, status]) => ({
      assignmentID: Number(id),
      status,
    }))
    if (entries.length === 0) return

    setBusy(true)
    try {
      const { data } = await api.post<Sheet>(`/api/field/attendance/${open.projectID}`, {
        date: sheet?.date ?? today(),
        entries,
      })
      setSheet(data)
      setMarks({})
      showToast('Attendance saved.')
    } catch (err) {
      showToast(errorMessage(err, 'Could not save attendance.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  // ----------------------------------------------------------- progress

  async function saveProgress(phase: Phase, value: number) {
    if (!open || busy) return
    setBusy(true)
    try {
      const { data } = await api.post<Phase[]>(`/api/field/progress/${open.projectID}`, {
        phaseID: phase.phaseID,
        progress: value,
      })
      setPhases(data)
      setProgressEdits((p) => {
        const next = { ...p }
        delete next[phase.phaseID]
        return next
      })
      showToast(`${phase.name} set to ${value}%.`)
    } catch (err) {
      showToast(errorMessage(err, 'Could not update progress.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  // ----------------------------------------------------------- requests

  async function openAsk() {
    setAsk({ materialID: '', quantity: '', phaseID: '', note: '' })
    setAskError(null)
    setAskOpen(true)

    if (!options && open) {
      try {
        const { data } = await api.get<Options>(`/api/field/request-options/${open.projectID}`)
        setOptions(data)
      } catch {
        setOptions({ materials: [], phases: [] })
      }
    }
  }

  async function submitAsk(event: FormEvent) {
    event.preventDefault()
    if (!open || busy) return

    setAskError(null)
    setBusy(true)
    try {
      await api.post(`/api/field/material-request/${open.projectID}`, {
        materialID: Number(ask.materialID),
        projectID: open.projectID,
        phaseID: ask.phaseID ? Number(ask.phaseID) : null,
        quantity: Number(ask.quantity),
        note: ask.note || null,
      })
      setAskOpen(false)
      showToast('Request sent to the office.')

      const { data } = await api.get<Request[]>('/api/field/my-requests')
      setRequests(data.filter((x) => x.projectID === open.projectID))
    } catch (err) {
      setAskError(errorMessage(err, 'Could not send the request.'))
    } finally {
      setBusy(false)
    }
  }

  async function withdraw(request: Request) {
    if (busy) return
    setBusy(true)
    try {
      await api.delete(`/api/field/material-request/${request.requestID}`)
      setRequests((list) => list.filter((r) => r.requestID !== request.requestID))
      showToast('Request withdrawn.', 'warn')
    } catch (err) {
      showToast(errorMessage(err, 'Could not withdraw the request.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  // ----------------------------------------------------------- render

  if (loading) {
    return (
      <AppLayout title="My Site">
        <p className="py-16 text-center text-muted">Loading...</p>
      </AppLayout>
    )
  }

  if (error) {
    return (
      <AppLayout title="My Site">
        <div className="rounded-[10px] bg-error/10 px-4 py-3 text-sm text-error">{error}</div>
      </AppLayout>
    )
  }

  if (!mine?.isFieldUser) {
    return (
      <AppLayout title="My Site">
        <EmptyState
          Icon={HardHat}
          title="No site linked to this account"
          text="This account is not tied to an employee record, so there is no site to show. Ask the office to link it."
        />
      </AppLayout>
    )
  }

  // ---- the site list ----
  if (!open) {
    return (
      <AppLayout title="My Site">
        <div className="mb-6">
          <h2 className="font-heading text-[22px] font-bold text-ink">{mine.employeeName}</h2>
          <p className="mt-1 text-sm text-muted">
            {mine.designation}
            {mine.sites.length > 0 && ` \u00b7 ${mine.sites.length} site(s) today`}
          </p>
        </div>

        {mine.sites.length === 0 ? (
          <EmptyState
            Icon={HardHat}
            title="No site today"
            text="You are not placed on any site right now. A placement that has ended no longer appears here."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {mine.sites.map((site) => (
              <button
                key={site.projectID}
                onClick={() => openSite(site)}
                className="block w-full rounded-card border border-l-4 border-line border-l-brand bg-card px-5 py-[18px] text-left transition hover:-translate-y-px hover:shadow-lg"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <h3 className="font-heading text-[17px] font-bold text-ink">{site.title}</h3>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-[3px] text-[10.5px] font-bold whitespace-nowrap ${
                      STATUS_TONE[site.status] ?? 'bg-hover text-muted'
                    }`}
                  >
                    {site.status}
                  </span>
                </div>

                {site.location && (
                  <div className="mt-1.5 inline-flex items-center gap-1.5 text-[12.5px] text-muted">
                    <MapPin size={13} className="shrink-0" />
                    {site.location}
                  </div>
                )}

                <div className="mt-3.5 mb-3">
                  <div className="mb-1.5 flex justify-between text-xs font-semibold text-muted">
                    <span>{site.currentPhase ?? 'Not started'}</span>
                    <span className="font-bold text-brand">{site.progress}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-page">
                    <div
                      className="h-full rounded-full bg-brand transition-[width]"
                      style={{ width: `${site.progress}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-line pt-3 text-[12.5px] text-muted">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <Users size={14} />
                    {site.workersOnSite} on site
                  </span>

                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    {site.unmarkedToday > 0 ? (
                      <span className="text-warning-strong">
                        {site.unmarkedToday} not marked today
                      </span>
                    ) : (
                      <span className="text-success-strong">All marked today</span>
                    )}
                    <i className="ml-1.5 inline-block h-2 w-2 rounded-full bg-success" />
                    {site.presentToday}
                  </span>
                </div>

                {site.pendingRequests > 0 && (
                  <div className="mt-2 text-xs font-semibold text-warning-strong">
                    {site.pendingRequests} request(s) waiting on the office
                  </div>
                )}
              </button>
            ))}
          </div>
        )}

        {toast && <ToastBox toast={toast} />}
      </AppLayout>
    )
  }

  // ---- one site, in tabs ----
  const workers = sheet ? [...sheet.monthlyStaff, ...sheet.dailyWorkers] : []
  const here = workers.filter((w) => w.onSiteThisDate)
  const away = workers.filter((w) => !w.onSiteThisDate)
  const unsaved = Object.keys(marks).length

  return (
    <AppLayout title="My Site">
      <button
        onClick={closeSite}
        className="mb-4 flex min-h-10 items-center gap-1 text-[15px] font-medium text-muted transition hover:text-brand"
      >
        <ChevronLeft size={18} />
        All sites
      </button>

      <h2 className="mb-1 font-heading text-[22px] font-bold text-ink">{open.title}</h2>
      {open.location && (
        <div className="mb-5 inline-flex items-center gap-1.5 text-[12.5px] text-muted">
          <MapPin size={13} />
          {open.location}
        </div>
      )}

      <div className="mb-6 grid w-full grid-cols-4 gap-1 rounded-[10px] bg-page p-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={[
              'rounded-lg px-2 py-[9px] text-sm font-semibold transition',
              tab === t.key ? 'bg-brand text-white' : 'text-muted hover:text-ink',
            ].join(' ')}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Overview */}
      {tab === 'overview' &&
        (!info ? (
          <p className="py-10 text-center text-muted">Loading...</p>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="rounded-card border border-line bg-card px-5 py-[18px]">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-semibold text-muted">Overall progress</span>
                <span className="font-heading text-lg font-extrabold text-brand">
                  {info.progress}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-page">
                <div
                  className="h-full rounded-full bg-brand transition-[width]"
                  style={{ width: `${info.progress}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3.5 rounded-card border border-line bg-card px-5 py-[18px]">
              {[
                ['TYPE', info.projectType],
                ['AREA', info.areaSize || '\u2014'],
                ['STATUS', info.status],
                ['STARTED', asDate(info.startDate)],
                ['DUE', asDate(info.expectedEndDate)],
                ['PHASES', String(info.phases.length)],
              ].map(([label, value]) => (
                <div key={label} className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-bold tracking-[0.4px] text-muted">{label}</span>
                  <strong className="text-sm font-semibold text-ink">{value}</strong>
                </div>
              ))}
            </div>

            {info.description && (
              <div className="rounded-card border border-line bg-card px-5 py-[18px] text-sm leading-relaxed text-muted">
                {info.description}
              </div>
            )}
          </div>
        ))}

      {/* Attendance */}
      {tab === 'attendance' &&
        (!sheet ? (
          <p className="py-10 text-center text-muted">Loading...</p>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-semibold text-ink">{asDate(sheet.date)}</span>
              <div className="flex gap-2">
                <span className="rounded-full bg-success/12 px-3.5 py-1.5 text-xs font-bold text-success-strong">
                  {sheet.presentCount} present
                </span>
                <span className="rounded-full bg-error/10 px-3.5 py-1.5 text-xs font-bold text-error">
                  {sheet.absentCount} absent
                </span>
                <span className="rounded-full bg-page px-3.5 py-1.5 text-xs font-bold text-muted">
                  {sheet.unmarkedCount} unmarked
                </span>
              </div>
            </div>

            {sheet.isReadOnly && (
              <div className="mb-4 rounded-[10px] bg-error/10 px-4 py-3 text-sm text-error">
                This site is closed. Attendance can be read but not marked.
              </div>
            )}

            {here.length === 0 ? (
              <EmptyState Icon={Users} title="Nobody on site" text="No worker is placed here today." />
            ) : (
              <div className="flex flex-col gap-2.5">
                {here.map((w) => (
                  <div
                    key={w.assignmentID}
                    className="flex items-center justify-between gap-3 rounded-card border border-line bg-card p-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-brand-dark text-[15px] font-bold text-white">
                        {initial(w.employeeName)}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[14.5px] font-bold text-ink">
                          {w.employeeName}
                        </span>
                        <span className="block text-xs text-muted">{w.role}</span>
                      </span>
                    </div>

                    <div className="flex shrink-0 gap-2">
                      {(['Present', 'Absent'] as const).map((s) => (
                        <button
                          key={s}
                          onClick={() =>
                            !sheet.isReadOnly && setMarks((m) => ({ ...m, [w.assignmentID]: s }))
                          }
                          disabled={sheet.isReadOnly}
                          className={[
                            'rounded-[10px] border px-3.5 py-2 text-[13px] font-semibold transition disabled:opacity-50',
                            statusOf(w) === s
                              ? s === 'Present'
                                ? 'border-success bg-success text-white'
                                : 'border-error bg-error text-white'
                              : 'border-line bg-card text-ink',
                          ].join(' ')}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {away.length > 0 && (
              <>
                <button
                  onClick={() => setShowAway(!showAway)}
                  className="my-3 flex items-center gap-1.5 rounded-[10px] border border-dashed border-line-strong bg-page px-3.5 py-2 text-[13px] font-semibold text-muted"
                >
                  {showAway ? 'Hide' : 'Show'} {away.length} not on site today
                  <ChevronDown
                    size={14}
                    strokeWidth={2.5}
                    className={`transition-transform ${showAway ? 'rotate-180' : ''}`}
                  />
                </button>

                {showAway &&
                  away.map((w) => (
                    <div
                      key={w.assignmentID}
                      className="mb-2.5 flex items-center gap-3 rounded-card border border-line bg-page p-3.5"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-line-strong text-[15px] font-bold text-white">
                        {initial(w.employeeName)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14.5px] font-bold text-ink">
                          {w.employeeName}
                        </span>
                        <span className="block text-xs text-muted">{w.role}</span>
                      </span>
                      <span className="shrink-0 rounded-[10px] border border-line bg-card px-3 py-1.5 text-xs font-semibold text-muted">
                        Not on site
                      </span>
                    </div>
                  ))}
              </>
            )}

            {unsaved > 0 && !sheet.isReadOnly && (
              <div className="sticky bottom-0 mt-[18px] bg-gradient-to-t from-page from-70% to-transparent pt-4 pb-1">
                <button
                  onClick={saveAttendance}
                  disabled={busy}
                  className="w-full rounded-[10px] bg-brand py-3.5 text-[15px] font-bold text-white transition hover:bg-brand-dark disabled:opacity-60"
                >
                  {busy ? 'Saving...' : `Save ${unsaved} mark(s)`}
                </button>
              </div>
            )}
          </>
        ))}

      {/* Progress */}
      {tab === 'progress' &&
        (!phases ? (
          <p className="py-10 text-center text-muted">Loading...</p>
        ) : phases.length === 0 ? (
          <EmptyState Icon={Package} title="No phases yet" text="The office has not set up phases for this site." />
        ) : (
          <div className="flex flex-col gap-3">
            {phases.map((phase) => {
              const value = progressEdits[phase.phaseID] ?? phase.progress
              const changed = value !== phase.progress

              return (
                <div
                  key={phase.phaseID}
                  className="rounded-card border border-line bg-card px-[18px] py-4"
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2.5">
                    <span className="text-[14.5px] font-bold text-ink">{phase.name}</span>
                    <span className="font-heading text-base font-extrabold text-brand">
                      {value}%
                    </span>
                  </div>

                  <div className="mb-3 h-2 overflow-hidden rounded-full bg-page">
                    <div
                      className="h-full rounded-full bg-brand transition-[width]"
                      style={{ width: `${value}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex gap-1.5">
                      {PRESETS.map((preset) => (
                        <button
                          key={preset}
                          onClick={() =>
                            setProgressEdits((p) => ({ ...p, [phase.phaseID]: preset }))
                          }
                          className={[
                            'rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition',
                            value === preset
                              ? 'border-brand bg-brand-soft text-brand'
                              : 'border-line bg-card text-muted hover:text-ink',
                          ].join(' ')}
                        >
                          {preset}%
                        </button>
                      ))}
                    </div>

                    {changed && (
                      <button
                        onClick={() => saveProgress(phase, value)}
                        disabled={busy}
                        className="rounded-[10px] bg-brand px-4 py-2 text-[13px] font-bold text-white transition hover:bg-brand-dark disabled:opacity-60"
                      >
                        Save
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        ))}

      {/* Requests */}
      {tab === 'requests' && (
        <>
          <div className="mb-4 flex items-center justify-between gap-3">
            <span className="text-sm font-semibold text-muted">
              What you have asked for on this site
            </span>
            <button
              onClick={openAsk}
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-brand px-4 py-[9px] text-[13.5px] font-bold text-white transition hover:bg-brand-dark"
            >
              <Plus size={16} strokeWidth={2.5} />
              New request
            </button>
          </div>

          {requests.length === 0 ? (
            <EmptyState
              Icon={Package}
              title="Nothing requested yet"
              text="Ask the office for material and it will appear here with its answer."
            />
          ) : (
            <div className="flex flex-col gap-2.5">
              {requests.map((r) => (
                <div
                  key={r.requestID}
                  className={[
                    'rounded-card border border-l-4 border-line bg-card px-4 py-3.5',
                    REQUEST_TONE[r.status] ?? 'border-l-line',
                  ].join(' ')}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <span className="text-[14.5px] font-bold text-ink">
                      {qty(r.quantity)} {r.unit} &middot; {r.materialName}
                    </span>
                    <span
                      className={[
                        'shrink-0 rounded-full px-2.5 py-[3px] text-[10.5px] font-bold',
                        r.status === 'Approved'
                          ? 'bg-success/12 text-success-strong'
                          : r.status === 'Rejected'
                            ? 'bg-error/10 text-error'
                            : 'bg-warning/12 text-warning-strong',
                      ].join(' ')}
                    >
                      {r.status}
                    </span>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[12.5px] text-muted">
                    {r.phaseName && <span>{r.phaseName}</span>}
                    <span>{asDate(r.createdAt.slice(0, 10))}</span>
                  </div>

                  {r.note && <div className="mt-1.5 text-[12.5px] text-muted italic">"{r.note}"</div>}

                  {r.status === 'Rejected' && r.resolveNote && (
                    <div className="mt-2 inline-block rounded-[10px] bg-error/10 px-3 py-1.5 text-[12.5px] text-error">
                      Reason: {r.resolveNote}
                    </div>
                  )}

                  {r.status === 'Pending' && (
                    <button
                      onClick={() => withdraw(r)}
                      disabled={busy}
                      className="mt-2.5 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-muted transition hover:text-error disabled:opacity-60"
                    >
                      <X size={13} />
                      Withdraw
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Ask for material */}
      <Modal open={askOpen} title="Request material" onClose={() => setAskOpen(false)}>
        <form onSubmit={submitAsk}>
          {askError && (
            <div className="mb-4 rounded-[10px] border border-error/25 bg-error/8 px-3.5 py-2.5 text-sm text-error">
              {askError}
            </div>
          )}

          <p className="mb-4 text-[13px] text-muted">
            For <strong className="text-ink">{open.title}</strong>. The office decides whether there
            is enough in store.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Material" required>
                <select
                  value={ask.materialID}
                  onChange={(e) => setAsk({ ...ask, materialID: e.target.value })}
                  required
                  className={inputClass}
                >
                  <option value="">Select a material</option>
                  {options?.materials.map((m) => (
                    <option key={m.materialID} value={m.materialID}>
                      {m.name} ({m.unit})
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label="Quantity" required>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={ask.quantity}
                onChange={(e) => setAsk({ ...ask, quantity: e.target.value })}
                required
                className={inputClass}
              />
            </Field>

            <Field label="Phase">
              <select
                value={ask.phaseID}
                onChange={(e) => setAsk({ ...ask, phaseID: e.target.value })}
                className={inputClass}
              >
                <option value="">Not tied to a phase</option>
                {options?.phases.map((p) => (
                  <option key={p.phaseID} value={p.phaseID}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>

            <div className="sm:col-span-2">
              <Field label="What it is for">
                <input
                  value={ask.note}
                  onChange={(e) => setAsk({ ...ask, note: e.target.value })}
                  maxLength={255}
                  placeholder="e.g. slab pour on Monday"
                  className={inputClass}
                />
              </Field>
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setAskOpen(false)}
              className="rounded-[10px] border border-line px-4 py-2 text-sm text-muted transition hover:bg-hover hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-[10px] bg-brand px-5 py-2 text-sm font-medium text-white transition hover:bg-brand-dark disabled:opacity-60"
            >
              {busy ? 'Sending...' : 'Send request'}
            </button>
          </div>
        </form>
      </Modal>

      {toast && <ToastBox toast={toast} />}
    </AppLayout>
  )
}
