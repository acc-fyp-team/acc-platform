import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowRight, Check, Eye, EyeOff, Info } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { errorMessage } from '../lib/api'

// What the portal offers, said once on the way in.
const POINTS = [
  'Role-based dashboards for Admin, Manager, and Site Engineer',
  'Secure authentication with encrypted password storage',
  'Profile management with approval-based change requests',
]

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [keepSignedIn, setKeepSignedIn] = useState(false)

  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // A wrong password is easy to miss when only the text changes, so the form
  // moves as well.
  const [shake, setShake] = useState(false)

  function fail(message: string) {
    setError(message)
    setShake(true)
    setTimeout(() => setShake(false), 500)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setNote(null)
    setBusy(true)

    try {
      await login(username, password, keepSignedIn)
      navigate('/dashboard', { replace: true })
    } catch (err) {
      fail(errorMessage(err, 'Could not sign in. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  const field =
    'w-full rounded-[10px] border-2 border-[#E5E5E5] bg-white px-[18px] py-3.5 text-[14.5px] text-site-charcoal outline-none transition placeholder:text-subtle focus:border-brand focus:ring-4 focus:ring-brand/10'

  return (
    <section className="flex min-h-[100dvh] items-center justify-center bg-gradient-to-br from-site-cream to-[#FFFAEB] px-5 py-10">
      <div className="grid w-full max-w-[1100px] overflow-hidden rounded-3xl bg-white shadow-[0_12px_40px_rgba(0,0,0,0.12)] lg:min-h-[560px] lg:grid-cols-[1fr_1.1fr]">
        {/* Welcome side. Dropped on a phone: the form comes first there. */}
        <div className="relative hidden flex-col justify-center overflow-hidden bg-gradient-to-br from-site-charcoal to-site-brown px-[50px] py-[60px] text-white lg:flex">
          <div
            aria-hidden
            className="absolute inset-0 bg-[linear-gradient(90deg,rgba(246,100,53,0.08)_1px,transparent_1px),linear-gradient(rgba(246,100,53,0.08)_1px,transparent_1px)] bg-[length:30px_30px]"
          />

          <div className="relative z-[1]">
            <span className="mb-6 inline-block rounded-full border border-brand/30 bg-brand/15 px-[18px] py-2 text-xs font-bold tracking-[2px] text-brand uppercase">
              ACC ERP Portal
            </span>

            <h2 className="mb-[18px] font-heading text-[2.2rem] leading-[1.2] tracking-[-0.5px] text-white">
              Welcome to your <span className="text-brand">secure workspace</span>
            </h2>

            <p className="mb-8 text-base leading-[1.7] text-white/75">
              Access tools and information tailored to your role within Anonymous
              Construction Co.&apos;s management system.
            </p>

            <ul className="mt-6 grid gap-4">
              {POINTS.map((point) => (
                <li key={point} className="flex items-start gap-3.5 text-sm text-white/85">
                  <span className="mt-px flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-brand text-white">
                    <Check size={12} strokeWidth={3} />
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Form side */}
        <div className="flex flex-col justify-center px-[18px] py-6 sm:px-[50px] sm:py-[60px]">
          <div className="mb-[18px] sm:mb-8">
            <h3 className="mb-2 font-heading text-[19px] tracking-[-0.5px] text-site-charcoal sm:text-[1.7rem]">
              Sign In
            </h3>
            <p className="text-[13px] text-muted sm:text-[14.5px]">
              Use your assigned credentials to access the system
            </p>
          </div>

          <form onSubmit={handleSubmit} className={shake ? 'acc-shake' : undefined}>
            {error && (
              <div
                role="alert"
                className="mb-4 flex items-center gap-2.5 rounded-[10px] border border-[#F5C2C0] bg-[#FEECEC] px-3.5 py-[11px] text-[13px] text-[#C0271B] sm:mb-[22px] sm:px-[18px] sm:py-3.5 sm:text-sm"
              >
                <AlertCircle size={18} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {note && !error && (
              <div
                role="status"
                className="mb-4 flex items-center gap-2.5 rounded-[10px] border border-info/35 bg-info/10 px-3.5 py-[11px] text-[13px] text-info sm:mb-[22px] sm:px-[18px] sm:py-3.5 sm:text-sm"
              >
                <Info size={18} className="shrink-0" />
                <span>{note}</span>
              </div>
            )}

            <div className="mb-[13px] sm:mb-5">
              <label
                htmlFor="username"
                className="mb-1.5 block text-[12.5px] font-semibold tracking-[0.2px] text-site-charcoal sm:mb-2 sm:text-[13.5px]"
              >
                Username
              </label>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                autoComplete="username"
                required
                className={field}
              />
            </div>

            <div className="mb-[13px] sm:mb-5">
              <label
                htmlFor="password"
                className="mb-1.5 block text-[12.5px] font-semibold tracking-[0.2px] text-site-charcoal sm:mb-2 sm:text-[13.5px]"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                  className={`${field} pr-14`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-3.5 flex h-9 w-9 -translate-y-1/2 items-center justify-center text-muted transition hover:text-brand sm:h-auto sm:w-auto sm:p-1"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="my-2 mb-6 flex items-center justify-between text-[12.5px] sm:text-[13.5px]">
              <label className="flex cursor-pointer items-center gap-2 text-muted">
                <input
                  type="checkbox"
                  checked={keepSignedIn}
                  onChange={(e) => setKeepSignedIn(e.target.checked)}
                  className="h-4 w-4 cursor-pointer accent-brand"
                />
                <span>Remember me</span>
              </label>

              <button
                type="button"
                onClick={() =>
                  setNote(
                    'Ask an administrator to reset your password from the Users screen.',
                  )
                }
                className="font-semibold text-brand hover:underline"
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-[10px] bg-brand py-3.5 text-sm font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-brand-dark hover:shadow-[0_8px_20px_rgba(246,100,53,0.3)] disabled:cursor-wait disabled:opacity-70 disabled:hover:translate-y-0 disabled:hover:shadow-none sm:py-4 sm:text-[15px]"
            >
              <span>{busy ? 'Signing in...' : 'Sign in to dashboard'}</span>
              {!busy && <ArrowRight size={18} strokeWidth={2.5} />}
            </button>
          </form>
        </div>
      </div>
    </section>
  )
}
