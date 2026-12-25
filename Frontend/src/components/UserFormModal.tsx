import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import Modal from './Modal'
import { api, errorMessage } from '../lib/api'

export type UserRecord = {
  userID: number
  username: string
  email: string
  fullName: string
  role: string
  phone: string | null
  secondaryPhone: string | null
  bio: string | null
  profilePicture: string | null
  employeeID: number | null
  isActive: boolean
  // Set while the account is shut after too many failed sign-ins.
  lockedUntil: string | null
  lastLogin: string | null
  createdAt: string
  updatedAt: string
}

type EmployeeOption = { employeeID: number; fullName: string; designation: string }

const BLANK = {
  fullName: '',
  username: '',
  password: '',
  email: '',
  role: '',
  phone: '',
  secondaryPhone: '',
  employeeID: '',
}

const inputClass =
  'w-full rounded-[10px] border border-line-strong bg-card px-3 py-2 text-sm text-ink outline-none transition placeholder:text-subtle focus:border-brand focus:ring-4 focus:ring-brand/10'

// A Pakistani mobile number: eleven digits starting with 0. +92 counts as 0.
function isValidPhone(phone: string) {
  const raw = phone.trim().replace(/[\s-]/g, '')
  const normalised = raw.startsWith('+92') ? '0' + raw.slice(3) : raw
  return /^0\d{10}$/.test(normalised)
}

const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())

