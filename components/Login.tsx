'use client';
import { useEffect, useState, type FormEvent } from 'react';

export default function Login({ onDone }: { onDone: () => void }) {
  const [mode, setMode] = useState<'out' | 'setup' | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    fetch('/api/auth', { cache: 'no-store' }).then((r) => r.json())
      .then((r) => (r.status === 'in' ? onDone() : setMode(r.status === 'setup' ? 'setup' : 'out')))
      .catch(() => setError('No connection. Try again when you are online.'));
  }, [onDone]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError('');
    try {
      const r = await fetch('/api/auth', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: mode === 'setup' ? 'setup' : 'login', code: f.get('code'), password: f.get('password') }),
      });
      if (r.ok) return onDone();
      setError((await r.json()).error);
    } catch { setError('No connection. Try again when you are online.'); }
    setBusy(false);
  }
  return (
    <main className="gate">
      <form className="glass" onSubmit={submit}>
        <h1>{mode === 'setup' ? 'Set your password' : 'Planner 2027'}</h1>
        {mode === 'setup' && <>
          <p>Enter the setup code you were given, then choose a password only you know.</p>
          <label>Setup code<input name="code" required autoCapitalize="none" autoCorrect="off" autoComplete="off" /></label>
        </>}
        {mode && <>
          <input type="text" name="username" autoComplete="username" value="planner" readOnly hidden />
          <label>Password<input name="password" type="password" required minLength={mode === 'setup' ? 10 : undefined}
            autoComplete={mode === 'setup' ? 'new-password' : 'current-password'} /></label>
          {mode === 'setup' && <p className="hint">At least 10 characters.</p>}
          <button className="main" disabled={busy}>{mode === 'setup' ? 'Save password' : 'Log in'}</button>
        </>}
        <p role="alert" className="error">{error}</p>
      </form>
    </main>
  );
}
