import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, ShieldCheck } from 'lucide-react'
import AppLayout from '../components/AppLayout'
import { api, errorMessage } from '../lib/api'
import { useAuth } from '../auth/AuthContext'

type ManagedUser = {
  userID: number
  username: string
  fullName: string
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

export default function ControlUnitPage() {
  const navigate = useNavigate()
  const { user: currentUser } = useAuth()

  const [users, setUsers] = useState<ManagedUser[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [totalModules, setTotalModules] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setError(null)

      try {
        const [userRes, countRes, catalogRes] = await Promise.all([
          api.get<ManagedUser[]>('/api/users'),
          api.get<Record<string, number>>('/api/permissions/counts'),
          api.get<CatalogGroup[]>('/api/permissions/catalog'),
        ])

        if (cancelled) return

        // Your own account and other admins are left out: an admin always has
        // every module, so there is nothing here to grant or take away.
        const others = userRes.data
          .filter(
            (u) =>
              u.userID !== currentUser?.userID &&
              u.role.toLowerCase() !== 'admin',
          )
          .sort((a, b) => b.userID - a.userID)

        setUsers(others)
        setCounts(countRes.data ?? {})
        setTotalModules(
          catalogRes.data.reduce((sum, g) => sum + g.modules.length, 0),
        )
      } catch (err) {
        if (!cancelled) setError(errorMessage(err, 'Could not load users.'))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [currentUser?.userID])

  const initial = (name: string) => (name || 'U').charAt(0).toUpperCase()

  return (
    <AppLayout title="Control Unit — Access Management">
      <div className="mb-6">
        <h2 className="font-heading text-lg font-semibold text-ink">
          Module Access
        </h2>
        <p className="mt-1 text-sm text-muted">
          Select a user to manage what they can see and do.
        </p>
      </div>

      {error && (
        <div className="mb-5 rounded-[10px] border border-error/20 bg-error/5 px-4 py-3 text-sm text-error">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-64 animate-pulse rounded-[16px] border border-line bg-card"
            />
          ))}
        </div>
      ) : error ? null : users.length === 0 ? (
        <div className="rounded-[16px] border border-line bg-card px-6 py-16 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand">
            <ShieldCheck size={26} strokeWidth={1.5} />
          </div>
          <h3 className="font-heading text-base font-semibold text-ink">
            No users to manage
          </h3>
          <p className="mt-1 text-sm text-muted">
            Create users first, then assign their access here.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
          {users.map((u) => {
            const count = counts[u.userID] ?? 0
            const pct = totalModules
              ? Math.round((count / totalModules) * 100)
              : 0

            return (
              <div
                key={u.userID}
                className="flex flex-col items-center rounded-[16px] border border-line bg-card px-5 py-6 text-center transition hover:border-line-strong hover:shadow-sm"
              >
                <div className="flex h-[72px] w-[72px] items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-brand to-brand-dark text-2xl font-semibold text-white">
                  {u.profilePicture ? (
                    <img
                      src={u.profilePicture}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    initial(u.fullName)
                  )}
                </div>

                <h4 className="mt-4 font-heading text-base font-semibold text-ink">
                  {u.fullName}
                </h4>

                <span className="mt-2 rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-semibold tracking-wide text-brand uppercase">
                  {u.role}
                </span>

                <span className="mt-2 text-xs text-subtle">@{u.username}</span>

                <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-hover">
                  <div
                    className="h-full rounded-full bg-brand transition-[width]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="mt-2 text-xs text-muted">
                  {count} of {totalModules} modules
                </span>

                <button
                  onClick={() => navigate(`/control-unit/${u.userID}`)}
                  className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-[10px] border border-line-strong bg-raised px-3 py-2 text-sm font-medium text-ink transition hover:border-brand hover:bg-brand-soft hover:text-brand"
                >
                  Manage Access
                  <ChevronRight size={16} />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </AppLayout>
  )
}
