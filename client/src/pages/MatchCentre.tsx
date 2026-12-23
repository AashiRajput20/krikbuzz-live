import { Delivery } from '../components/ui';
import type { Match } from '../data';
import { formatOvers, requiredRate, runRate } from '../score';

export default function MatchCentre({ match }: { match: Match }) {
  const { batting, bowler, partnership, target, maxBalls } = match;
  const required = target === null ? null : requiredRate(target, batting.runs, batting.legalBalls, maxBalls);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <section aria-label="Scoreboard" className="rounded-2xl border border-lime/30 bg-turf p-5 lg:col-span-2">
        <p className="text-sm font-semibold text-lime">{match.status}</p>
        <div className="mt-4 flex items-center gap-3">
          <span aria-hidden className="grid size-12 place-content-center rounded-full bg-sky-600 font-bold">{batting.code}</span>
          <h1 className="text-xl font-semibold">{batting.name}</h1>
        </div>
        <p className="font-score mt-2 text-7xl font-bold sm:text-8xl">
          {batting.runs}/{batting.wickets}
        </p>
        <p className="text-2xl text-mist">{formatOvers(batting.legalBalls)} overs</p>
        {target !== null && (
          <p className="text-mist">
            Need {Math.max(target - batting.runs, 0)} from {maxBalls - batting.legalBalls} balls
          </p>
        )}
        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2">
          <div><dt className="text-sm text-mist">Current run rate</dt><dd className="text-xl font-bold">{runRate(batting.runs, batting.legalBalls)}</dd></div>
          {required && <div><dt className="text-sm text-mist">Required run rate</dt><dd className="text-xl font-bold">{required}</dd></div>}
          {target !== null && <div><dt className="text-sm text-mist">Target</dt><dd className="text-xl font-bold">{target}</dd></div>}
        </dl>
      </section>

      <section aria-label="Players" className="space-y-3 rounded-2xl bg-turf p-5">
        {match.batters.map((b) => (
          <div key={b.role} className="flex justify-between gap-3">
            <p>{b.name}<span className="block text-sm text-mist">{b.role}</span></p>
            <p className="font-bold">{b.runs} <span className="font-normal text-mist">({b.balls})</span></p>
          </div>
        ))}
        <div className="flex justify-between gap-3 border-t border-white/10 pt-3">
          <p>{bowler.name}<span className="block text-sm text-mist">Bowler, {bowler.overs} overs</span></p>
          <p className="font-bold">{bowler.figures}</p>
        </div>
        <p className="border-t border-white/10 pt-3">Partnership: <strong>{partnership.runs}</strong> from {partnership.balls} balls</p>
      </section>

      <section aria-labelledby="recent" className="min-w-0 rounded-2xl bg-turf p-5 lg:col-span-3">
        <h2 id="recent" className="mb-3 font-semibold">Recent deliveries, oldest first</h2>
        <ol className="flex gap-2 overflow-x-auto">
          {match.balls.slice(0, 12).reverse().map((b) => <li key={b.seq}><Delivery result={b.result} /></li>)}
        </ol>
      </section>
    </div>
  );
}