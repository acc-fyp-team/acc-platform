import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, GripVertical, Pencil, Plus, X } from 'lucide-react'
import AppLayout from '../components/AppLayout'
import {
  Badge,
  ConfirmDelete,
  Field,
  ToastBox,
  inputClass,
  type Toast,
} from '../components/ListUI'
import { api, errorMessage } from '../lib/api'

type Phase = {
  phaseID: number
  projectID: number
  name: string
  orderNo: number
  status: string
  progress: number
}

type Project = {
  projectID: number
  title: string
  clientName: string
  projectType: string
  areaSize: string
  location: string
  description: string | null
  startDate: string | null
  expectedEndDate: string | null
  budget: number
  status: string
  progress: number
  phaseCount: number
  completedPhases: number
  currentPhase: string | null
  phases: Phase[]
}

const STATUSES = ['In Progress', 'On Hold', 'Completed', 'Cancelled']
const PHASE_STATUSES = ['Pending', 'In Progress', 'Completed']

const asDate = (value: string | null) =>
  value
    ? new Date(value + 'T00:00:00').toLocaleDateString('en-GB', {
        day: 'numeric', month: 'long', year: 'numeric',
      })
    : '\u2014'

const statusTone = (status: string): 'success' | 'error' | 'warn' | undefined =>
  status === 'Completed' ? 'success'
    : status === 'Cancelled' ? 'error'
      : status === 'On Hold' ? 'warn'
        : undefined

// The colour a phase carries down its left edge and in its badge.
const phaseTone = (status: string) =>
  status === 'Completed'
    ? { edge: 'border-l-success', badge: 'bg-success/12 text-success-strong' }
    : status === 'In Progress'
      ? { edge: 'border-l-brand', badge: 'bg-brand-soft text-brand-dark' }
      : { edge: 'border-l-subtle', badge: 'bg-hover text-muted' }

// The ring in the banner. Drawn rather than filled with a bar because it sits
// beside the title as the one number that sums the project up.
function ProgressRing({ value }: { value: number }) {
  const r = 36
  const circumference = 2 * Math.PI * r
  const offset = circumference - (Math.max(0, Math.min(100, value)) / 100) * circumference

  return (
    <svg width="84" height="84" viewBox="0 0 84 84">
      <circle cx="42" cy="42" r={r} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="7" />
      <circle
        cx="42"
        cy="42"
        r={r}
        fill="none"
        className="stroke-brand"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        style={{ transform: 'rotate(-90deg)', transformOrigin: '50% 50%', transition: 'stroke-dashoffset .4s ease' }}
      />
      <text
        x="42"
        y="47"
        textAnchor="middle"
        className="fill-white font-heading text-[18px] font-bold"
      >
        {value}%
      </text>
    </svg>
  )
}

