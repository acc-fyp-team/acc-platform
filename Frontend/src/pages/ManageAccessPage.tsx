import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ShieldCheck } from 'lucide-react'
import AppLayout from '../components/AppLayout'
import { api, errorMessage } from '../lib/api'

type ManagedUser = {
  userID: number
  username: string
  fullName: string
  email: string | null
  role: string
  profilePicture: string | null
}

type CatalogModule = {
  key: string
  label: string
  actions: string[]
  approvalActions: string[]
}

type CatalogGroup = {
  group: string
  modules: CatalogModule[]
}

type Permission = {
  module: string
  action: string
  isAllowed: boolean
  requiresApproval: boolean
}

type PermState = { allowed: boolean; approval: boolean }

const OFF: PermState = { allowed: false, approval: false }

// One switch, used for a module and for a single action.
function Toggle({
  on,
  small = false,
  onClick,
  label,
}: {
  on: boolean
  small?: boolean
  onClick: () => void
  label: string
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={on}
      onClick={onClick}
      className={[
        'relative shrink-0 rounded-full transition-colors',
        small ? 'h-5 w-9' : 'h-6 w-11',
        on ? 'bg-brand' : 'bg-line-strong',
      ].join(' ')}
    >
      <span
        className={[
          'absolute top-1/2 -translate-y-1/2 rounded-full bg-white shadow-sm transition-transform',
          small ? 'h-3.5 w-3.5' : 'h-[18px] w-[18px]',
          small
            ? on
              ? 'translate-x-[18px]'
              : 'translate-x-[3px]'
            : on
              ? 'translate-x-[22px]'
              : 'translate-x-[3px]',
        ].join(' ')}
      />
    </button>
  )
}

