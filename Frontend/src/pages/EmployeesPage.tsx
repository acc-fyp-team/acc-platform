import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  MapPin,
  Pause,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users as UsersIcon,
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
  formatPhone,
  initial,
  inputClass,
  type StatCard,
  type Toast,
} from '../components/ListUI'
import Pagination, { usePagination } from '../components/Pagination'
import { SkeletonCards } from '../components/Skeleton'
import { api, errorMessage } from '../lib/api'

type Employee = {
  employeeID: number
  fullName: string
  phone: string
  secondaryPhone: string | null
  cnic: string | null
  email: string | null
  address: string | null
  city: string | null
  designation: string
  joiningDate: string | null
  status: string
}

type StatusFilter = 'All' | 'Active' | 'Inactive'

const BLANK = {
  fullName: '',
  phone: '',
  secondaryPhone: '',
  cnic: '',
  email: '',
  address: '',
  city: '',
  designation: '',
  joiningDate: '',
  status: 'Active',
}

// The API sends a full timestamp; the date input and the detail rows want the
// day on its own.
const dayOnly = (value: string | null) => (value ? value.split('T')[0] : '')

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<string | null>(null)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All')
  const [designationFilter, setDesignationFilter] = useState('All')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState(BLANK)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [detail, setDetail] = useState<Employee | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Employee | null>(null)
  const [busy, setBusy] = useState(false)

  const [toast, setToast] = useState<Toast | null>(null)
  const showToast = (text: string, tone: Toast['tone'] = 'success') => setToast({ text, tone })

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3000)
    return () => clearTimeout(timer)
  }, [toast])

  // The whole list is loaded and then filtered here, because the three counters
  // at the top describe every employee, not just the ones currently shown.
  const load = (quiet = false) => {
    if (!quiet) setLoading(true)
    api
      .get<Employee[]>('/api/employees')
      .then((res) => {
        setEmployees(res.data)
        setListError(null)
      })
      .catch((err) => setListError(errorMessage(err, 'Could not load employees.')))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  const stats = useMemo(
    () => ({
      total: employees.length,
      active: employees.filter((e) => e.status === 'Active').length,
      inactive: employees.filter((e) => e.status !== 'Active').length,
    }),
    [employees],
  )

  const designations = useMemo(
    () => Array.from(new Set(employees.map((e) => e.designation).filter(Boolean))).sort(),
    [employees],
  )

  const filtered = useMemo(() => {
    let list = [...employees]

    if (statusFilter !== 'All') list = list.filter((e) => e.status === statusFilter)
    if (designationFilter !== 'All')
      list = list.filter((e) => e.designation === designationFilter)

    const q = search.trim().toLowerCase()
    if (q) {
      list = list.filter((e) =>
        [e.fullName, e.phone, e.secondaryPhone, e.cnic, e.city, e.email, e.designation].some(
          (v) => v?.toLowerCase().includes(q),
        ),
      )
    }

    // Inactive employees sit at the end of the list.
    list.sort((a, b) => (a.status === 'Active' ? 0 : 1) - (b.status === 'Active' ? 0 : 1))
    return list
  }, [employees, statusFilter, designationFilter, search])

  const paging = usePagination(filtered, {
    resetKey: `${search}|${designationFilter}|${statusFilter}`,
    getId: (e) => e.employeeID,
  })

  function openAdd() {
    setEditingId(null)
    setForm(BLANK)
    setFormError(null)
    setModalOpen(true)
  }

  function openEdit(employee: Employee) {
    setEditingId(employee.employeeID)
    setForm({
      fullName: employee.fullName,
      phone: employee.phone,
      secondaryPhone: employee.secondaryPhone ?? '',
      cnic: employee.cnic ?? '',
      email: employee.email ?? '',
      address: employee.address ?? '',
      city: employee.city ?? '',
      designation: employee.designation,
      joiningDate: dayOnly(employee.joiningDate),
      status: employee.status,
    })
    setFormError(null)
    setModalOpen(true)
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault()
    setFormError(null)
    setSaving(true)

    // Empty optional fields go as null, not as empty strings.
    const payload = {
      ...form,
      secondaryPhone: form.secondaryPhone || null,
      cnic: form.cnic || null,
      email: form.email || null,
      address: form.address || null,
      city: form.city || null,
      joiningDate: form.joiningDate || null,
    }

    try {
      if (editingId === null) {
        await api.post('/api/employees', payload)
        showToast('Employee added.')
      } else {
        await api.put(`/api/employees/${editingId}`, payload)
        showToast('Employee updated.')
      }
      setModalOpen(false)
      setDetail(null)
      load(true)
    } catch (err) {
      setFormError(errorMessage(err, 'Could not save the employee.'))
    } finally {
      setSaving(false)
    }
  }

  async function handleToggleStatus(employee: Employee) {
    if (busy) return
    setBusy(true)
    const nextStatus = employee.status === 'Active' ? 'Inactive' : 'Active'

    try {
      await api.put(`/api/employees/${employee.employeeID}`, {
        ...employee,
        status: nextStatus,
        joiningDate: dayOnly(employee.joiningDate) || null,
      })
      showToast(
        `${employee.fullName} marked ${nextStatus.toLowerCase()}.`,
        nextStatus === 'Active' ? 'success' : 'warn',
      )
      setDetail(null)
      load(true)
    } catch (err) {
      showToast(errorMessage(err, 'Could not update status.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(employee: Employee) {
    if (busy) return
    setBusy(true)
    try {
      const res = await api.delete<{ pendingApproval?: boolean }>(
        `/api/employees/${employee.employeeID}`,
      )

      // A user whose Delete permission is marked "approval needed" does not
      // remove the employee; the API answers that a request was raised instead.
      if (res.data?.pendingApproval) {
        showToast('Sent for approval.', 'warn')
      } else {
        showToast('Employee deleted.', 'error')
      }

      setConfirmDelete(null)
      setDetail(null)
      load(true)
    } catch (err) {
      showToast(errorMessage(err, 'Could not delete the employee.'), 'error')
    } finally {
      setBusy(false)
    }
  }

  const statCards: StatCard<StatusFilter>[] = [
    { key: 'All', label: 'Total Employees', value: stats.total, Icon: UsersIcon, tone: 'brand' },
    { key: 'Active', label: 'Active', value: stats.active, Icon: UserCheck, tone: 'success' },
    { key: 'Inactive', label: 'Inactive', value: stats.inactive, Icon: Pause, tone: 'error' },
  ]

  return (
    <AppLayout title="Employee Management">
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
            placeholder="Search by name, phone, CNIC, or city..."
            autoComplete="off"
            className="flex-1 bg-transparent py-[13px] text-[14.5px] text-ink outline-none placeholder:text-subtle"
          />
        </div>

        <select
          value={designationFilter}
          onChange={(e) => setDesignationFilter(e.target.value)}
          className="min-w-[170px] rounded-[10px] border border-line bg-card px-4 py-[13px] text-sm font-medium text-ink outline-none focus:border-brand"
        >
          <option value="All">All Designations</option>
          {designations.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <button
          onClick={openAdd}
          className="flex items-center justify-center gap-2 rounded-[10px] bg-brand px-[22px] py-[13px] text-[14.5px] font-semibold text-white transition hover:-translate-y-px hover:bg-brand-dark"
        >
          <Plus size={18} strokeWidth={2.5} />
          Add Employee
        </button>
      </div>

      {listError && (
        <div className="mb-4 rounded-[10px] bg-error/10 px-4 py-3 text-sm text-error">
          {listError}
        </div>
      )}

      {/* Cards */}
      {loading ? (
        <SkeletonCards />
      ) : filtered.length === 0 ? (
        <EmptyState
          Icon={UsersIcon}
          title={employees.length === 0 ? 'No employees yet' : 'No employees match your filters'}
          text={
            employees.length === 0
              ? 'Add your first employee to get started.'
              : 'Try adjusting your search or filters.'
          }
        />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-5">
          {paging.pageItems.map((e) => {
            const isActive = e.status === 'Active'

            return (
              <div
                key={e.employeeID}
                onClick={() => setDetail(e)}
                className={[
                  'group relative cursor-pointer rounded-card border border-line p-4 text-center transition',
                  'sm:px-6 sm:pt-7 sm:pb-6',
                  'hover:-translate-y-[3px] hover:shadow-lg',
                  isActive ? 'bg-card' : 'bg-page opacity-60 hover:opacity-80',
                ].join(' ')}
              >
                <button
                  onClick={(event) => {
                    event.stopPropagation()
                    openEdit(e)
                  }}
                  aria-label="Edit"
                  className="acc-hover-only absolute top-3.5 right-3.5 flex h-8 w-8 items-center justify-center rounded-[10px] bg-page text-muted opacity-0 transition group-hover:opacity-100 hover:bg-brand hover:text-white"
                >
                  <Pencil size={15} />
                </button>

                <div className="mx-auto mb-3.5 flex h-[72px] w-[72px] items-center justify-center rounded-full bg-gradient-to-br from-brand to-brand-dark text-[28px] font-bold text-white">
                  {initial(e.fullName)}
                </div>

                <h4 className="mb-2.5 font-heading text-[17px] font-bold text-ink">{e.fullName}</h4>

                <div className="mb-4 flex flex-wrap justify-center gap-1.5">
                  <Badge>{e.designation}</Badge>
                  {!isActive && <Badge tone="error">Inactive</Badge>}
                </div>

                <div className="flex flex-col gap-2 border-t border-line pt-3.5">
                  <InfoRow icon={<Phone size={14} />}>{formatPhone(e.phone)}</InfoRow>
                  {e.city && <InfoRow icon={<MapPin size={14} />}>{e.city}</InfoRow>}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {!loading && filtered.length > 0 && <Pagination {...paging} label="employees" />}

      {/* Detail */}
      {detail && (
        <Overlay onClose={() => setDetail(null)}>
          <div className="relative w-full max-w-[460px] rounded-card bg-card px-7 pt-8 pb-7">
            <CloseButton onClick={() => setDetail(null)} />

            <div className="mb-[22px] text-center">
              <div className="mx-auto mb-3.5 flex h-[84px] w-[84px] items-center justify-center rounded-full bg-gradient-to-br from-brand to-brand-dark text-[32px] font-bold text-white">
                {initial(detail.fullName)}
              </div>
              <h3 className="mb-2.5 font-heading text-[21px] font-bold text-ink">
                {detail.fullName}
              </h3>
              <div className="flex flex-wrap justify-center gap-1.5">
                <Badge>{detail.designation}</Badge>
                <Badge tone={detail.status === 'Active' ? 'success' : 'error'}>
                  {detail.status}
                </Badge>
              </div>
            </div>

            <div className="mb-[22px] rounded-[10px] bg-page px-[18px] py-2">
              <DetailRow label="Phone">{formatPhone(detail.phone)}</DetailRow>
              {detail.secondaryPhone && (
                <DetailRow label="Secondary">{formatPhone(detail.secondaryPhone)}</DetailRow>
              )}
              {detail.cnic && <DetailRow label="CNIC">{detail.cnic}</DetailRow>}
              {detail.email && <DetailRow label="Email">{detail.email}</DetailRow>}
              {detail.city && <DetailRow label="City">{detail.city}</DetailRow>}
              {detail.address && <DetailRow label="Address">{detail.address}</DetailRow>}
              {detail.joiningDate && (
                <DetailRow label="Joined">{dayOnly(detail.joiningDate)}</DetailRow>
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
                onClick={() => handleToggleStatus(detail)}
                disabled={busy}
                className={[
                  'flex-1 rounded-[10px] border bg-card px-2 py-[11px] text-sm font-semibold transition disabled:opacity-60',
                  detail.status === 'Active'
                    ? 'border-line-strong text-muted hover:bg-page'
                    : 'border-success/40 text-success hover:bg-success/10',
                ].join(' ')}
              >
                {busy ? 'Saving...' : detail.status === 'Active' ? 'Disable' : 'Enable'}
              </button>
              <button
                onClick={() => setConfirmDelete(detail)}
                className="flex flex-1 items-center justify-center gap-[7px] rounded-[10px] border border-error/40 bg-card px-2 py-[11px] text-sm font-semibold text-error transition hover:bg-error/10"
              >
                <Trash2 size={16} />
                Delete
              </button>
            </div>
          </div>
        </Overlay>
      )}

      {confirmDelete && (
        <ConfirmDelete
          question="Delete this employee?"
          name={confirmDelete.fullName}
          note="will be permanently deleted. This cannot be undone."
          busy={busy}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() => handleDelete(confirmDelete)}
        />
      )}

      {/* Add / edit form */}
      <Modal
        open={modalOpen}
        title={editingId === null ? 'Add employee' : 'Edit employee'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave}>
          {formError && (
            <div className="mb-4 rounded-[10px] border border-error/25 bg-error/8 px-3.5 py-2.5 text-sm text-error">
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" required>
              <input
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                required
                maxLength={50}
                className={inputClass}
              />
            </Field>

            <Field label="Designation" required>
              <input
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                required
                maxLength={50}
                list="acc-designations"
                placeholder="Site Engineer"
                className={inputClass}
              />
              <datalist id="acc-designations">
                {designations.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </Field>

            <Field label="Phone" required>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
                maxLength={15}
                placeholder="03001234567"
                className={inputClass}
              />
            </Field>

            <Field label="Secondary phone">
              <input
                value={form.secondaryPhone}
                onChange={(e) => setForm({ ...form, secondaryPhone: e.target.value })}
                maxLength={15}
                className={inputClass}
              />
            </Field>

            <Field label="CNIC">
              <input
                value={form.cnic}
                onChange={(e) => setForm({ ...form, cnic: e.target.value })}
                maxLength={15}
                placeholder="3520212345671"
                className={inputClass}
              />
            </Field>

            <Field label="Email">
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                maxLength={100}
                className={inputClass}
              />
            </Field>

            <Field label="City">
              <input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                maxLength={50}
                className={inputClass}
              />
            </Field>

            <Field label="Joining date">
              <input
                type="date"
                value={form.joiningDate}
                onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                className={inputClass}
              />
            </Field>

            <div className="sm:col-span-2">
              <Field label="Address">
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  maxLength={255}
                  className={inputClass}
                />
              </Field>
            </div>

            <Field label="Status" required>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className={inputClass}
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </Field>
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
              {saving ? 'Saving...' : editingId === null ? 'Add employee' : 'Save changes'}
            </button>
          </div>
        </form>
      </Modal>

      {toast && <ToastBox toast={toast} />}
    </AppLayout>
  )
}
