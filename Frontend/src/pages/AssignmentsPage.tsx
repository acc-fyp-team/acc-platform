import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Flag,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import AppLayout from '../components/AppLayout'
import Modal from '../components/Modal'
import {
  Badge,
  EmptyState,
  Field,
  StatCards,
  ToastBox,
  asDate,
  initial,
  inputClass,
  moneyFull,
  type StatCard,
  type Toast,
} from '../components/ListUI'
import { SkeletonCards } from '../components/Skeleton'
import { api, errorMessage } from '../lib/api'

type Assignment = {
  assignmentID: number
  employeeID: number
  employeeName: string
  projectID: number
  projectTitle: string
  role: string
  wageType: string
  wageAmount: number
  startDate: string
  endDate: string | null
  status: string
  notes: string | null
}

type Options = {
  employees: { employeeID: number; fullName: string; designation: string }[]
  projects: { projectID: number; title: string }[]
}

type StatusFilter = 'All' | 'Active' | 'Completed'

const BLANK = {
  employeeID: '',
  projectID: '',
  role: '',
  wageType: 'Daily',
  wageAmount: '',
  startDate: '',
  endDate: '',
  status: 'Active',
  notes: '',
}

// How the wage reads under the amount, so "1,200" is never ambiguous.
const wageSuffix = (type: string) =>
  type === 'Monthly'
    ? '/month \u00b7 Monthly'
    : type === 'Contract'
      ? '(contract) \u00b7 Contract'
      : '/day \u00b7 Daily'