export default function ManageAccessPage() {
  const { userId } = useParams()
  const navigate = useNavigate()

  const [user, setUser] = useState<ManagedUser | null>(null)
  const [groups, setGroups] = useState<CatalogGroup[]>([])
  const [perms, setPerms] = useState<Record<string, PermState>>({})

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // The toggles are shown only once the real access has loaded. An empty map
  // after a failed load would look like "no access", and the next toggle would
  // then wipe the rights this user actually has.
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const pendingSaves = useRef(0)

  const key = (module: string, action: string) => `${module}:${action}`
  const getPerm = (module: string, action: string) =>
    perms[key(module, action)] ?? OFF

  async function load() {
    setLoading(true)
    setError(null)

    try {
      const [userRes, permRes, catalogRes] = await Promise.all([
        api.get<ManagedUser>(`/api/users/${userId}`),
        api.get<Permission[]>(`/api/permissions/user/${userId}`),
        api.get<CatalogGroup[]>('/api/permissions/catalog'),
      ])

      setUser(userRes.data)
      setGroups(catalogRes.data)

      const map: Record<string, PermState> = {}
      permRes.data.forEach((p) => {
        map[key(p.module, p.action)] = {
          allowed: p.isAllowed,
          approval: p.requiresApproval,
        }
      })
      setPerms(map)
      setLoaded(true)
    } catch (err) {
      setError(errorMessage(err, "Could not load this user's access."))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId])

  // Saves one permission straight away. If the save fails the toggle goes back
  // to what it was, so the screen never shows access the user does not have.
  async function savePerm(
    module: string,
    action: string,
    allowed: boolean,
    approval: boolean,
    previous: PermState,
  ) {
    pendingSaves.current += 1
    setSaving(true)

    try {
      await api.put('/api/permissions', {
        userID: Number(userId),
        module,
        action,
        isAllowed: allowed,
        requiresApproval: approval,
      })
    } catch {
      setPerms((prev) => ({ ...prev, [key(module, action)]: previous }))
      setError(
        `Could not save ${module} ${action}. It was put back; please try again.`,
      )
    } finally {
      pendingSaves.current -= 1
      if (pendingSaves.current === 0) setSaving(false)
    }
  }

  function toggleAction(module: string, action: string) {
    const current = getPerm(module, action)
    const allowed = !current.allowed
    // Approval has no meaning once the action itself is off.
    const approval = allowed ? current.approval : false

    setError(null)
    setPerms((prev) => ({ ...prev, [key(module, action)]: { allowed, approval } }))
    savePerm(module, action, allowed, approval, current)
  }

  function toggleApproval(module: string, action: string) {
    const current = getPerm(module, action)
    if (!current.allowed) return

    const approval = !current.approval
    setError(null)
    setPerms((prev) => ({
      ...prev,
      [key(module, action)]: { allowed: current.allowed, approval },
    }))
    savePerm(module, action, current.allowed, approval, current)
  }

  // The module switch is View, which is access to the module itself. Turning it
  // on grants View only; each action below is then turned on by itself. Turning
  // it off clears View and every action, so no action is left on without View.
  function toggleModule(mod: CatalogModule) {
    const turnOn = !getPerm(mod.key, 'View').allowed
    const updates: Record<string, PermState> = {}

    setError(null)
    mod.actions.forEach((action) => {
      const allowed = turnOn && action === 'View'
      updates[key(mod.key, action)] = { allowed, approval: false }
      savePerm(mod.key, action, allowed, false, getPerm(mod.key, action))
    })

    setPerms((prev) => ({ ...prev, ...updates }))
  }

  const initial = (name: string) => (name || 'U').charAt(0).toUpperCase()
  const isAdmin = user?.role.toLowerCase() === 'admin'

  return (
    <AppLayout title={`Access${user ? ` — ${user.fullName}` : ''}`}>
      <button
        onClick={() => navigate('/control-unit')}
        className="mb-5 inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-card px-4 py-[9px] text-sm font-semibold text-ink transition hover:border-brand hover:text-brand"
      >
        <ChevronLeft size={18} />
        Back to Control Unit
      </button>

      {/* Who this is */}
      <div className="relative mb-[26px] flex flex-wrap items-center gap-[18px] overflow-hidden rounded-card bg-[linear-gradient(120deg,#1A1A1A_0%,#2B1A12_60%,#3A1E10_100%)] px-7 py-6 max-sm:flex-col max-sm:text-center">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_50%,rgba(246,100,53,0.22),transparent_60%)]"
        />

        <div className="relative z-[1] flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-brand to-brand-dark text-[26px] font-bold text-white">
          {user?.profilePicture ? (
            <img
              src={user.profilePicture}
              alt=""
              className="h-full w-full object-cover"
            />
          ) : (
            initial(user?.fullName ?? '')
          )}
        </div>

        <div className="relative z-[1] min-w-0 flex-1">
          <h3 className="font-heading text-xl font-bold text-white">
            {user?.fullName ?? '\u00a0'}
          </h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-white/60 max-sm:justify-center">
            {user && (
              <span className="rounded-full bg-brand px-3 py-[3px] text-[11px] font-bold text-white uppercase">
                {user.role}
              </span>
            )}
            {user && <span>@{user.username}</span>}
            {user?.email && <span>{user.email}</span>}
          </div>
        </div>

        <span className="relative z-[1] text-[12.5px] text-white/55">
          {saving ? 'Saving...' : 'Changes save instantly'}
        </span>
      </div>

      {error && (
        <div className="mb-5 rounded-[10px] border border-error/20 bg-error/5 px-4 py-3 text-sm text-error">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-40 animate-pulse rounded-[16px] border border-line bg-card"
            />
          ))}
        </div>
      ) : !loaded ? (
        <div className="rounded-[16px] border border-line bg-card px-6 py-12 text-center">
          <p className="text-sm text-muted">
            This user's access couldn't be loaded, so it can't be changed right
            now.
          </p>
          <button
            onClick={load}
            className="mt-4 rounded-[10px] bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-dark"
          >
            Retry
          </button>
        </div>
      ) : isAdmin ? (
        <div className="rounded-[16px] border border-line bg-card px-6 py-12 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand">
            <ShieldCheck size={26} strokeWidth={1.5} />
          </div>
          <h3 className="font-heading text-base font-semibold text-ink">
            Administrators have full access
          </h3>
          <p className="mt-1 text-sm text-muted">
            Every module is open to an admin, so there is nothing to set here.
          </p>
        </div>
      ) : (
        groups.map((grp) => (
          <div key={grp.group} className="mb-7">
            <div className="mb-3.5 text-xs font-bold tracking-[1px] text-muted uppercase">
              {grp.group}
            </div>

            <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]">
              {grp.modules.map((mod) => {
                const on = getPerm(mod.key, 'View').allowed
                const extras = mod.actions.filter((a) => a !== 'View')

                return (
                  <div
                    key={mod.key}
                    className={[
                      'rounded-[16px] border bg-card transition',
                      on ? 'border-brand/35' : 'border-line',
                    ].join(' ')}
                  >
                    <div className="flex items-center justify-between gap-3 px-5 py-4">
                      <div className="min-w-0">
                        <h4 className="font-heading text-[15px] font-semibold text-ink">
                          {mod.label}
                        </h4>
                        <span className="text-xs text-subtle">
                          {extras.length}{' '}
                          {extras.length === 1 ? 'action' : 'actions'}
                        </span>
                      </div>

                      <Toggle
                        on={on}
                        onClick={() => toggleModule(mod)}
                        label={`Toggle ${mod.label}`}
                      />
                    </div>

                    {on && extras.length > 0 && (
                      <div className="border-t border-line px-5 py-3">
                        {extras.map((action) => {
                          const p = getPerm(mod.key, action)
                          const canApprove =
                            mod.approvalActions.includes(action)

                          return (
                            <div
                              key={action}
                              className="flex flex-wrap items-center gap-3 py-2"
                            >
                              <Toggle
                                on={p.allowed}
                                small
                                onClick={() => toggleAction(mod.key, action)}
                                label={`Toggle ${action}`}
                              />
                              <span className="text-sm text-ink">{action}</span>

                              {canApprove && p.allowed && (
                                <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-xs text-muted">
                                  <input
                                    type="checkbox"
                                    checked={p.approval}
                                    onChange={() =>
                                      toggleApproval(mod.key, action)
                                    }
                                    className="h-3.5 w-3.5 accent-brand"
                                  />
                                  Approval needed
                                </label>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ))
      )}
    </AppLayout>
  )
}
