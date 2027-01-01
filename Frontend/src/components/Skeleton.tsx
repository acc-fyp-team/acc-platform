// Shapes shown while a screen's data is on its way. They stand in for what is
// about to appear, so the page does not jump when it arrives.

const range = (n: number) => Array.from({ length: n }, (_, i) => i)

const BOX = 'acc-skl block rounded-md'

// A grid of cards: an avatar, a name, a pill and two lines.
export function SkeletonCards({ count = 6 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(250px,1fr))]"
    >
      {range(count).map((i) => (
        <div
          key={i}
          className="flex flex-col items-center gap-3 rounded-card border border-line bg-card px-5 py-[26px]"
        >
          <span className={`${BOX} h-16 w-16 rounded-full`} />
          <span className={`${BOX} h-3 w-[60%]`} />
          <span className={`${BOX} h-5 w-20 rounded-full`} />
          <span className={`${BOX} h-[9px] w-[75%]`} />
          <span className={`${BOX} h-[9px] w-1/2`} />
        </div>
      ))}
    </div>
  )
}

// A stack of rows: an icon, two lines of text and a tag on the right.
export function SkeletonRows({ count = 6 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-2.5">
      {range(count).map((i) => (
        <div
          key={i}
          className="flex items-center gap-3 rounded-card border border-line bg-card p-3.5 sm:gap-3.5 sm:px-[18px] sm:py-4"
        >
          <span className={`${BOX} h-[42px] w-[42px] shrink-0 rounded-[10px]`} />

          <span className="flex min-w-0 flex-1 flex-col gap-[9px]">
            {/* The lines differ in length so the stack does not look printed. */}
            <span className={`${BOX} h-3`} style={{ width: `${55 - (i % 3) * 10}%` }} />
            <span className={`${BOX} h-[9px]`} style={{ width: `${80 - (i % 2) * 20}%` }} />
          </span>

          {/* The tag is the first thing to go when the row gets narrow. */}
          <span className={`${BOX} hidden h-[22px] w-[72px] shrink-0 rounded-full sm:block`} />
        </div>
      ))}
    </div>
  )
}

// A whole screen: heading, a row of figures, then a panel of rows.
export function SkeletonPage({ stats = 4, rows = 5 }: { stats?: number; rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-3">
      <span className={`${BOX} h-[22px] w-60 max-w-[60%]`} />
      <span className={`${BOX} h-[9px] w-[35%]`} />

      {stats > 0 && (
        <div className="mt-2.5 grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(170px,1fr))]">
          {range(stats).map((i) => (
            <div
              key={i}
              className="flex flex-col gap-3 rounded-card border border-line bg-card p-[18px]"
            >
              <span className={`${BOX} h-[9px] w-1/2`} />
              <span className={`${BOX} h-[22px] w-[45%]`} />
            </div>
          ))}
        </div>
      )}

      <div className="mt-1.5 overflow-hidden rounded-card border border-line bg-card">
        {range(rows).map((i) => (
          <div
            key={i}
            className="flex items-center justify-between gap-4 px-5 py-[18px] [&+&]:border-t [&+&]:border-line"
          >
            <span className={`${BOX} h-3`} style={{ width: `${40 + (i % 3) * 12}%` }} />
            <span className={`${BOX} h-[9px] w-[18%]`} />
          </div>
        ))}
      </div>
    </div>
  )
}
