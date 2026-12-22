import { Delivery, EmptyState } from '../components/ui';
import type { Ball } from '../data';

export default function BallFeed({ balls }: { balls: Ball[] }) {
  if (balls.length === 0) return <EmptyState text="No deliveries yet. They appear here when play starts." />;
  return (
    <section aria-labelledby="feed">
      <h1 id="feed" className="mb-4 text-2xl font-bold">Ball by ball</h1>
      <ol className="divide-y divide-white/10 rounded-2xl bg-turf">
        {balls.map((b) => (
          <li key={b.seq} className="flex items-center gap-4 p-4">
            <span className="w-10 text-mist">{b.over}</span>
            <Delivery result={b.result} />
            <p className="min-w-0 flex-1">{b.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}