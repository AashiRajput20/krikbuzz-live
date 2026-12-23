import { type FormEvent, useState } from 'react';
import { authenticate, useSession } from '../api';

type Notify = { notify: (text: string) => void };
const card = 'mx-auto max-w-md space-y-4 rounded-2xl bg-turf p-5';
const input = 'mt-1 block w-full rounded-lg border border-white/20 bg-pitch p-3';
const button = 'w-full rounded-lg bg-lime px-5 py-3 font-semibold text-pitch disabled:opacity-50';
const link = 'block rounded-lg border border-white/20 p-3';

export function AuthForm({ signup, notify }: Notify & { signup?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = Object.fromEntries(new FormData(e.currentTarget));
      const user = await authenticate(signup ? 'signup' : 'login', body);
      notify(`Welcome, ${user.displayName}`);
      location.hash = 'profile';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
      setBusy(false);
    }
  }

  return (
    <form key={signup ? 'signup' : 'login'} className={card} onSubmit={submit}>
      <h1 className="text-2xl font-bold">{signup ? 'Create account' : 'Log in'}</h1>
      {signup && <label className="block">Display name<input name="displayName" required minLength={2} maxLength={30} autoComplete="nickname" className={input} /></label>}
      <label className="block">Email<input name="email" type="email" required autoComplete="email" className={input} /></label>
      <label className="block">Password<input name="password" type="password" required minLength={8} maxLength={72} autoComplete={signup ? 'new-password' : 'current-password'} className={input} /></label>
      {error && <p role="alert" className="text-red-300">{error}</p>}
      <button disabled={busy} className={button}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Log in'}</button>
      <a className="block text-center underline" href={signup ? '#login' : '#signup'}>{signup ? 'I already have an account' : 'Create an account'}</a>
    </form>
  );
}

export function Profile() {
  const { user, logout } = useSession();
  if (user === undefined) return <p role="status" className={card}>Loading your profile…</p>;
  return (
    <section className={card}>
      <h1 className="text-2xl font-bold">Your profile</h1>
      {user ? (
        <>
          <p>{user.displayName}<span className="block text-mist">{user.email}</span></p>
          <p className="text-mist">Role: {user.role}</p>
          <button onClick={logout} className={button}>Log out</button>
        </>
      ) : (
        <>
          <p className="text-mist">You are not logged in.</p>
          <a href="#login" className={link}>Log in</a>
        </>
      )}
    </section>
  );
}

export function Admin() {
  const { user } = useSession();
  if (user === undefined) return <p role="status" className={card}>Checking access…</p>;
  if (user?.role !== 'ADMIN') return <p className={card}>This page is for admins only.</p>;
  return (
    <section className={card}>
      <h1 className="text-2xl font-bold">Admin dashboard</h1>
      <p className="text-mist">Layout preview only. Controls arrive in Phase 11.</p>
      <dl className="grid grid-cols-2 gap-3">
        {['Connected fans', 'WebSocket health', 'Moderation events', 'API health'].map((label) => (
          <div key={label} className={link}><dt className="text-sm text-mist">{label}</dt><dd>Not available</dd></div>
        ))}
      </dl>
      {['Start simulator', 'Stop simulator', 'Simulate one ball'].map((label) => (
        <button key={label} disabled className={button}>{label}</button>
      ))}
    </section>
  );
}

export function More() {
  const items = [['leaderboard', 'Leaderboard'], ['ask', 'Ask the Match'], ['profile', 'Profile'], ['login', 'Log in'], ['signup', 'Sign up'], ['admin', 'Admin']];
  return (
    <nav aria-label="More pages" className={card}>
      <h1 className="text-2xl font-bold">More</h1>
      {items.map(([id, label]) => <a key={id} href={`#${id}`} className={link}>{label}</a>)}
    </nav>
  );
}