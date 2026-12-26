import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Building2,
  CalendarRange,
  CheckCircle2,
  Clock,
  Eye,
  Home,
  Layers,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  User,
  Wallet,
} from 'lucide-react'
import AppLayout from '../components/AppLayout'
import Modal from '../components/Modal'
import {
  Badge,
  CloseButton,
  ConfirmDelete,
  DetailRow,
  EmptyState,
  Field,
  InfoRow,
  Overlay,
  StatCards,
  ToastBox,
  inputClass,
  type StatCard,
  type Toast,
} from '../components/ListUI'
import { api, errorMessage } from '../lib/api'

type Phase = {
  phaseID: number
  name: string
  orderNo: number
  status: string
  progress: number
}

type Project = {
  projectID: number
  title: string
  clientID: number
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

type ClientOption = { clientID: number; fullName: string }

type StatusFilter = 'All' | 'In Progress' | 'Completed'

const STATUSES = ['In Progress', 'On Hold', 'Completed', 'Cancelled']

const BLANK = {
  title: '',
  clientID: '',
  projectType: '',
  areaSize: '',
  location: '',
  description: '',
  startDate: '',
  expectedEndDate: '',
  budget: '',
}

// Amounts here are read in lakhs and crores, not millions.
const moneyShort = (amount: number) => {
  if (amount >= 10_000_000) return `Rs. ${(amount / 10_000_000).toFixed(2)} Cr`
  if (amount >= 100_000) return `Rs. ${(amount / 100_000).toFixed(2)} Lac`
  return `Rs. ${amount.toLocaleString('en-IN')}`
}

// en-IN, not en-PK: it groups by lakh and crore the way these figures are
// written here, so 30 million reads as 3,00,00,000 rather than 30,000,000.
const moneyFull = (amount: number) => `Rs. ${amount.toLocaleString('en-IN')}`

// Spelled out the way the amount would be said, so a long row of digits can be
// checked at a glance.
const amountInWords = (amount: number) => {
  const crore = Math.floor(amount / 10_000_000)
  const lakh = Math.floor((amount % 10_000_000) / 100_000)
  const thousand = Math.floor((amount % 100_000) / 1000)

  const parts: string[] = []
  if (crore) parts.push(`${crore} Crore`)
  if (lakh) parts.push(`${lakh} Lakh`)
  if (thousand) parts.push(`${thousand} Thousand`)

  return parts.length === 0 ? '' : `${parts.join(' ')} Rupees`
}

const asDate = (value: string | null) =>
  value ? new Date(value + 'T00:00:00').toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric',
  }) : ''

const dateRange = (from: string | null, to: string | null) => {
  if (!from && !to) return 'No dates set'
  if (from && to) return `${asDate(from)} \u2192 ${asDate(to)}`
  return from ? `From ${asDate(from)}` : `Due ${asDate(to)}`
}

