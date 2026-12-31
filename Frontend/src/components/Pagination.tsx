import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

export const PAGE_SIZE = 25

type Paging<T> = {
  page: number
  pageCount: number
  setPage: (page: number) => void
  pageItems: T[]
  total: number
  size: number
}

// Splits an already filtered list into pages.
//
// The page goes back to 1 when resetKey changes (a search or a filter), but
// not when the same list is simply reloaded: being thrown back to page 1
// after saving a row is maddening.
//
// With getId, a ?highlight=<id> link opens the page that holds that item, so
// a link into a list lands on the right page rather than the first one.
export function usePagination<T>(
  items: T[],
  {
    resetKey = '',
    getId,
    size = PAGE_SIZE,
  }: { resetKey?: string; getId?: (item: T) => number | string; size?: number } = {},
): Paging<T> {
  const [params] = useSearchParams()
  const target = getId ? params.get('highlight') : null

  const [page, setPage] = useState(1)
  const [lastKey, setLastKey] = useState(resetKey)
  const [lastTarget, setLastTarget] = useState<string | null>(null)

  if (resetKey !== lastKey) {
    setLastKey(resetKey)
    setPage(1)
  }

  if (target !== lastTarget) {
    const index =
      target && getId ? items.findIndex((item) => String(getId(item)) === target) : -1

    if (index >= 0) {
      setLastTarget(target)
      setPage(Math.floor(index / size) + 1)
    } else if (!target) {
      setLastTarget(null)
    }
  }

  const pageCount = Math.max(1, Math.ceil(items.length / size))
  const current = Math.min(page, pageCount)
  const start = (current - 1) * size

  return {
    page: current,
    pageCount,
    setPage,
    pageItems: items.slice(start, start + size),
    total: items.length,
    size,
  }
}

// Which page numbers to show, eg 1 ... 4 5 6 ... 12
function pageList(page: number, count: number): (number | string)[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1)

  const pages = new Set([1, count, page - 1, page, page + 1])
  if (page <= 3) [2, 3, 4].forEach((p) => pages.add(p))
  if (page >= count - 2) [count - 3, count - 2, count - 1].forEach((p) => pages.add(p))

  const sorted = [...pages].filter((p) => p >= 1 && p <= count).sort((a, b) => a - b)

  const out: (number | string)[] = []
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(`gap-${p}`)
    out.push(p)
  })

  return out
}

export default function Pagination<T>({
  page,
  pageCount,
  setPage,
  total,
  size,
  label = 'items',
}: Paging<T> & { label?: string }) {
  const navRef = useRef<HTMLElement>(null)

  // One page is no pages.
  if (pageCount <= 1) return null

  const go = (p: number) => {
    if (p < 1 || p > pageCount || p === page) return
    setPage(p)

    // Changing page while scrolled down leaves the reader looking at the
    // middle of a list that has just been replaced, so the top is brought
    // back only when it has actually been scrolled past.
    const list = navRef.current?.previousElementSibling
    if (list && list.getBoundingClientRect().top < 0) {
      list.scrollIntoView({ block: 'start', behavior: 'smooth' })
    }
  }

  const from = (page - 1) * size + 1
  const to = Math.min(page * size, total)

  const button =
    'inline-flex h-[34px] min-w-[34px] items-center justify-center rounded-[10px] border px-2 text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 sm:h-[34px] sm:min-w-[34px]'

  return (
    <nav
      ref={navRef}
      aria-label="Pages"
      className="mt-[18px] flex flex-wrap items-center justify-center gap-3 sm:justify-between"
    >
      <span className="w-full text-center text-[13px] text-muted sm:w-auto sm:text-left">
        {from}&ndash;{to} of {total} {label}
      </span>

      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={() => go(page - 1)}
          disabled={page === 1}
          aria-label="Previous page"
          className={`${button} border-line bg-card text-ink hover:bg-hover`}
        >
          <ChevronLeftIcon />
        </button>

        {pageList(page, pageCount).map((p) =>
          typeof p === 'string' ? (
            <span key={p} className="min-w-5 text-center text-[13px] text-muted">
              &hellip;
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => go(p)}
              aria-current={p === page ? 'page' : undefined}
              className={[
                button,
                p === page
                  ? 'cursor-default border-brand bg-brand text-white'
                  : 'border-line bg-card text-ink hover:bg-hover',
              ].join(' ')}
            >
              {p}
            </button>
          ),
        )}

        <button
          type="button"
          onClick={() => go(page + 1)}
          disabled={page === pageCount}
          aria-label="Next page"
          className={`${button} border-line bg-card text-ink hover:bg-hover`}
        >
          <ChevronRightIcon />
        </button>
      </div>
    </nav>
  )
}

const ChevronLeftIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points="15 18 9 12 15 6" />
  </svg>
)

const ChevronRightIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points="9 18 15 12 9 6" />
  </svg>
)
