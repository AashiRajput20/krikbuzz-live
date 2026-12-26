import { useEffect, useState } from 'react';
import type { Match } from './data';
import type { Status } from './live';

const KEY = 'krikbuzz-scorecard';
type Saved = { match: Match; at: number };

function read(): Saved | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
}

/** Keeps the last scorecard, and says clearly when it is not live. */
export function useScorecard(match: Match | null, status: Status, reconnect: () => void) {
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    const up = () => {
      setOnline(true);
      reconnect(); // fetch the current innings again
    };
    const down = () => setOnline(false);
    addEventListener('online', up);
    addEventListener('offline', down);
    return () => {
      removeEventListener('online', up);
      removeEventListener('offline', down);
    };
  }, [reconnect]);

  const fresh = online && status === 'live';
  useEffect(() => {
    if (!match || !fresh) return;
    try {
      localStorage.setItem(KEY, JSON.stringify({ match, at: Date.now() }));
    } catch {
      // Storage is full or blocked: offline viewing is just unavailable
    }
  }, [match, fresh]);

  const saved = !fresh && !match ? read() : null;
  const view = match ?? saved?.match ?? null;
  let notice = '';
  if (view && !fresh) {
    const when = saved ? ` Saved ${new Date(saved.at).toLocaleString()}.` : '';
    notice = `${online ? 'Reconnecting.' : 'You are offline.'} This score is not live.${when}`;
  }
  return { view, notice, online };
}