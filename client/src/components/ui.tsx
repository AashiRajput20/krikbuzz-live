import { CircleAlert, Inbox } from 'lucide-react';

export function Skeleton() {
  return (
    <div role="status" aria-label="Loading match" className="space-y-3 motion-safe:animate-pulse">
      <div className="h-44 rounded-2xl bg-white/10" />
      <div className="h-24 rounded-xl bg-white/10" />
      <div className="h-24 rounded-xl bg-white/10" />
    </div>
  );
}

export function EmptyState({ text }: { text: string }) {
  return (
    <div className="grid justify-items-center gap-3 py-16 text-center text-mist">
      <Inbox aria-hidden />
      <p>{text}</p>
    </div>
  );
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="grid justify-items-center gap-3 py-16 text-center">
      <CircleAlert aria-hidden className="text-red-300" />
      <p>The match could not load. Check your connection and try again.</p>
      <button onClick={onRetry} className="rounded-lg bg-lime px-5 py-2 font-semibold text-pitch">
        Try again
      </button>
    </div>
  );
}

export function Delivery({ result }: { result: string }) {
  const tone =
    result === 'W' ? 'bg-red-500 text-white'
    : result === '4' || result === '6' ? 'bg-lime text-pitch'
    : 'bg-white/10 text-white';
  const label =
    result === 'W' ? 'Wicket' : result === 'Wd' ? 'Wide' : result === 'Nb' ? 'No-ball' : `${result} runs`;
  return (
    <span role="img" aria-label={label} className={`grid size-10 shrink-0 place-content-center rounded-full font-bold ${tone}`}>
      {result}
    </span>
  );
}