export default function UserFormModal({
  open,
  mode,
  initial,
  existingRoles,
  onClose,
  onSaved,
}: {
  open: boolean
  mode: 'add' | 'edit'
  initial: UserRecord | null
  existingRoles: string[]
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const [form, setForm] = useState(BLANK)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [employees, setEmployees] = useState<EmployeeOption[]>([])

  // Fill the form whenever the modal opens, so a cancelled edit never leaks
  // into the next one.
  useEffect(() => {
    if (!open) return
    setErrors({})
    setServerError(null)
    setForm(
      mode === 'edit' && initial
        ? {
            fullName: initial.fullName,
            username: initial.username,
            password: '',
            email: initial.email,
            role: initial.role,
            phone: initial.phone ?? '',
            secondaryPhone: initial.secondaryPhone ?? '',
            employeeID: initial.employeeID ? String(initial.employeeID) : '',
          }
        : BLANK,
    )
  }, [open, mode, initial])

  // The employee list lets an administrator tie a login to a staff record,
  // which is how Field View later works out whose site it is.
  useEffect(() => {
    if (!open) return
    api
      .get<EmployeeOption[]>('/api/employees')
      .then((res) => setEmployees(res.data))
      .catch(() => setEmployees([])) // the dropdown just stays empty
  }, [open])

  const setField = (field: keyof typeof BLANK, value: string) => {
    setForm((f) => ({ ...f, [field]: value }))
    if (errors[field]) setErrors((e) => ({ ...e, [field]: '' }))
  }

  // The same rules the server applies, checked here first so the user is told
  // straight away instead of after a round trip. The server still checks.
  function validate() {
    const e: Record<string, string> = {}

    if (!form.fullName.trim()) e.fullName = 'Full name is required.'

    if (!form.username.trim()) e.username = 'Username is required.'
    else if (form.username.trim().length < 3) e.username = 'Username must be at least 3 characters.'
    else if (/\s/.test(form.username.trim())) e.username = 'Username cannot contain spaces.'

    if (mode === 'add') {
      if (!form.password) e.password = 'Password is required.'
      else if (form.password.length < 8) e.password = 'Password must be at least 8 characters.'
    }

    if (!form.email.trim()) e.email = 'Email is required.'
    else if (!isValidEmail(form.email)) e.email = 'Enter a valid email address.'

    if (!form.role.trim()) e.role = 'Role is required.'
    else if (form.role.trim().toLowerCase() === 'admin')
      e.role = 'There can be only one Admin. Choose another role, for example Manager.'

    if (form.phone.trim() && !isValidPhone(form.phone))
      e.phone = 'Enter 11 digits, starting with 0 or +92.'

    if (form.secondaryPhone.trim() && !isValidPhone(form.secondaryPhone))
      e.secondaryPhone = 'Enter a valid phone (0 or +92, 11 digits).'

    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setServerError(null)
    if (!validate()) return

    setSaving(true)

    const common = {
      fullName: form.fullName.trim(),
      username: form.username.trim(),
      email: form.email.trim(),
      role: form.role.trim(),
      phone: form.phone.trim() || null,
      secondaryPhone: form.secondaryPhone.trim() || null,
      employeeID: form.employeeID ? Number(form.employeeID) : null,
      // Status is not part of this form. It is switched from the user's card,
      // so enabling or disabling someone is a deliberate single action.
      isActive: initial?.isActive ?? true,
    }

    try {
      if (mode === 'add') {
        await api.post('/api/users', { ...common, password: form.password })
        onSaved('User added successfully.')
      } else {
        await api.put(`/api/users/${initial!.userID}`, common)
        onSaved('User updated successfully.')
      }
      onClose()
    } catch (err) {
      setServerError(errorMessage(err, 'Could not save. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      title={mode === 'edit' ? 'Edit user' : 'Add new user'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit}>
        <p className="-mt-2 mb-5 text-sm text-muted">
          {mode === 'edit'
            ? "Update this user's account details."
            : 'Create a login account for a member of staff.'}
        </p>

        {serverError && (
          <div className="mb-4 rounded-[10px] border border-error/25 bg-error/8 px-3.5 py-2.5 text-sm text-error">
            {serverError}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" required error={errors.fullName}>
            <input
              value={form.fullName}
              onChange={(e) => setField('fullName', e.target.value)}
              maxLength={100}
              className={inputClass}
            />
          </Field>

          <Field label="Username" required error={errors.username}>
            <input
              value={form.username}
              onChange={(e) => setField('username', e.target.value)}
              maxLength={50}
              autoComplete="off"
              className={inputClass}
            />
          </Field>

          <Field label="Email" required error={errors.email}>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setField('email', e.target.value)}
              maxLength={100}
              className={inputClass}
            />
          </Field>

          <Field label="Role" required error={errors.role}>
            <input
              value={form.role}
              onChange={(e) => setField('role', e.target.value)}
              list="acc-roles"
              maxLength={50}
              placeholder="Manager"
              className={inputClass}
            />
            {/* Roles already in use, offered as suggestions but still free text,
                so a company can name its own. */}
            <datalist id="acc-roles">
              {existingRoles.map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </Field>

          {mode === 'add' && (
            <div className="sm:col-span-2">
              <Field label="Password" required error={errors.password}>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setField('password', e.target.value)}
                  autoComplete="new-password"
                  className={inputClass}
                />
                <span className="mt-1 block text-xs text-subtle">
                  At least 8 characters. The user can be given a new one later from a password reset.
                </span>
              </Field>
            </div>
          )}

          <Field label="Phone" error={errors.phone}>
            <input
              value={form.phone}
              onChange={(e) => setField('phone', e.target.value)}
              maxLength={15}
              placeholder="03001234567"
              className={inputClass}
            />
          </Field>

          <Field label="Secondary phone" error={errors.secondaryPhone}>
            <input
              value={form.secondaryPhone}
              onChange={(e) => setField('secondaryPhone', e.target.value)}
              maxLength={15}
              className={inputClass}
            />
          </Field>

          <div className="sm:col-span-2">
            <Field label="Linked employee">
              <select
                value={form.employeeID}
                onChange={(e) => setField('employeeID', e.target.value)}
                className={inputClass}
              >
                <option value="">Not linked</option>
                {employees.map((emp) => (
                  <option key={emp.employeeID} value={emp.employeeID}>
                    {emp.fullName} — {emp.designation}
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-xs text-subtle">
                For field staff. Links this login to a staff record so their site can be worked out.
              </span>
            </Field>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[10px] border border-line px-4 py-2 text-sm text-muted transition hover:bg-hover hover:text-ink"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-[10px] bg-brand px-5 py-2 text-sm font-medium text-white transition hover:bg-brand-dark disabled:opacity-60"
          >
            {saving ? 'Saving...' : mode === 'add' ? 'Add user' : 'Save changes'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

function Field({
  label,
  required,
  error,
  children,
}: {
  label: string
  required?: boolean
  error?: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink">
        {label}
        {required && <span className="text-brand"> *</span>}
      </span>
      {children}
      {error && <span className="mt-1 block text-xs text-error">{error}</span>}
    </label>
  )
}