export default function ProjectDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [project, setProject] = useState<Project | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [addOpen, setAddOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [editPhase, setEditPhase] = useState<Phase | null>(null)
  const [confirmPhase, setConfirmPhase] = useState<Phase | null>(null)
  const [dragIndex, setDragIndex] = useState<number | null>(null)

  const [toast, setToast] = useState<Toast | null>(null)
  const showToast = (text: string, tone: Toast['tone'] = 'success') => setToast({ text, tone })

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(timer)
  }, [toast])

  function load() {
    setLoading(true)
    api
      .get<Project>(`/api/projects/${id}`)
      .then((res) => {
        setProject(res.data)
        setError(null)
      })
      .catch((err) => setError(errorMessage(err, 'Could not load this project.')))
      .finally(() => setLoading(false))
  }

  useEffect(load, [id])

  const cancelled = project?.status === 'Cancelled'

  const phaseCounts = useMemo(() => {
    const phases = project?.phases ?? []
    return {
      completed: phases.filter((p) => p.status === 'Completed').length,
      inProgress: phases.filter((p) => p.status === 'In Progress').length,
      pending: phases.filter((p) => p.status === 'Pending').length,
    }
  }, [project])

  // Every phase call answers with the whole project, so the ring and the
  // counts move at the same moment as the phase that caused them to.
  function applyProject(data: Project) {
    setProject(data)
  }

  async function changeStatus(status: string) {
    if (!project || busy) return
    setBusy(true)
    try {
      const res = await api.put<Project>(`/api/projects/${project.projectID}/status`, { status })
      applyProject(res.data)
      showToast(`Project is now ${status.toLowerCase()}.`)
    } catch (err) {
      showToast(errorMessage(err, 'Could not change the status.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function addPhase(event: FormEvent) {
    event.preventDefault()
    if (!project || busy) return

    setBusy(true)
    try {
      const res = await api.post<Project>(`/api/projects/${project.projectID}/phases`, {
        name: newName,
      })
      applyProject(res.data)
      setAddOpen(false)
      setNewName('')
      showToast('Phase added.')
    } catch (err) {
      showToast(errorMessage(err, 'Could not add the phase.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function savePhase(event: FormEvent) {
    event.preventDefault()
    if (!editPhase || busy) return

    setBusy(true)
    try {
      const res = await api.put<Project>(`/api/projects/phases/${editPhase.phaseID}`, {
        name: editPhase.name,
        status: editPhase.status,
        progress: editPhase.progress,
      })
      applyProject(res.data)
      setEditPhase(null)
      showToast('Phase updated.')
    } catch (err) {
      showToast(errorMessage(err, 'Could not update the phase.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function deletePhase(phase: Phase) {
    if (busy) return
    setBusy(true)
    try {
      const res = await api.delete<Project>(`/api/projects/phases/${phase.phaseID}`)
      applyProject(res.data)
      setConfirmPhase(null)
      showToast('Phase removed.', 'error')
    } catch (err) {
      showToast(errorMessage(err, 'Could not remove the phase.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  // Dropping a phase sends the whole new order, which is what the API checks
  // against the project's own phases.
  async function handleDrop(target: number) {
    if (!project || dragIndex === null || dragIndex === target) {
      setDragIndex(null)
      return
    }

    const order = [...project.phases]
    const [moved] = order.splice(dragIndex, 1)
    order.splice(target, 0, moved)
    setDragIndex(null)

    // Shown in the new order straight away; the server's answer replaces it.
    setProject({ ...project, phases: order })

    try {
      const res = await api.put<Project>(`/api/projects/${project.projectID}/phases/reorder`, {
        phaseIDs: order.map((p) => p.phaseID),
      })
      applyProject(res.data)
    } catch (err) {
      showToast(errorMessage(err, 'Could not save the new order.'), 'error')
      load()
    }
  }

  if (loading) {
    return (
      <AppLayout title="Project">
        <p className="py-16 text-center text-muted">Loading...</p>
      </AppLayout>
    )
  }

  if (error || !project) {
    return (
      <AppLayout title="Project">
        <button
          onClick={() => navigate('/projects')}
          className="mb-4 flex items-center gap-1 text-[15px] font-medium text-muted transition hover:text-ink"
        >
          <ChevronLeft size={18} />
          Back to Projects
        </button>
        <div className="rounded-[10px] bg-error/10 px-4 py-3 text-sm text-error">
          {error ?? 'Project not found.'}
        </div>
      </AppLayout>
    )
  }

  return (
    <AppLayout title={project.title}>
      <button
        onClick={() => navigate('/projects')}
        className="mb-4 flex items-center gap-1 py-1.5 text-[15px] font-medium text-muted transition hover:text-ink"
      >
        <ChevronLeft size={18} />
        Back to Projects
      </button>

      {/* Banner */}
      <div
        className={[
          'mb-[18px] flex flex-col items-start gap-5 rounded-card p-5',
          'sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-7',
          cancelled
            ? 'bg-[linear-gradient(120deg,#3a3d42_0%,#55575c_100%)]'
            : 'bg-[linear-gradient(120deg,#1a1d21_0%,#2a211c_100%)]',
        ].join(' ')}
      >
        <div className="min-w-0">
          <Badge tone={statusTone(project.status)}>{project.status}</Badge>
          <h2 className="mt-2.5 mb-1.5 font-heading text-[21px] font-bold text-white sm:text-[26px]">
            {project.title}
          </h2>
          <div className="text-sm text-[#c6cbd2]">
            Client: <strong className="text-white">{project.clientName}</strong>
          </div>
          {project.description && (
            <p className="mt-2 text-[13px] text-[#aeb4bd]">{project.description}</p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3 self-stretch sm:flex-col sm:gap-1.5 sm:self-auto">
          <ProgressRing value={project.progress} />
          <span className="text-xs text-[#c6cbd2]">Overall Progress</span>
        </div>
      </div>

      {/* Status */}
      <div className="mb-[18px] flex flex-col items-stretch gap-3 rounded-card border border-line bg-card px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5 sm:py-4">
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-bold tracking-[0.4px] text-muted">PROJECT STATUS</span>
          <Badge tone={statusTone(project.status)}>{project.status}</Badge>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="text-sm text-muted">Change status:</span>
          <select
            value={project.status}
            disabled={busy}
            onChange={(e) => changeStatus(e.target.value)}
            className="rounded-[10px] border border-line-strong bg-card px-3 py-2 text-sm font-medium text-ink outline-none focus:border-brand disabled:opacity-60"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {cancelled && (
        <div className="mb-[18px] rounded-[10px] border border-line bg-raised px-4 py-3 text-sm text-muted">
          This project is <strong className="text-ink">Cancelled</strong> and read-only. Change the
          status above to reopen it.
        </div>
      )}

      {/* Info */}
      <div className="mb-[18px] grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-5">
        {[
          ['TYPE', project.projectType],
          ['AREA', project.areaSize],
          ['LOCATION', project.location],
          ['START DATE', asDate(project.startDate)],
          ['EXPECTED END', asDate(project.expectedEndDate)],
        ].map(([label, value]) => (
          <div
            key={label}
            className="flex flex-col gap-1.5 rounded-[10px] border border-line bg-card px-4 py-3.5"
          >
            <span className="text-[11px] font-bold tracking-[0.4px] text-muted">{label}</span>
            <strong className="text-sm font-semibold break-words text-ink">{value}</strong>
          </div>
        ))}
      </div>

      {/* Phases */}
      <div className="rounded-card border border-line bg-card px-5 py-5 sm:px-6 sm:py-[22px]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
          <h3 className="font-heading text-lg font-bold text-ink">Construction Phases</h3>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-brand-soft px-3 py-0.5 text-[13px] font-bold text-brand">
              {project.phases.length}
            </span>
            {!cancelled && (
              <button
                onClick={() => setAddOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-[10px] bg-brand px-4 py-2 text-[13.5px] font-semibold text-white transition hover:bg-brand-dark"
              >
                <Plus size={15} strokeWidth={2.5} />
                Add Phase
              </button>
            )}
          </div>
        </div>

        {project.phases.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-2.5">
            <span className="rounded-full bg-success/12 px-3 py-1 text-[12.5px] font-bold text-success">
              {phaseCounts.completed} Completed
            </span>
            <span className="rounded-full bg-brand-soft px-3 py-1 text-[12.5px] font-bold text-brand-dark">
              {phaseCounts.inProgress} In Progress
            </span>
            <span className="rounded-full bg-hover px-3 py-1 text-[12.5px] font-bold text-muted">
              {phaseCounts.pending} Pending
            </span>
          </div>
        )}

        {project.phases.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted">
            No phases for this project yet.
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {project.phases.map((phase, index) => {
              const tone = phaseTone(phase.status)

              return (
                <div
                  key={phase.phaseID}
                  draggable={!cancelled}
                  onDragStart={() => setDragIndex(index)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDrop(index)}
                  className={[
                    'flex items-center gap-3 rounded-[10px] border border-l-4 border-line bg-page px-4 py-3.5',
                    tone.edge,
                    dragIndex === index ? 'opacity-50' : '',
                  ].join(' ')}
                >
                  {!cancelled && (
                    <span className="flex shrink-0 cursor-grab text-subtle active:cursor-grabbing">
                      <GripVertical size={16} />
                    </span>
                  )}

                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-[13px] font-bold text-white">
                    {index + 1}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex flex-wrap items-center gap-2.5">
                      <span className="text-[14.5px] font-bold text-ink">{phase.name}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-[0.3px] uppercase ${tone.badge}`}
                      >
                        {phase.status}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-hover">
                      <div
                        className="h-full rounded-full bg-brand transition-[width]"
                        style={{ width: `${phase.progress}%` }}
                      />
                    </div>
                    <div className="mt-[5px] text-xs text-muted">{phase.progress}% complete</div>
                  </div>

                  {!cancelled && (
                    <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                      <button
                        onClick={() => setEditPhase({ ...phase })}
                        aria-label="Edit phase"
                        className="flex h-[30px] w-[30px] items-center justify-center rounded-[10px] border border-line bg-card text-muted transition hover:border-brand hover:text-brand"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        onClick={() => setConfirmPhase(phase)}
                        aria-label="Delete phase"
                        className="flex h-[30px] w-[30px] items-center justify-center rounded-[10px] border border-line bg-card text-muted transition hover:border-error hover:text-error"
                      >
                        <X size={15} strokeWidth={2.5} />
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {!cancelled && project.phases.length > 1 && (
          <p className="mt-3.5 text-xs text-subtle">Drag a phase by its handle to reorder.</p>
        )}
      </div>

      {/* Add phase */}
      {addOpen && (
        <PhaseDialog title="Add phase" onClose={() => setAddOpen(false)}>
          <form onSubmit={addPhase}>
            <Field label="Phase name" required>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
                maxLength={100}
                autoFocus
                placeholder="Foundation"
                className={inputClass}
              />
            </Field>
            <p className="mt-2 text-xs text-subtle">
              It is added at the end and starts at 0%.
            </p>
            <DialogButtons busy={busy} onCancel={() => setAddOpen(false)} label="Add phase" />
          </form>
        </PhaseDialog>
      )}

      {/* Edit phase */}
      {editPhase && (
        <PhaseDialog title="Edit phase" onClose={() => setEditPhase(null)}>
          <form onSubmit={savePhase}>
            <div className="grid gap-4">
              <Field label="Phase name" required>
                <input
                  value={editPhase.name}
                  onChange={(e) => setEditPhase({ ...editPhase, name: e.target.value })}
                  required
                  maxLength={100}
                  className={inputClass}
                />
              </Field>

              <Field label="Status" required>
                <select
                  value={editPhase.status}
                  onChange={(e) => setEditPhase({ ...editPhase, status: e.target.value })}
                  className={inputClass}
                >
                  {PHASE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label={`Progress: ${editPhase.progress}%`}>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={editPhase.progress}
                  onChange={(e) =>
                    setEditPhase({ ...editPhase, progress: Number(e.target.value) })
                  }
                  className="w-full accent-brand"
                />
              </Field>
            </div>

            <p className="mt-2 text-xs text-subtle">
              A phase marked Completed is saved at 100%, and one moved to 100% is marked Completed.
            </p>

            <DialogButtons busy={busy} onCancel={() => setEditPhase(null)} label="Save changes" />
          </form>
        </PhaseDialog>
      )}

      {confirmPhase && (
        <ConfirmDelete
          question="Remove this phase?"
          name={confirmPhase.name}
          note="will be removed from this project, and the progress will be worked out again without it."
          busy={busy}
          onCancel={() => setConfirmPhase(null)}
          onConfirm={() => deletePhase(confirmPhase)}
        />
      )}

      {toast && <ToastBox toast={toast} />}
    </AppLayout>
  )
}

// The phase dialogs are plain forms rather than the shared list modal, which
// expects a record behind it.
function PhaseDialog({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: React.ReactNode
}) {
  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/50 p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[420px] rounded-card bg-card px-7 py-7"
      >
        <h3 className="mb-5 font-heading text-[19px] font-bold text-ink">{title}</h3>
        {children}
      </div>
    </div>
  )
}

function DialogButtons({
  busy,
  onCancel,
  label,
}: {
  busy: boolean
  onCancel: () => void
  label: string
}) {
  return (
    <div className="mt-6 flex justify-end gap-3">
      <button
        type="button"
        onClick={onCancel}
        className="rounded-[10px] border border-line px-4 py-2 text-sm text-muted transition hover:bg-hover hover:text-ink"
      >
        Cancel
      </button>
      <button
        type="submit"
        disabled={busy}
        className="rounded-[10px] bg-brand px-5 py-2 text-sm font-medium text-white transition hover:bg-brand-dark disabled:opacity-60"
      >
        {busy ? 'Saving...' : label}
      </button>
    </div>
  )
}
