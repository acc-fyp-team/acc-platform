import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ChevronDown, ChevronLeft, ChevronRight, CircleX, HardHat } from 'lucide-react'
import AppLayout from '../components/AppLayout'
import { ToastBox, initial, moneyFull, type Toast } from '../components/ListUI'
import { api, errorMessage } from '../lib/api'

type Day = { date: string; status: string | null }

type Worker = {
  assignmentID: number
  employeeID: number
  employeeName: string
  role: string
  wageType: string
  wageAmount: number
  startDate: string
  endDate: string | null
  onSiteThisDate: boolean
  status: string | null
  note: string | null
  timeline: Day[]
}

type Sheet = {
  projectID: number
  projectTitle: string
  location: string | null
  status: string
  siteIncharge: string
  date: string
  isReadOnly: boolean
  showWages: boolean
  monthlyStaff: Worker[]
  dailyWorkers: Worker[]
  presentCount: number
  absentCount: number
  unmarkedCount: number
}

// What the user has changed but not yet saved.
type Pending = Record<number, { status: string; note: string }>

const today = () => new Date().toISOString().slice(0, 10)

const shiftDay = (date: string, by: number) => {
  const d = new Date(date + 'T00:00:00')
  d.setDate(d.getDate() + by)
  return d.toISOString().slice(0, 10)
}

const dmy = (date: string) =>
  new Date(date + 'T00:00:00').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

