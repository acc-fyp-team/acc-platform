import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useAuth } from './AuthContext'
import { api } from '../lib/api'

// One row of what the signed-in person may do.
type Permission = {
  module: string
  action: string
  isAllowed: boolean
  requiresApproval: boolean
}

type PermissionContextValue = {
  loading: boolean
  isAdmin: boolean

  // May this person do the action at all.
  can: (module: string, action: string) => boolean

  // Shorthand for the commonest question: may they open this module.
  canView: (module: string) => boolean

  // They may do it, but someone else has to approve it first. The screen uses
  // this to say what the button will really do before it is pressed.
  needsApproval: (module: string, action: string) => boolean

  reload: () => void
}

const PermissionContext = createContext<PermissionContextValue | undefined>(undefined)

export function PermissionProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [loading, setLoading] = useState(true)

  // Who the permissions in state belong to. Without this, the moment a
  // different person signs in they would briefly be shown the previous
  // person's access while their own was still loading.
  const loadedFor = useRef<string | null>(null)

  // An administrator is allowed by their role and holds no permission rows at
  // all, so there is nothing to fetch for them and every check is true.
  const isAdmin = user?.role?.toLowerCase() === 'admin'

  const load = useCallback(async () => {
    if (!user || isAdmin) {
      setPermissions([])
      setLoading(false)
      return
    }

    const identity = `${user.userID}:${user.username}`
    if (loadedFor.current !== identity) setPermissions([])

    setLoading(true)
    try {
      const { data } = await api.get<Permission[]>('/api/permissions/me')
      setPermissions(Array.isArray(data) ? data : [])
      loadedFor.current = identity
    } catch {
      // Nothing allowed is the safe answer when the list cannot be read: the
      // screens hide what they are unsure about rather than offering it.
      setPermissions([])
    } finally {
      setLoading(false)
    }
  }, [user, isAdmin])

  useEffect(() => {
    load()
  }, [load])

  const can = useCallback(
    (module: string, action: string) => {
      if (isAdmin) return true
      const row = permissions.find((p) => p.module === module && p.action === action)
      return !!row && row.isAllowed
    },
    [isAdmin, permissions],
  )

  const canView = useCallback((module: string) => can(module, 'View'), [can])

  const needsApproval = useCallback(
    (module: string, action: string) => {
      if (isAdmin) return false
      const row = permissions.find((p) => p.module === module && p.action === action)
      return !!row && row.isAllowed && row.requiresApproval
    },
    [isAdmin, permissions],
  )

  return (
    <PermissionContext.Provider
      value={{ loading, isAdmin, can, canView, needsApproval, reload: load }}
    >
      {children}
    </PermissionContext.Provider>
  )
}

export function usePermissions() {
  const context = useContext(PermissionContext)
  if (!context) {
    throw new Error('usePermissions must be used inside PermissionProvider')
  }
  return context
}
