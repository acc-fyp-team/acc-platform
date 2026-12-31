import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'

// The sections themselves are not built yet, so the links sit in the bar
// without anywhere to go. They scroll once the sections land.
const LINKS = ['Home', 'About', 'Services', 'Projects', 'Contact Us']

export function AccLogo({ onClick }: { onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-3.5 justify-self-start"
    >
      <span className="font-heading text-[32px] leading-none font-extrabold tracking-[-0.5px] text-brand">
        ACC
      </span>
      <span className="hidden h-7 w-px bg-black/15 lg:block" />
      <span className="hidden text-left text-[11px] leading-[1.3] font-medium tracking-[0.3px] text-muted uppercase lg:block">
        Anonymous
        <br />
        Construction Co.
      </span>
    </button>
  )
}

export default function HomePage() {
  const navigate = useNavigate()
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)

  // The bar tightens and lifts off the page once it is no longer at the top.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <div className="min-h-screen bg-white">
      <header
        className={[
          'fixed inset-x-0 top-0 z-[1000] border-b bg-white transition-all duration-300',
          'flex h-[60px] items-center lg:h-auto lg:block',
          scrolled
            ? 'border-black/[0.06] shadow-md lg:py-2.5'
            : 'border-transparent lg:py-4',
        ].join(' ')}
      >
        <div className="grid w-full grid-cols-[1fr_auto] items-center gap-10 px-6 lg:grid-cols-[1fr_auto_1fr] lg:px-[50px]">
          <AccLogo onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} />

          <nav
            className={[
              'justify-self-center max-lg:absolute max-lg:inset-x-0 max-lg:top-full',
              'max-lg:bg-white max-lg:px-6 max-lg:pt-3.5 max-lg:pb-[18px] max-lg:shadow-lg',
              'max-lg:transition-all max-lg:duration-300',
              menuOpen
                ? 'max-lg:translate-y-0 max-lg:opacity-100'
                : 'max-lg:pointer-events-none max-lg:-translate-y-5 max-lg:opacity-0',
            ].join(' ')}
          >
            <ul className="flex list-none justify-center gap-[clamp(7px,2.6vw,22px)] lg:gap-10">
              {LINKS.map((link, i) => (
                <li key={link}>
                  <button
                    type="button"
                    className={[
                      'group relative cursor-pointer border-0 bg-none px-0 py-1.5 text-[15px] font-medium transition-colors',
                      'max-lg:flex max-lg:min-h-11 max-lg:items-center max-lg:justify-center max-lg:py-0',
                      i === 0 ? 'text-brand' : 'text-site-charcoal hover:text-brand',
                    ].join(' ')}
                  >
                    {link}
                    <span
                      className={[
                        'absolute -bottom-1.5 left-1/2 h-0.5 -translate-x-1/2 bg-brand transition-all duration-300',
                        'max-lg:bottom-2',
                        i === 0 ? 'w-full' : 'w-0 group-hover:w-full',
                      ].join(' ')}
                    />
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-1.5 justify-self-end lg:gap-3">
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border-2 border-brand bg-brand px-4 py-3 text-[13.5px] font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:border-brand-dark hover:bg-brand-dark hover:shadow-[0_8px_20px_rgba(246,100,53,0.3)] lg:px-7 lg:text-sm"
            >
              Login
              <ArrowRight size={14} strokeWidth={2.5} className="max-lg:hidden" />
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Menu"
              aria-expanded={menuOpen}
              className="flex min-h-11 min-w-11 flex-col items-center justify-center gap-[5px] p-2 lg:hidden"
            >
              <span className="h-0.5 w-[25px] bg-site-charcoal" />
              <span className="h-0.5 w-[25px] bg-site-charcoal" />
              <span className="h-0.5 w-[25px] bg-site-charcoal" />
            </button>
          </div>
        </div>
      </header>

      {/* Tapping anywhere behind the open menu closes it. */}
      {menuOpen && (
        <button
          type="button"
          aria-label="Close menu"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-[999] w-full border-0 bg-site-charcoal/35 p-0 lg:hidden"
        />
      )}
    </div>
  )
}