const dayLabel = (date: string) =>
  new Date(date + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

const wageSuffix = (type: string) =>
  type === 'Monthly' ? '/month' : type === 'Contract' ? ' (contract)' : '/day'

export default function MarkAttendancePage() {
  const { projectId } = useParams()
  const navigate = useNavigate()

  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [date, setDate] = useState(today())
  const [loading, setLoading] = useState(true)
  const [stale, setStale] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [pending, setPending] = useState<Pending>({})
  const [openWorker, setOpenWorker] = useState<number | null>(null)
  const [showAway, setShowAway] = useState<Record<string, boolean>>({})
  const [saving, setSaving] = useState(false)

  const [toast, setToast] = useState<Toast | null>(null)
  const showToast = (text: string, tone: Toast['tone'] = 'success') => setToast({ text, tone })

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(timer)
  }, [toast])

  const load = useCallback(
    async (on: string, first = false) => {
      if (first) setLoading(true)
      else setStale(true)

      try {
        const { data } = await api.get<Sheet>(`/api/attendance/${projectId}`, {
          params: { date: on },
        })
        setSheet(data)
        setPending({})
        setError(null)
      } catch (err) {
        setError(errorMessage(err, 'Could not load attendance.'))
      } finally {
        setLoading(false)
        setStale(false)
      }
    },
    [projectId],
  )

  useEffect(() => {
    load(date, sheet === null)
    // The sheet is reloaded whenever the chosen day changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, projectId])

  const isFuture = date > today()
  const locked = !sheet || sheet.isReadOnly || isFuture

  // What a row reads as right now: the unsaved change if there is one,
  // otherwise what is already recorded.
  const statusOf = (w: Worker) => pending[w.assignmentID]?.status ?? w.status
  const noteOf = (w: Worker) => pending[w.assignmentID]?.note ?? w.note ?? ''

  function mark(w: Worker, status: string) {
    if (locked || !w.onSiteThisDate) return
    setPending((p) => ({
      ...p,
      [w.assignmentID]: { status, note: p[w.assignmentID]?.note ?? w.note ?? '' },
    }))
  }

  function setNote(w: Worker, note: string) {
    const status = statusOf(w)
    if (!status) return
    setPending((p) => ({ ...p, [w.assignmentID]: { status, note } }))
  }

  const onSite = useMemo(
    () =>
      sheet ? [...sheet.monthlyStaff, ...sheet.dailyWorkers].filter((w) => w.onSiteThisDate) : [],
    [sheet],
  )

  function markAllPresent() {
    if (locked) return
    setPending((p) => {
      const next = { ...p }
      for (const w of onSite) {
        next[w.assignmentID] = { status: 'Present', note: p[w.assignmentID]?.note ?? w.note ?? '' }
      }
      return next
    })
  }

  async function save() {
    const entries = Object.entries(pending).map(([id, v]) => ({
      assignmentID: Number(id),
      status: v.status,
      note: v.note.trim() || null,
    }))

    if (entries.length === 0 || saving) return

    setSaving(true)
    try {
      const { data } = await api.post<Sheet>(`/api/attendance/${projectId}`, { date, entries })
      setSheet(data)
      setPending({})
      showToast(`Saved ${entries.length} record(s) for ${dmy(date)}.`)
    } catch (err) {
      showToast(errorMessage(err, 'Could not save attendance.'), 'error')
    } finally {
      setSaving(false)
    }
  }

  // Counts shown live, including what has been changed but not yet saved.
  const counts = useMemo(() => {
    const marks = onSite.map(statusOf)
    return {
      present: marks.filter((s) => s === 'Present').length,
      absent: marks.filter((s) => s === 'Absent').length,
      none: marks.filter((s) => !s).length,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onSite, pending])

  const unsaved = Object.keys(pending).length

  if (loading) {
    return (
      <AppLayout title="Attendance">
        <p className="py-16 text-center text-muted">Loading...</p>
      </AppLayout>
    )
  }

  if (!sheet) {
    return (
      <AppLayout title="Attendance">
        <button
          onClick={() => navigate('/attendance')}
          className="mb-4 flex items-center gap-1 text-[15px] font-medium text-muted transition hover:text-brand"
        >
          <ChevronLeft size={18} />
          Back to Attendance
        </button>
        <div className="rounded-[10px] bg-error/10 px-4 py-3 text-sm text-error">
          {error ?? 'Project not found.'}
        </div>
      </AppLayout>
    )
  }

  function renderWorker(w: Worker) {
    const status = statusOf(w)
    const open = openWorker === w.assignmentID
    const ended = !w.onSiteThisDate

    return (
      <div
        key={w.assignmentID}
        className={[
          'mb-3 rounded-card border border-line p-[18px] last:mb-0',
          ended ? 'bg-page' : 'bg-card',
        ].join(' ')}
      >
        <div className="flex items-center justify-between gap-4">
          <button
            onClick={() => setOpenWorker(open ? null : w.assignmentID)}
            aria-expanded={open}
            className="flex min-w-0 flex-1 items-center gap-3 text-left"
          >
            <span
              className={[
                'flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-full text-base font-bold text-white',
                w.onSiteThisDate ? 'bg-gradient-to-br from-brand to-brand-dark' : 'bg-line-strong',
              ].join(' ')}
            >
              {initial(w.employeeName)}
            </span>

            <span className="min-w-0">
              <span className="flex items-center gap-1.5 font-heading text-[15.5px] font-bold text-ink">
                <span className="truncate">{w.employeeName}</span>
                <ChevronDown
                  size={14}
                  strokeWidth={2.5}
                  className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
                />
              </span>
              <span className="mt-0.5 block text-[12.5px] text-muted">{w.role}</span>
            </span>
          </button>

          <div className="flex shrink-0 items-center gap-4">
            {sheet!.showWages && w.wageAmount > 0 && (
              <span className="hidden text-[13.5px] font-semibold whitespace-nowrap text-muted sm:block">
                {moneyFull(w.wageAmount)}
                {wageSuffix(w.wageType)}
              </span>
            )}

            {ended ? (
              <span className="rounded-[10px] border border-line bg-page px-3.5 py-[7px] text-[12.5px] font-semibold whitespace-nowrap text-muted">
                Not on site
              </span>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={() => mark(w, 'Present')}
                  disabled={locked}
                  className={[
                    'rounded-[10px] border px-[18px] py-[9px] text-[13.5px] font-semibold transition disabled:opacity-50',
                    status === 'Present'
                      ? 'border-success bg-success text-white'
                      : 'border-line bg-card text-ink hover:border-success hover:text-success',
                  ].join(' ')}
                >
                  Present
                </button>
                <button
                  onClick={() => mark(w, 'Absent')}
                  disabled={locked}
                  className={[
                    'rounded-[10px] border px-[18px] py-[9px] text-[13.5px] font-semibold transition disabled:opacity-50',
                    status === 'Absent'
                      ? 'border-error bg-error text-white'
                      : 'border-line bg-card text-ink hover:border-error hover:text-error',
                  ].join(' ')}
                >
                  Absent
                </button>
              </div>
            )}
          </div>
        </div>

        {open && (
          <div className="mt-4">
            <input
              value={noteOf(w)}
              onChange={(e) => setNote(w, e.target.value)}
              disabled={locked || !status}
              maxLength={255}
              placeholder={status ? 'Note for this day' : 'Mark present or absent first'}
              className="mb-4 w-full rounded-[10px] border border-line px-3.5 py-2.5 text-[13.5px] text-ink outline-none focus:border-brand disabled:bg-page"
            />

            <div className="mb-3 text-[11px] font-bold tracking-[0.5px] text-muted">
              LAST {w.timeline.length} DAYS
            </div>

            <div className="mb-3.5 flex flex-wrap gap-x-2.5 gap-y-1.5">
              {w.timeline.map((day) => (
                <button
                  key={day.date}
                  onClick={() => setDate(day.date)}
                  title={dmy(day.date)}
                  className="flex w-[42px] flex-col items-center gap-1 p-0.5"
                >
                  <i
                    className={[
                      'h-[22px] w-[22px] rounded-full transition hover:scale-110',
                      day.status === 'Present'
                        ? 'bg-success'
                        : day.status === 'Absent'
                          ? 'bg-error'
                          : 'bg-line-strong',
                      day.date === sheet!.date
                        ? 'ring-[3px] ring-brand-soft outline outline-1 outline-brand'
                        : '',
                    ].join(' ')}
                  />
                  <span className="text-[9.5px] whitespace-nowrap text-muted">
                    {dayLabel(day.date)}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-x-[18px] gap-y-1.5 text-xs text-muted">
              <span className="flex items-center gap-1.5">
                <i className="h-[11px] w-[11px] rounded-full bg-success" /> Present
              </span>
              <span className="flex items-center gap-1.5">
                <i className="h-[11px] w-[11px] rounded-full bg-error" /> Absent
              </span>
              <span className="flex items-center gap-1.5">
                <i className="h-[11px] w-[11px] rounded-full bg-line-strong" /> Not marked
              </span>
            </div>
          </div>
        )}
      </div>
    )
  }

  function renderSection(title: string, workers: Worker[], key: string) {
    if (workers.length === 0) return null

    const here = workers.filter((w) => w.onSiteThisDate)
    const away = workers.filter((w) => !w.onSiteThisDate)
    const open = !!showAway[key]

    return (
      <div className={`mb-8 ${stale ? 'pointer-events-none opacity-50' : ''}`}>
        <div className="mb-3 text-xs font-bold tracking-[0.6px] text-muted">{title}</div>

        {here.map(renderWorker)}

        {away.length > 0 && (
          <>
            <button
              onClick={() => setShowAway((p) => ({ ...p, [key]: !p[key] }))}
              aria-expanded={open}
              className="my-3 flex items-center gap-1.5 rounded-[10px] border border-dashed border-line-strong bg-page px-3.5 py-2 text-[13px] font-semibold text-muted transition hover:border-muted hover:text-ink"
            >
              {open ? 'Hide' : 'Show'} {away.length} not on site on this date
              <ChevronDown
                size={14}
                strokeWidth={2.5}
                className={`transition-transform ${open ? 'rotate-180' : ''}`}
              />
            </button>
            {open && away.map(renderWorker)}
          </>
        )}
      </div>
    )
  }

  return (
    <AppLayout title="Attendance">
      <button
        onClick={() => navigate('/attendance')}
        className="mb-4 flex items-center gap-1 py-1.5 text-[15px] font-medium text-muted transition hover:text-brand"
      >
        <ChevronLeft size={18} />
        Back to Attendance
      </button>

      {/* Project and date */}
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <h2 className="mb-2 font-heading text-[26px] font-extrabold text-ink">
            {sheet.projectTitle}
          </h2>
          <div className="flex items-center gap-[7px] text-sm text-muted">
            <HardHat size={16} className="shrink-0 text-brand" />
            Site incharge: <strong className="font-semibold text-ink">{sheet.siteIncharge}</strong>
          </div>
        </div>

        <div className="shrink-0 lg:text-right">
          <span className="mb-1.5 block text-[11px] font-bold tracking-[0.5px] text-muted">
            DATE
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setDate(shiftDay(date, -1))}
              aria-label="Previous day"
              className="flex h-11 w-10 shrink-0 items-center justify-center rounded-[10px] border border-line bg-card text-ink transition hover:border-brand hover:text-brand"
            >
              <ChevronLeft size={18} />
            </button>

            <input
              type="date"
              value={date}
              max={today()}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className="h-11 w-[210px] rounded-[10px] border border-line bg-card px-3 text-sm text-ink outline-none focus:border-brand"
            />

            <button
              onClick={() => setDate(shiftDay(date, 1))}
              aria-label="Next day"
              className="flex h-11 w-10 shrink-0 items-center justify-center rounded-[10px] border border-line bg-card text-ink transition hover:border-brand hover:text-brand"
            >
              <ChevronRight size={18} />
            </button>

            <button
              onClick={() => setDate(today())}
              className={[
                'h-11 shrink-0 rounded-[10px] border border-brand px-[18px] text-sm font-semibold text-brand transition hover:bg-brand-soft',
                date === today() ? 'bg-brand-soft' : 'bg-card',
              ].join(' ')}
            >
              Today
            </button>
          </div>
        </div>
      </div>

      {/* Counts and actions */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2.5">
          <span className="rounded-full bg-success/12 px-4 py-[7px] text-[13.5px] font-bold text-success-strong">
            {counts.present} present
          </span>
          <span className="rounded-full bg-error/10 px-4 py-[7px] text-[13.5px] font-bold text-error">
            {counts.absent} absent
          </span>
          <span className="rounded-full bg-page px-4 py-[7px] text-[13.5px] font-bold text-muted">
            {counts.none} unmarked
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={markAllPresent}
            disabled={locked || onSite.length === 0}
            className="rounded-[10px] border border-success/35 bg-card px-5 py-[11px] text-sm font-bold whitespace-nowrap text-success-strong transition hover:bg-success/10 disabled:opacity-55"
          >
            Mark all present
          </button>
          <button
            onClick={save}
            disabled={locked || unsaved === 0 || saving}
            className="rounded-[10px] bg-brand px-6 py-[11px] text-sm font-bold whitespace-nowrap text-white transition hover:bg-brand-dark disabled:opacity-55"
          >
            {saving ? 'Saving...' : unsaved > 0 ? `Save ${unsaved}` : 'Save'}
          </button>
        </div>
      </div>

      {/* Why this sheet may not be markable */}
      {error && (
        <div className="mb-4 flex items-center gap-3 rounded-[10px] bg-warning/12 px-4 py-3 text-sm text-warning-strong">
          <span className="flex-1">
            Attendance for {dmy(date)} could not be loaded. The list below is still{' '}
            {dmy(sheet.date)}.
          </span>
          <button
            onClick={() => load(date)}
            className="rounded-[10px] border border-current px-3.5 py-1.5 font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      {sheet.isReadOnly && (
        <div className="mb-4 flex items-center gap-2 rounded-[10px] bg-error/10 px-4 py-3 text-sm text-error">
          <CircleX size={18} className="shrink-0" />
          This project is <strong>{sheet.status.toLowerCase()}</strong>. Attendance is read-only
          &mdash; past records are shown for reference, but no new marking is allowed.
        </div>
      )}

      {isFuture && (
        <div className="mb-4 rounded-[10px] bg-warning/12 px-4 py-3 text-sm text-warning-strong">
          This is a future date &mdash; attendance can only be marked up to today.
        </div>
      )}

      {onSite.length === 0 && !isFuture && (
        <div className="mb-4 rounded-[10px] bg-warning/12 px-4 py-3 text-sm text-warning-strong">
          No worker is on site on this date.
        </div>
      )}

      {renderSection('MONTHLY STAFF', sheet.monthlyStaff, 'monthly')}
      {renderSection('DAILY WORKERS', sheet.dailyWorkers, 'daily')}

      {toast && <ToastBox toast={toast} />}
    </AppLayout>
  )
}
