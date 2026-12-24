import { useCallback, useEffect, useState } from 'react';
import { authed, useSession } from '../api';
import { EmptyState } from '../components/ui';

type Over = { inningsNumber: number; overNumber: number };
type Mine = Over & { id: string; bucket: string; points: number | null };
type Props = { refresh: string; notify: (text: string) => void };
type Row = { userId: string; name: string; points: number };
const card = 'rounded-2xl bg-turf p-5';
const message = (e: unknown) => (e instanceof Error ? e.message : 'Request failed');

export function Predict({ refresh, notify }: Props) {
  const { user } = useSession();
  const [data, setData] = useState<{ open: Over | null; mine: Mine[] } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    authed<{ open: Over | null; mine: Mine[] }>('/matches/demo/predictions')
      .then((d) => { setData(d); setError(''); }, (e) => setError(message(e)));
  }, []);
  useEffect(() => { if (user) load(); }, [user, refresh, load]);

  if (user === null) return <p className={card}>To make a prediction, <a href="#login" className="underline">log in</a>.</p>;
  if (error) return <p role="alert" className={card}>{error} <button onClick={load} className="underline">Try again</button></p>;
  if (!user || !data) return <p role="status" className={card}>Loading predictions…</p>;

  const { open, mine } = data;
  const picked = mine.find((p) => p.inningsNumber === open?.inningsNumber && p.overNumber === open.overNumber);

  async function pick(bucket: string) {
    setBusy(true);
    try {
      await authed('/matches/demo/predictions', { ...open, bucket });
      notify('Prediction locked in');
    } catch (e) {
      notify(message(e));
    }
    load();
    setBusy(false);
  }

  return (
    <section className={card}>
      <h1 className="text-2xl font-bold">{open ? `Predict over ${open.overNumber + 1}` : 'No over open'}</h1>
      <p className="text-mist">Correct earns 10 points, one bucket away earns 3. One pick per over.</p>
      {open && (
        <div role="group" aria-label="Runs in the over" className="my-4 grid grid-cols-3 gap-2">
          {['0-5', '6-10', '11+'].map((b) => (
            <button key={b} onClick={() => pick(b)} disabled={busy || !!picked} aria-pressed={picked?.bucket === b}
              className="rounded-xl border border-white/20 py-5 text-xl font-bold disabled:opacity-60 aria-pressed:bg-lime aria-pressed:text-pitch aria-pressed:opacity-100">
              {b}
            </button>
          ))}
        </div>
      )}
      {mine.length > 0 && <h2 className="mt-4 font-semibold">Your recent picks</h2>}
      <ul>
        {mine.map((p) => (
          <li key={p.id} className="flex justify-between border-t border-white/10 py-2">
            <span>Innings {p.inningsNumber}, over {p.overNumber + 1}: {p.bucket}</span>
            <strong>{p.points === null ? 'Waiting' : `${p.points} pts`}</strong>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Leaderboard({ refresh }: Props) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    authed<{ leaderboard: Row[] }>('/matches/demo/leaderboard')
      .then((d) => { setRows(d.leaderboard); setError(''); }, (e) => setError(message(e)));
  }, [refresh]);

  if (error) return <p role="alert" className={card}>{error}</p>;
  if (!rows) return <p role="status" className={card}>Loading leaderboard…</p>;
  if (!rows.length) return <EmptyState text="No points yet. Make a prediction to join the board." />;
  return (
    <section className={card}>
      <h1 className="mb-3 text-2xl font-bold">Leaderboard</h1>
      <table className="w-full text-left">
        <thead className="text-mist"><tr><th className="py-2">Rank</th><th>Fan</th><th className="text-right">Points</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.userId} className="border-t border-white/10"><td className="py-3">{i + 1}</td><td>{r.name}</td><td className="text-right font-bold">{r.points}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}