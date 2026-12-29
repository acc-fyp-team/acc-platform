import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import { api } from '../lib/api'

type Hit = {
  module: string
  id: number
  title: string
  subtitle: string | null
  url: string
}

type Group = {
  module: string
  label: string
  hits: Hit[]
}

type SearchResponse = {
  query: string
  total: number
  groups: Group[]
  modulesSkipped: number
}

// Below this the server does not search at all, so there is no point asking.
const MINIMUM = 2

export default function GlobalSearch() {
  const navigate = useNavigate()

  const [query, setQuery] = useState('')
  const [result, setResult] = useState<SearchResponse | null>(null)
  const [searching, setSearching] = useState(false)
  const [open, setOpen] = useState(false)

  const boxRef = useRef<HTMLDivElement>(null)

  // Typing fires a request per keystroke otherwise. The wait is short enough
  // not to feel slow, and the previous request is dropped so a slow early
  // answer cannot overwrite a newer one.
  useEffect(() => {
    const q = query.trim()

    if (q.length < MINIMUM) {
      setResult(null)
      setSearching(false)
      return
    }

    setSearching(true)
    const controller = new AbortController()

    const timer = setTimeout(() => {
      api
        .get<SearchResponse>('/api/search', {
          params: { q },
          signal: controller.signal,
        })
        .then((res) => {
          setResult(res.data)
          setOpen(true)
        })
        .catch(() => {
          // An aborted request is the normal case while typing, and a failed
          // one should not leave stale results on screen either.
          setResult(null)
        })
        .finally(() => setSearching(false))
    }, 250)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  // Clicking anywhere else puts the results away.
  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  function go(hit: Hit) {
    setOpen(false)
    setQuery('')
    setResult(null)
    navigate(hit.url)
  }

  function clear() {
    setQuery('')
    setResult(null)
    setOpen(false)
  }

  const showPanel = open && query.trim().length >= MINIMUM

  return (
    <div ref={boxRef} className="relative hidden md:block">
      <div className="flex w-[280px] items-center gap-2.5 rounded-[10px] border border-line bg-page px-3.5 transition focus-within:border-brand focus-within:bg-card">
        <Search size={17} className="shrink-0 text-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => e.key === 'Escape' && clear()}
          placeholder="Search the portal..."
          autoComplete="off"
          className="flex-1 bg-transparent py-2.5 text-sm text-ink outline-none placeholder:text-subtle"
        />
        {query && (
          <button
            onClick={clear}
            aria-label="Clear search"
            className="shrink-0 text-subtle transition hover:text-ink"
          >
            <X size={15} />
          </button>
        )}
      </div>

      {showPanel && (
        <div className="absolute top-[calc(100%+8px)] right-0 z-50 max-h-[420px] w-[360px] overflow-y-auto rounded-card border border-line bg-card py-2 shadow-lg">
          {searching && !result && (
            <p className="px-4 py-6 text-center text-sm text-muted">Searching...</p>
          )}

          {result && result.total === 0 && (
            <p className="px-4 py-6 text-center text-sm text-muted">
              Nothing found for "{result.query}"
            </p>
          )}

          {result?.groups.map((group) => (
            <div key={group.module} className="mb-1 last:mb-0">
              <p className="px-4 pt-2 pb-1.5 text-[11px] font-semibold tracking-widest text-subtle uppercase">
                {group.label}
              </p>

              {group.hits.map((hit) => (
                <button
                  key={`${hit.module}-${hit.id}`}
                  onClick={() => go(hit)}
                  className="block w-full px-4 py-2 text-left transition hover:bg-hover"
                >
                  <span className="block truncate text-sm font-medium text-ink">{hit.title}</span>
                  {hit.subtitle && (
                    <span className="block truncate text-[12.5px] text-muted">{hit.subtitle}</span>
                  )}
                </button>
              ))}
            </div>
          ))}

          {/* Says why the results may look thin, without naming what was left
              out: the names themselves would say what exists. */}
          {result && result.modulesSkipped > 0 && (
            <p className="mt-1 border-t border-line px-4 pt-2.5 pb-1 text-xs text-subtle">
              Some areas of the portal are outside your access and were not searched.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
