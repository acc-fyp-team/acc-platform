import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarDays, MapPin } from 'lucide-react'
import AppLayout from '../components/AppLayout'
import { EmptyState } from '../components/ListUI'
import { SkeletonCards } from '../components/Skeleton'
import { api, errorMessage } from '../lib/api'

type ProjectCard = {
  projectID: number
  title: string
  location: string | null
  status: string
  siteIncharge: string
  workersCount: number
}

// Shown in this order, each with its own colour, so a long list reads by
// status before it reads by name.
const GROUPS: { key: string; pill: string; dot: string }[] = [
  { key: 'In Progress', pill: 'bg-brand-soft text-brand-dark', dot: 'bg-brand' },
  { key: 'On Hold', pill: 'bg-hover text-muted', dot: 'bg-muted' },
  { key: 'Completed', pill: 'bg-success/12 text-success-strong', dot: 'bg-success' },
  { key: 'Cancelled', pill: 'bg-error/10 text-error', dot: 'bg-error' },
]

export default function AttendancePage() {
  const navigate = useNavigate()

  const [cards, setCards] = useState<ProjectCard[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api
      .get<ProjectCard[]>('/api/attendance')
      .then((res) => {
        setCards(res.data)
        setError(null)
      })
      .catch((err) => setError(errorMessage(err, 'Could not load attendance.')))
      .finally(() => setLoading(false))
  }, [])

  const grouped = useMemo(
    () =>
      GROUPS.map((group) => ({
        ...group,
        items: cards.filter((c) => c.status === group.key),
      })).filter((group) => group.items.length > 0),
    [cards],
  )

  // Nobody placed means nothing to mark, so the card says what it can offer
  // rather than promising a sheet that would open empty.
  function actionLabel(card: ProjectCard) {
    if (card.status === 'Cancelled') return 'View record \u2192'
    if (card.workersCount === 0) return 'View \u2192'
    return 'Mark attendance \u2192'
  }

  return (
    <AppLayout title="Attendance">
      {error && (
        <div className="mb-4 rounded-[10px] bg-error/10 px-4 py-3 text-sm text-error">{error}</div>
      )}

      {loading ? (
        <SkeletonCards />
      ) : cards.length === 0 ? (
        <EmptyState
          Icon={CalendarDays}
          title="No projects yet"
          text="Create a project and assign workers to start marking attendance."
        />
      ) : (
        grouped.map((group) => (
          <div key={group.key} className="mb-8 last:mb-0">
            <span
              className={`mb-4 inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[13px] font-bold ${group.pill}`}
            >
              <i className={`h-2 w-2 shrink-0 rounded-full ${group.dot}`} />
              {group.key}
              <b className="font-bold opacity-75">{group.items.length}</b>
            </span>

            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(320px,100%),1fr))] gap-5">
              {group.items.map((card) => {
                const cancelled = card.status === 'Cancelled'
                const nobody = card.workersCount === 0

                return (
                  <div
                    key={card.projectID}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate(`/attendance/${card.projectID}`)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        navigate(`/attendance/${card.projectID}`)
                      }
                    }}
                    className={[
                      'cursor-pointer rounded-card border border-line px-6 py-[22px] transition',
                      'hover:-translate-y-[3px] hover:shadow-lg',
                      cancelled ? 'bg-page opacity-60 hover:opacity-80' : 'bg-card',
                    ].join(' ')}
                  >
                    <h3 className="mb-1.5 font-heading text-lg font-bold text-ink">{card.title}</h3>

                    <div className="mb-[18px] flex items-center gap-1.5 text-[13px] text-muted">
                      <MapPin size={14} className="shrink-0" />
                      {card.location || '\u2014'}
                    </div>

                    <div className="flex items-end justify-between gap-4 border-t border-line pt-4">
                      <div>
                        <span className="mb-1 block text-[10.5px] font-bold tracking-[0.5px] text-muted">
                          SITE INCHARGE
                        </span>
                        <strong
                          className={
                            card.siteIncharge === 'Not assigned'
                              ? 'text-[15px] font-medium text-muted'
                              : 'text-[15px] font-semibold text-ink'
                          }
                        >
                          {card.siteIncharge}
                        </strong>
                      </div>

                      <div className="shrink-0 text-right">
                        <span className="mb-1 block text-[10.5px] font-bold tracking-[0.5px] text-muted">
                          WORKERS
                        </span>
                        <strong className="font-heading text-lg font-extrabold text-ink">
                          {card.workersCount}
                        </strong>
                      </div>
                    </div>

                    <span
                      className={[
                        'mt-4 inline-block text-sm font-semibold',
                        nobody || cancelled ? 'text-muted' : 'text-brand',
                      ].join(' ')}
                    >
                      {actionLabel(card)}
                    </span>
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