const statusTone = (status: string): 'success' | 'error' | 'warn' | undefined =>
  status === 'Completed' ? 'success'
    : status === 'Cancelled' ? 'error'
      : status === 'On Hold' ? 'warn'
        : undefined

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([])
  const [clients, setClients] = useState<ClientOption[]>([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All')
  const [clientFilter, setClientFilter] = useState('All')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState(BLANK)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [detail, setDetail] = useState<Project | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Project | null>(null)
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
      .get<Project[]>('/api/projects')
      .then((res) => {
        setProjects(res.data)
        setListError(null)
      })
      .catch((err) => setListError(errorMessage(err, 'Could not load projects.')))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
    // The form needs clients to choose from, and the toolbar filters by them.
    api
      .get<ClientOption[]>('/api/clients')
      .then((res) => setClients(res.data))
      .catch(() => setClients([]))
  }, [])

  const stats = useMemo(
    () => ({
      total: projects.length,
      inProgress: projects.filter((p) => p.status === 'In Progress').length,
      completed: projects.filter((p) => p.status === 'Completed').length,
      // What is committed to work that is still running. Finished and cancelled
      // projects are not money the company still has to find.
      activeBudget: projects
        .filter((p) => p.status === 'In Progress' || p.status === 'On Hold')
        .reduce((sum, p) => sum + p.budget, 0),
    }),
    [projects],
  )

  const filtered = useMemo(() => {
    let list = projects

    if (statusFilter !== 'All') list = list.filter((p) => p.status === statusFilter)
    if (clientFilter !== 'All') list = list.filter((p) => String(p.clientID) === clientFilter)

    const q = search.trim().toLowerCase()
    if (q) {
      list = list.filter((p) =>
        [p.title, p.location, p.clientName, p.projectType].some((v) =>
          v?.toLowerCase().includes(q),
        ),
      )
    }

    return list
  }, [projects, statusFilter, clientFilter, search])

  function openAdd() {
    setEditingId(null)
    setForm(BLANK)
    setFormError(null)
    setModalOpen(true)
  }

  function openEdit(project: Project) {
    setEditingId(project.projectID)
    setForm({
      title: project.title,
      clientID: String(project.clientID),
      projectType: project.projectType,
      areaSize: project.areaSize,
      location: project.location,
      description: project.description ?? '',
      startDate: project.startDate ?? '',
      expectedEndDate: project.expectedEndDate ?? '',
      budget: String(project.budget),
    })
    setFormError(null)
    setModalOpen(true)
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault()
    setFormError(null)

    if (!form.clientID) {
      setFormError('Choose a client for this project.')
      return
    }

    setSaving(true)

    const payload = {
      title: form.title,
      clientID: Number(form.clientID),
      projectType: form.projectType,
      areaSize: form.areaSize,
      location: form.location,
      description: form.description || null,
      startDate: form.startDate || null,
      expectedEndDate: form.expectedEndDate || null,
      budget: Number(form.budget || 0),
    }

    try {
      if (editingId === null) {
        await api.post('/api/projects', payload)
        showToast('Project added.')
      } else {
        await api.put(`/api/projects/${editingId}`, payload)
        showToast('Project updated.')
      }
      setModalOpen(false)
      setDetail(null)
      load(true)
    } catch (err) {
      setFormError(errorMessage(err, 'Could not save the project.'))
    } finally {
      setSaving(false)
    }
  }

  async function handleStatus(project: Project, status: string) {
    if (busy) return
    setBusy(true)
    try {
      await api.put(`/api/projects/${project.projectID}/status`, { status })
      showToast(`${project.title} is now ${status.toLowerCase()}.`)
      setDetail(null)
      load(true)
    } catch (err) {
      showToast(errorMessage(err, 'Could not change the status.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(project: Project) {
    if (busy) return
    setBusy(true)
    try {
      const res = await api.delete<{ pendingApproval?: boolean }>(
        `/api/projects/${project.projectID}`,
      )

      if (res.data?.pendingApproval) {
        showToast('Sent for approval.', 'warn')
      } else {
        showToast('Project deleted.', 'error')
      }

      setConfirmDelete(null)
      setDetail(null)
      load(true)
    } catch (err) {
      showToast(errorMessage(err, 'Could not delete the project.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  const statCards: StatCard<StatusFilter>[] = [
    { key: 'All', label: 'Total Projects', value: stats.total, Icon: Building2, tone: 'brand' },
    { key: 'In Progress', label: 'In Progress', value: stats.inProgress, Icon: Clock, tone: 'warn' },
    { key: 'Completed', label: 'Completed', value: stats.completed, Icon: CheckCircle2, tone: 'success' },
  ]

  const existingTypes = useMemo(
    () => Array.from(new Set(projects.map((p) => p.projectType).filter(Boolean))).sort(),
    [projects],
  )

  return (
    <AppLayout title="Projects">
      <StatCards
        cards={statCards}
        active={statusFilter}
        onPick={setStatusFilter}
        loading={loading}
        extra={
          // Money committed to work still running. It sits with the counters
          // but is not one: there is no list of projects it would filter to.
          <div className="flex flex-col items-center gap-2 rounded-card border-2 border-line bg-card p-3.5 text-center sm:flex-row sm:gap-4 sm:px-6 sm:py-5 sm:text-left">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-purple/10 text-purple sm:h-[52px] sm:w-[52px] sm:rounded-card">
              <Wallet className="h-[18px] w-[18px] sm:h-6 sm:w-6" />
            </span>
            <span className="min-w-0">
              <span className="block font-heading text-[20px] leading-none font-extrabold text-ink sm:text-[24px]">
                {loading ? '' : moneyShort(stats.activeBudget)}
              </span>
              <span className="mt-0.5 block text-xs text-muted sm:mt-1 sm:text-[13.5px]">
                Active Budget
              </span>
              {!loading && stats.activeBudget > 0 && (
                <span className="mt-0.5 hidden text-[11px] text-subtle lg:block">
                  {moneyFull(stats.activeBudget)}{' '}
                  <span className="text-subtle">({amountInWords(stats.activeBudget)})</span>
                </span>
              )}
            </span>
          </div>
        }
      />

      {/* Toolbar */}
      <div className="mb-6 flex flex-wrap items-stretch gap-3.5 sm:items-center">
        <div className="flex min-w-[240px] flex-1 items-center gap-2.5 rounded-[10px] border border-line bg-card px-4">
          <Search size={18} className="shrink-0 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, client, type or location..."
            autoComplete="off"
            className="flex-1 bg-transparent py-[13px] text-[14.5px] text-ink outline-none placeholder:text-subtle"
          />
        </div>

        <select
          value={clientFilter}
          onChange={(e) => setClientFilter(e.target.value)}
          className="min-w-[160px] rounded-[10px] border border-line bg-card px-4 py-[13px] text-sm font-medium text-ink outline-none focus:border-brand"
        >
          <option value="All">All Clients</option>
          {clients.map((c) => (
            <option key={c.clientID} value={c.clientID}>
              {c.fullName}
            </option>
          ))}
        </select>

        <button
          onClick={openAdd}
          className="flex items-center justify-center gap-2 rounded-[10px] bg-brand px-[22px] py-[13px] text-[14.5px] font-semibold text-white transition hover:-translate-y-px hover:bg-brand-dark"
        >
          <Plus size={18} strokeWidth={2.5} />
          Add Project
        </button>
      </div>

      {listError && (
        <div className="mb-4 rounded-[10px] bg-error/10 px-4 py-3 text-sm text-error">{listError}</div>
      )}

      {/* Cards */}
      {loading ? (
        <p className="py-16 text-center text-muted">Loading...</p>
      ) : filtered.length === 0 ? (
        <EmptyState
          Icon={Building2}
          title={projects.length === 0 ? 'No projects yet' : 'No projects match your filters'}
          text={
            projects.length === 0
              ? 'Create your first project to get started.'
              : 'Try adjusting your search or filters.'
          }
        />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(360px,1fr))] gap-5">
          {filtered.map((p) => (
            <div
              key={p.projectID}
              className="flex flex-col rounded-card border border-line bg-card px-5 pt-5 pb-4 transition hover:-translate-y-[3px] hover:shadow-lg"
            >
              <div className="mb-3 flex items-start justify-between gap-3">
                <Badge tone={statusTone(p.status)}>{p.status}</Badge>
                <span className="text-right text-[13px] font-medium text-brand">
                  {p.projectType}
                </span>
              </div>

              <h4 className="mb-3.5 font-heading text-[19px] leading-snug font-bold text-ink">
                {p.title}
              </h4>

              {/* How far along. This is the part the card exists for. */}
              <div className="mb-4">
                <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                  <span className="truncate text-muted">
                    {p.currentPhase ?? (p.phaseCount === 0 ? 'No phases yet' : 'All phases done')}
                  </span>
                  <span className="shrink-0 font-semibold text-ink">
                    {p.progress}%
                    <span className="ml-1.5 font-normal text-subtle">
                      {p.completedPhases}/{p.phaseCount}
                    </span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-hover">
                  <div
                    className={[
                      'h-full rounded-full transition-[width]',
                      p.status === 'Cancelled' ? 'bg-line-strong' : 'bg-brand',
                    ].join(' ')}
                    style={{ width: `${p.progress}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2.5 border-t border-line pt-3.5">
                <InfoRow align="left" icon={<User size={15} />}>{p.clientName}</InfoRow>
                <InfoRow align="left" icon={<Home size={15} />}>{p.areaSize}</InfoRow>
                <InfoRow align="left" icon={<MapPin size={15} />}>{p.location}</InfoRow>
                <InfoRow align="left" icon={<Wallet size={15} />}>
                  <span className="font-semibold text-ink">{moneyShort(p.budget)}</span>
                  <span className="text-subtle">({moneyFull(p.budget)})</span>
                </InfoRow>
                <InfoRow align="left" icon={<CalendarRange size={15} />}>
                  {dateRange(p.startDate, p.expectedEndDate)}
                </InfoRow>
              </div>

              <div className="mt-auto flex gap-2 border-t border-line pt-3.5">
                <button
                  onClick={() => setDetail(p)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-line bg-card py-2 text-[13px] font-semibold text-ink transition hover:border-brand hover:text-brand"
                >
                  <Eye size={14} />
                  View
                </button>
                {/* A cancelled project is read only until it is reopened */}
                {p.status !== 'Cancelled' && (
                  <button
                    onClick={() => openEdit(p)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-line bg-card py-2 text-[13px] font-semibold text-ink transition hover:border-brand hover:text-brand"
                  >
                    <Pencil size={14} />
                    Edit
                  </button>
                )}
                <button
                  onClick={() => setConfirmDelete(p)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-error/40 bg-card py-2 text-[13px] font-semibold text-error transition hover:bg-error/10"
                >
                  <Trash2 size={14} />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <p className="mt-4 text-sm text-subtle">{filtered.length} project(s)</p>
      )}

      {/* Detail */}
      {detail && (
        <Overlay onClose={() => setDetail(null)}>
          <div className="relative max-h-[85vh] w-full max-w-[520px] overflow-y-auto rounded-card bg-card px-7 pt-8 pb-7">
            <CloseButton onClick={() => setDetail(null)} />

            <div className="mb-[22px]">
              <div className="mb-2.5 flex flex-wrap items-center gap-2">
                <Badge tone={statusTone(detail.status)}>{detail.status}</Badge>
                <span className="text-xs font-medium text-subtle">{detail.projectType}</span>
              </div>
              <h3 className="font-heading text-[21px] font-bold text-ink">{detail.title}</h3>
              <p className="mt-1 text-sm text-muted">{detail.clientName}</p>
            </div>

            <div className="mb-[22px] rounded-[10px] bg-page px-[18px] py-2">
              <DetailRow label="Area">{detail.areaSize}</DetailRow>
              <DetailRow label="Location">{detail.location}</DetailRow>
              <DetailRow label="Budget">
                {moneyShort(detail.budget)} ({moneyFull(detail.budget)})
              </DetailRow>
              <DetailRow label="Dates">{dateRange(detail.startDate, detail.expectedEndDate)}</DetailRow>
              <DetailRow label="Progress">
                {detail.progress}% ({detail.completedPhases}/{detail.phaseCount} phases)
              </DetailRow>
              {detail.description && (
                <DetailRow label="Description">{detail.description}</DetailRow>
              )}
            </div>

            {/* Phases, read only for now */}
            <div className="mb-[22px]">
              <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold tracking-[0.5px] text-muted uppercase">
                <Layers size={14} />
                Phases
              </div>

              {detail.phases.length === 0 ? (
                <p className="rounded-[10px] border border-dashed border-line-strong px-4 py-5 text-center text-sm text-subtle">
                  No phases planned yet.
                </p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {detail.phases.map((phase) => (
                    <div
                      key={phase.phaseID}
                      className="rounded-[10px] border border-line px-4 py-3"
                    >
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-ink">{phase.name}</span>
                        <span className="text-xs font-semibold text-muted">{phase.progress}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-hover">
                        <div
                          className={[
                            'h-full rounded-full',
                            phase.status === 'Completed' ? 'bg-success' : 'bg-brand',
                          ].join(' ')}
                          style={{ width: `${phase.progress}%` }}
                        />
                      </div>
                      <span className="mt-1 block text-[11px] text-subtle">{phase.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex gap-2.5">
              <button
                onClick={() => {
                  openEdit(detail)
                  setDetail(null)
                }}
                className="flex flex-1 items-center justify-center gap-[7px] rounded-[10px] border border-line bg-card px-2 py-[11px] text-sm font-semibold text-ink transition hover:border-brand hover:text-brand"
              >
                <Pencil size={16} />
                Edit
              </button>
              <button
                onClick={() => setConfirmDelete(detail)}
                className="flex flex-1 items-center justify-center gap-[7px] rounded-[10px] border border-error/40 bg-card px-2 py-[11px] text-sm font-semibold text-error transition hover:bg-error/10"
              >
                <Trash2 size={16} />
                Delete
              </button>
            </div>

            {/* Where a project is put on hold, finished or called off */}
            <div className="mt-2.5 flex flex-wrap gap-2.5">
              {STATUSES.filter((s) => s !== detail.status).map((s) => (
                <button
                  key={s}
                  onClick={() => handleStatus(detail, s)}
                  disabled={busy}
                  className="flex-1 rounded-[10px] border border-line-strong bg-raised px-2 py-2 text-xs font-semibold text-muted transition hover:border-brand hover:bg-brand-soft hover:text-brand disabled:opacity-60"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </Overlay>
      )}

      {confirmDelete && (
        <ConfirmDelete
          question="Delete this project?"
          name={confirmDelete.title}
          note="will be permanently deleted, along with its phases. This cannot be undone."
          busy={busy}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => handleDelete(confirmDelete)}
        />
      )}

      {/* Add / edit form */}
      <Modal
        open={modalOpen}
        title={editingId === null ? 'Add project' : 'Edit project'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave}>
          {formError && (
            <div className="mb-4 rounded-[10px] border border-error/25 bg-error/8 px-3.5 py-2.5 text-sm text-error">
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field label="Title" required>
                <input
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                  maxLength={100}
                  placeholder="Gulberg Plaza"
                  className={inputClass}
                />
              </Field>
            </div>

            <Field label="Client" required>
              <select
                value={form.clientID}
                onChange={(e) => setForm({ ...form, clientID: e.target.value })}
                required
                className={inputClass}
              >
                <option value="">Select a client</option>
                {clients.map((c) => (
                  <option key={c.clientID} value={c.clientID}>
                    {c.fullName}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Project type" required>
              <input
                value={form.projectType}
                onChange={(e) => setForm({ ...form, projectType: e.target.value })}
                required
                maxLength={50}
                list="acc-project-types"
                placeholder="Plaza"
                className={inputClass}
              />
              <datalist id="acc-project-types">
                {existingTypes.map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </Field>

            <Field label="Area size" required>
              <input
                value={form.areaSize}
                onChange={(e) => setForm({ ...form, areaSize: e.target.value })}
                required
                maxLength={50}
                placeholder="10 Marla"
                className={inputClass}
              />
            </Field>

            <Field label="Budget (PKR)" required>
              <input
                type="number"
                min={0}
                step="1000"
                value={form.budget}
                onChange={(e) => setForm({ ...form, budget: e.target.value })}
                required
                className={inputClass}
              />
            </Field>

            <div className="sm:col-span-2">
              <Field label="Location" required>
                <input
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  required
                  maxLength={255}
                  placeholder="Gulberg III, Lahore"
                  className={inputClass}
                />
              </Field>
            </div>

            <Field label="Start date">
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                className={inputClass}
              />
            </Field>

            <Field label="Expected end date">
              <input
                type="date"
                value={form.expectedEndDate}
                onChange={(e) => setForm({ ...form, expectedEndDate: e.target.value })}
                className={inputClass}
              />
            </Field>

            <div className="sm:col-span-2">
              <Field label="Description">
                <textarea
                  rows={2}
                  maxLength={500}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className={`${inputClass} resize-none`}
                />
              </Field>
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-[10px] border border-line px-4 py-2 text-sm text-muted transition hover:bg-hover hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-[10px] bg-brand px-5 py-2 text-sm font-medium text-white transition hover:bg-brand-dark disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingId === null ? 'Add project' : 'Save changes'}
            </button>
          </div>
        </form>
      </Modal>

      {toast && <ToastBox toast={toast} />}
    </AppLayout>
  )
}
