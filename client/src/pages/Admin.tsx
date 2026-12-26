import { useCallback, useEffect, useState } from 'react';
import { authed, useSession } from '../api';

type Stats = {
  running: boolean; fans: number; databaseMs: number; lastSeq: number; lastBallAt: string | null;
  picks: number; scored: number; messages: number; recent: { seq: number; text: string }[];
};
const card = 'rounded-2xl bg-turf p-5';
const button = 'rounded-lg bg-lime px-4 py-3 font-semibold text-pitch disabled:opacity-50';
const message = (e: unknown) => (e instanceof Error ? e.message : 'Request failed');

export default function Admin({ notify }: { notify: (text: string) => void }) {
  const { user } = useSession();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isAdmin = user?.role === 'ADMIN';

  const load = useCallback(() => {
    authed<Stats>('/admin/stats').then((s) => { setStats(s); setError(''); }, (e) => setError(message(e)));
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [isAdmin, load]);

  if (user === undefined) return <p role="status" className={card}>Checking access…</p>;
  if (!isAdmin) return <p className={card}>This page is for admins only.</p>;

  async function act(path: string, body: object, done: string) {
    setBusy(true);
    try {
      await authed(path, body);
      notify(done);
    } catch (e) {
      notify(message(e));
    }
    load();
    setBusy(false);
  }

  return (
    <section className={card}>
      <h1 className="text-2xl font-bold">Admin dashboard</h1>
      {error && <p role="alert" className="mt-2 text-red-300">{error}</p>}
      {!stats ? <p role="status">Loading…</p> : (
        <>
          <div className="my-4 flex flex-wrap gap-2">
            <button className={button} disabled={busy || stats.running} onClick={() => act('/admin/simulator', { running: true }, 'Simulator started')}>Start simulator</button>
            <button className={button} disabled={busy || !stats.running} onClick={() => act('/admin/simulator', { running: false }, 'Simulator stopped')}>Stop simulator</button>
            <button className={button} disabled={busy} onClick={() => act('/matches/demo/simulate', {}, 'Ball bowled')}>Simulate one ball</button>
          </div>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              ['Match', stats.running ? 'Running' : 'Stopped'],
              ['Fans on this server', stats.fans],
              ['Database reply', `${stats.databaseMs} ms`],
              ['Deliveries saved', stats.lastSeq],
              ['Last ball', stats.lastBallAt ? new Date(stats.lastBallAt).toLocaleTimeString() : 'None'],
              ['Picks (scored)', `${stats.picks} (${stats.scored})`],
              ['Chat messages', stats.messages],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-white/20 p-3"><dt className="text-sm text-mist">{label}</dt><dd className="text-xl font-bold">{value}</dd></div>
            ))}
          </dl>
          <h2 className="mt-4 font-semibold">Recent deliveries</h2>
          <ul>{stats.recent.map((r) => <li key={r.seq} className="border-t border-white/10 py-2">#{r.seq} {r.text}</li>)}</ul>
        </>
      )}
    </section>
  );
}