export default function AssignmentsPage() {
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [options, setOptions] = useState<Options>({ employees: [], projects: [] })
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All')
  const [projectFilter, setProjectFilter] = useState('All')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState(BLANK)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [confirmEnd, setConfirmEnd] = useState<Assignment | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Assignment | null>(null)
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
      .get<Assignment[]>('/api/assignments')
      .then((res) => {
        setAssignments(res.data)
        setListError(null)
      })
      .catch((err) => setListError(errorMessage(err, 'Could not load assignments.')))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
    api
      .get<Options>('/api/assignments/options')
      .then((res) => setOptions(res.data))
      .catch(() => setOptions({ employees: [], projects: [] }))
  }, [])

  const stats = useMemo(
    () => ({
      total: assignments.length,
      active: assignments.filter((a) => a.status === 'Active').length,
      completed: assignments.filter((a) => a.status === 'Completed').length,
    }),
    [assignments],
  )

  const filtered = useMemo(() => {
    let list = assignments

    if (statusFilter !== 'All') list = list.filter((a) => a.status === statusFilter)
    if (projectFilter !== 'All') list = list.filter((a) => String(a.projectID) === projectFilter)

    const q = search.trim().toLowerCase()
    if (q) {
      list = list.filter((a) =>
        [a.employeeName, a.projectTitle, a.role].some((v) => v?.toLowerCase().includes(q)),
      )
    }

    return list
  }, [assignments, statusFilter, projectFilter, search])

  function openAdd() {
    setEditingId(null)
    setForm(BLANK)
    setFormError(null)
    setModalOpen(true)
  }

  function openEdit(a: Assignment) {
    setEditingId(a.assignmentID)
    setForm({
      employeeID: String(a.employeeID),
      projectID: String(a.projectID),
      role: a.role,
      wageType: a.wageType,
      wageAmount: String(a.wageAmount),
      startDate: a.startDate,
      endDate: a.endDate ?? '',
      status: a.status,
      notes: a.notes ?? '',
    })
    setFormError(null)
    setModalOpen(true)
  }

  // Picking a person fills in the role from their designation, which is what
  // the placement is recorded as unless it is typed over.
  function pickEmployee(value: string) {
    const person = options.employees.find((e) => String(e.employeeID) === value)
    setForm((f) => ({
      ...f,
      employeeID: value,
      role: person && !f.role.trim() ? person.designation : f.role,
    }))
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault()
    setFormError(null)
    setSaving(true)

    const payload = {
      employeeID: Number(form.employeeID),
      projectID: Number(form.projectID),
      role: form.role.trim() || null,
      wageType: form.wageType,
      wageAmount: Number(form.wageAmount || 0),
      startDate: form.startDate,
      endDate: form.endDate || null,
      status: form.status,
      notes: form.notes || null,
    }

    try {
      if (editingId === null) {
        await api.post('/api/assignments', payload)
        showToast('Worker assigned.')
      } else {
        await api.put(`/api/assignments/${editingId}`, payload)
        showToast('Assignment updated.')
      }
      setModalOpen(false)
      load(true)
    } catch (err) {
      setFormError(errorMessage(err, 'Could not save the assignment.'))
    } finally {
      setSaving(false)
    }
  }

  async function endAssignment(a: Assignment) {
    if (busy) return
    setBusy(true)
    try {
      await api.post(`/api/assignments/${a.assignmentID}/end`)
      showToast(`${a.employeeName}'s placement ended.`, 'warn')
      setConfirmEnd(null)
      load(true)
    } catch (err) {
      showToast(errorMessage(err, 'Could not end the assignment.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function deleteAssignment(a: Assignment) {
    if (busy) return
    setBusy(true)
    try {
      const res = await api.delete<{ pendingApproval?: boolean }>(
        `/api/assignments/${a.assignmentID}`,
      )

      if (res.data?.pendingApproval) {
        showToast('Sent for approval.', 'warn')
      } else {
        showToast('Assignment deleted.', 'error')
      }

      setConfirmDelete(null)
      load(true)
    } catch (err) {
      showToast(errorMessage(err, 'Could not delete the assignment.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  const statCards: StatCard<StatusFilter>[] = [
    {
      key: 'All',
      label: 'Total Assignments',
      value: stats.total,
      Icon: CalendarDays,
      tone: 'brand',
    },
    { key: 'Active', label: 'Active', value: stats.active, Icon: CheckCircle2, tone: 'success' },
    { key: 'Completed', label: 'Completed', value: stats.completed, Icon: Clock, tone: 'info' },
  ]

  return (
    <AppLayout title="Assignments">
      <StatCards
        cards={statCards}
        active={statusFilter}
        onPick={setStatusFilter}
        loading={loading}
      />

      {/* Toolbar */}
      <div className="mb-6 flex flex-wrap items-stretch gap-3.5 sm:items-center">
        <div className="flex min-w-[240px] flex-1 items-center gap-2.5 rounded-[10px] border border-line bg-card px-4">
          <Search size={18} className="shrink-0 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by employee or project..."
            autoComplete="off"
            className="flex-1 bg-transparent py-[13px] text-[14.5px] text-ink outline-none placeholder:text-subtle"
          />
        </div>

        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="min-w-[180px] rounded-[10px] border border-line bg-card px-4 py-[13px] text-sm font-medium text-ink outline-none focus:border-brand"
        >
          <option value="All">All Projects</option>
          {options.projects.map((p) => (
            <option key={p.projectID} value={p.projectID}>
              {p.title}
            </option>
          ))}
        </select>

        <button
          onClick={openAdd}
          className="flex items-center justify-center gap-2 rounded-[10px] bg-brand px-[22px] py-[13px] text-[14.5px] font-semibold text-white transition hover:-translate-y-px hover:bg-brand-dark"
        >
          <Plus size={18} strokeWidth={2.5} />
          Assign Worker
        </button>
      </div>

      {listError && (
        <div className="mb-4 rounded-[10px] bg-error/10 px-4 py-3 text-sm text-error">
          {listError}
        </div>
      )}

      {loading ? (
        <SkeletonCards />
      ) : filtered.length === 0 ? (
        <EmptyState
          Icon={CalendarDays}
          title={
            assignments.length === 0 ? 'No assignments yet' : 'No assignments match your filters'
          }
          text={
            assignments.length === 0
              ? 'Assign a worker to a project to start tracking attendance against it.'
              : 'Try adjusting your search or filters.'
          }
        />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(300px,100%),1fr))] gap-5">
          {filtered.map((a) => {
            const active = a.status === 'Active'

            return (
              <div
                key={a.assignmentID}
                className={[
                  'relative rounded-card border border-l-4 border-line bg-card px-[22px] pt-5 pb-[18px] transition',
                  'hover:-translate-y-[3px] hover:shadow-lg',
                  active ? 'border-l-success' : 'border-l-info opacity-85 hover:opacity-100',
                ].join(' ')}
              >
                <div className="mb-4 flex items-center gap-3">
                  <div className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-brand-dark text-[19px] font-bold text-white">
                    {initial(a.employeeName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-heading text-base font-bold text-ink">
                      {a.employeeName}
                    </div>
                    <div className="mt-0.5 text-[12.5px] text-muted">{a.role}</div>
                  </div>
                  <Badge tone={active ? 'success' : 'info'}>{a.status}</Badge>
                </div>

                <div className="flex items-center gap-2 border-t border-line py-2.5 text-[13.5px] font-medium text-ink">
                  <Building2 size={15} className="shrink-0 text-brand" />
                  {a.projectTitle}
                </div>

                <div className="mb-3.5 flex items-baseline gap-2 rounded-[10px] border border-warning/25 bg-warning/12 px-3.5 py-2.5">
                  <strong className="font-heading text-lg font-extrabold text-warning-strong">
                    {moneyFull(a.wageAmount)}
                  </strong>
                  <span className="text-[12.5px] text-muted">{wageSuffix(a.wageType)}</span>
                </div>

                <div className="mb-4 flex items-center gap-2.5">
                  <div className="flex-1">
                    <span className="mb-[3px] block text-[10.5px] font-bold tracking-[0.5px] text-muted uppercase">
                      From
                    </span>
                    <strong className="text-[13.5px] font-semibold text-ink">
                      {asDate(a.startDate)}
                    </strong>
                  </div>
                  <div className="shrink-0 text-base text-muted">&rarr;</div>
                  <div className="flex-1">
                    <span className="mb-[3px] block text-[10.5px] font-bold tracking-[0.5px] text-muted uppercase">
                      To
                    </span>
                    <strong className="text-[13.5px] font-semibold text-ink">
                      {a.endDate ? asDate(a.endDate) : 'Ongoing'}
                    </strong>
                  </div>
                </div>

                {a.notes && (
                  <div className="mb-3.5 text-[12.5px] text-muted italic">"{a.notes}"</div>
                )}

                <div className="flex gap-2 border-t border-line pt-3.5">
                  {active && (
                    <button
                      onClick={() => setConfirmEnd(a)}
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-success/35 bg-card py-[9px] text-[13px] font-semibold text-success transition hover:bg-success/10"
                    >
                      <Flag size={14} />
                      End
                    </button>
                  )}
                  <button
                    onClick={() => openEdit(a)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-line bg-card py-[9px] text-[13px] font-semibold text-ink transition hover:border-brand hover:text-brand"
                  >
                    <Pencil size={14} />
                    Edit
                  </button>
                  <button
                    onClick={() => setConfirmDelete(a)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-[10px] border border-error/35 bg-card py-[9px] text-[13px] font-semibold text-error transition hover:bg-error/10"
                  >
                    <Trash2 size={14} />
                    Delete
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <p className="mt-4 text-sm text-subtle">{filtered.length} assignment(s)</p>
      )}

      {/* End */}
      {confirmEnd && (
        <div
          onClick={() => setConfirmEnd(null)}
          className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/50 p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] rounded-card bg-card px-7 py-8 text-center"
          >
            <span className="mx-auto mb-[18px] flex h-16 w-16 items-center justify-center rounded-full bg-success/12 text-success">
              <Flag size={30} />
            </span>

            <h3 className="mb-2.5 font-heading text-[19px] font-bold text-ink">
              End this assignment?
            </h3>
            <p className="mb-6 text-sm leading-relaxed text-muted">
              <strong className="text-ink">{confirmEnd.employeeName}</strong> will stop being
              counted on {confirmEnd.projectTitle} from today. Everything already recorded against
              the placement stays.
            </p>

            <div className="flex gap-3">
              <button
                onClick={() => setConfirmEnd(null)}
                className="flex-1 rounded-[10px] bg-page py-3 text-[14.5px] font-semibold text-muted transition hover:bg-hover"
              >
                Cancel
              </button>
              <button
                onClick={() => endAssignment(confirmEnd)}
                disabled={busy}
                className="flex-1 rounded-[10px] bg-success py-3 text-[14.5px] font-semibold text-white transition hover:brightness-95 disabled:opacity-60"
              >
                {busy ? 'Ending...' : 'End it'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete */}
      {confirmDelete && (
        <div
          onClick={() => setConfirmDelete(null)}
          className="fixed inset-0 z-[1500] flex items-center justify-center bg-black/50 p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] rounded-card bg-card px-7 py-8 text-center"
          >
            <span className="mx-auto mb-[18px] flex h-16 w-16 items-center justify-center rounded-full bg-error/10 text-error">
              <Trash2 size={30} />
            </span>

            <h3 className="mb-2.5 font-heading text-[19px] font-bold text-ink">
              Delete this assignment?
            </h3>
            <p className="mb-6 text-sm leading-relaxed text-muted">
              <strong className="text-ink">{confirmDelete.employeeName}</strong> on{' '}
              {confirmDelete.projectTitle} will be removed. Deleting is for a placement entered by
              mistake; to close one that ran its course, use End instead.
            </p>

            <div className="flex gap-3">
              <button
                onClick={() => setConfirmDelete(null)}
                className="flex-1 rounded-[10px] bg-page py-3 text-[14.5px] font-semibold text-muted transition hover:bg-hover"
              >
                Cancel
              </button>
              <button
                onClick={() => deleteAssignment(confirmDelete)}
                disabled={busy}
                className="flex-1 rounded-[10px] bg-error py-3 text-[14.5px] font-semibold text-white transition hover:brightness-90 disabled:opacity-60"
              >
                {busy ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / edit */}
      <Modal
        open={modalOpen}
        title={editingId === null ? 'Assign worker' : 'Edit assignment'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave}>
          {formError && (
            <div className="mb-4 rounded-[10px] border border-error/25 bg-error/8 px-3.5 py-2.5 text-sm text-error">
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Employee" required>
              <select
                value={form.employeeID}
                onChange={(e) => pickEmployee(e.target.value)}
                required
                className={inputClass}
              >
                <option value="">Select an employee</option>
                {options.employees.map((e) => (
                  <option key={e.employeeID} value={e.employeeID}>
                    {e.fullName} &mdash; {e.designation}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Project" required>
              <select
                value={form.projectID}
                onChange={(e) => setForm({ ...form, projectID: e.target.value })}
                required
                className={inputClass}
              >
                <option value="">Select a project</option>
                {options.projects.map((p) => (
                  <option key={p.projectID} value={p.projectID}>
                    {p.title}
                  </option>
                ))}
              </select>
            </Field>

            <div className="sm:col-span-2">
              <Field label="Role on this project">
                <input
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  maxLength={50}
                  placeholder="Taken from their designation"
                  className={inputClass}
                />
              </Field>
            </div>

            <Field label="Wage type" required>
              <select
                value={form.wageType}
                onChange={(e) => setForm({ ...form, wageType: e.target.value })}
                className={inputClass}
              >
                <option value="Daily">Daily</option>
                <option value="Monthly">Monthly</option>
                <option value="Contract">Contract</option>
              </select>
            </Field>

            <Field label="Wage amount (Rs.)" required>
              <input
                type="number"
                min="1"
                step="0.01"
                value={form.wageAmount}
                onChange={(e) => setForm({ ...form, wageAmount: e.target.value })}
                required
                className={inputClass}
              />
            </Field>

            <Field label="Start date" required>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                required
                className={inputClass}
              />
            </Field>

            <Field label="End date">
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                className={inputClass}
              />
            </Field>

            <Field label="Status" required>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className={inputClass}
              >
                <option value="Active">Active</option>
                <option value="Completed">Completed</option>
              </select>
            </Field>

            <div className="sm:col-span-2">
              <Field label="Notes">
                <input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  maxLength={255}
                  className={inputClass}
                />
              </Field>
            </div>
          </div>

          <p className="mt-3 text-xs text-subtle">
            Leave the end date empty while the placement is running. Marking it Completed without a
            date ends it today.
          </p>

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
              {saving ? 'Saving...' : editingId === null ? 'Assign' : 'Save changes'}
            </button>
          </div>
        </form>
      </Modal>

      {toast && <ToastBox toast={toast} />}
    </AppLayout>
  )
}
