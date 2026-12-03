import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'

type State = 'checking' | 'in' | 'out'

export function AuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>('checking')
  const [passcode, setPasscode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetch('/api/session', { credentials: 'same-origin', cache: 'no-store' })
      .then((r) => setState(r.ok ? 'in' : 'out'))
      .catch(() => setState('out'))
  }, [])

  useEffect(() => {
    const out = () => setState('out')
    window.addEventListener('ac-auth-required', out)
    return () => window.removeEventListener('ac-auth-required', out)
  }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ passcode }),
      })
      if (r.ok) {
        setPasscode('')
        setState('in')
      } else if (r.status === 429) setError('Too many attempts. Wait a minute and try again.')
      else if (r.status === 401) setError('That passcode is not correct.')
      else setError('Could not sign in right now. Try again shortly.')
    } catch {
      setError('Could not reach the server. Check your connection.')
    } finally {
      setBusy(false)
    }
  }

  if (state === 'in') return <>{children}</>
  if (state === 'checking') return <div className="min-h-screen bg-[var(--bg)]" aria-busy="true" />
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-8 shadow-sm">
        <div className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#ad8143]">Avantika Central Intelligence</div>
        <h1 className="mt-2 font-['Cormorant_Garamond'] text-3xl font-bold text-[var(--ink)]">Sign in</h1>
        <p className="mt-1 text-xs text-[var(--ink-soft)]">Enter the dashboard passcode to continue.</p>
        <label htmlFor="passcode" className="mt-6 block text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-soft)]">
          Passcode
        </label>
        <input
          id="passcode"
          type="password"
          autoComplete="current-password"
          autoFocus
          value={passcode}
          onChange={(e) => setPasscode(e.target.value)}
          className="mt-2 w-full rounded-2xl border border-[var(--line)] bg-[var(--bg-soft)] px-4 py-3 text-sm text-[var(--ink)] outline-none focus:border-[#ad8143]"
        />
        <div role="alert" className="mt-2 min-h-[1.25rem] text-xs text-red-700">{error}</div>
        <button
          type="submit"
          disabled={busy || passcode.length === 0}
          className="mt-2 w-full rounded-2xl bg-[var(--ink)] px-4 py-3 text-sm font-semibold text-[var(--bg)] disabled:opacity-50"
        >
          {busy ? 'Checking…' : 'Open dashboard'}
        </button>
      </form>
    </div>
  )
}
