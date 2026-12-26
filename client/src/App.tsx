import { CircleHelp, ListOrdered, Menu, MessageCircle, Radio, Share2, Target, Trophy } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { EmptyState, ErrorState, Skeleton } from './components/ui';
import { useLiveMatch } from './live';
import { useScorecard } from './offline';
import { AuthForm, More, Profile } from './pages/Account';
import BallFeed from './pages/BallFeed';
import Chat from './pages/Chat';
import { Ask } from './pages/Fans';
import MatchCentre from './pages/MatchCentre';
import { Leaderboard, Predict } from './pages/Predictions';
import Admin from './pages/Admin';

const tabs = [
  { id: 'live', label: 'Live', Icon: Radio },
  { id: 'balls', label: 'Balls', Icon: ListOrdered },
  { id: 'predict', label: 'Predict', Icon: Target },
  { id: 'leaderboard', label: 'Ranks', Icon: Trophy },
  { id: 'chat', label: 'Chat', Icon: MessageCircle },
  { id: 'ask', label: 'Ask', Icon: CircleHelp },
  { id: 'more', label: 'More', Icon: Menu },
];

export default function App() {
  const [hash, setHash] = useState(location.hash);
  const [toast, setToast] = useState('');
  const [attempt, setAttempt] = useState(0);
  const page = hash.slice(1) || 'live';
  const { match, status, ready } = useLiveMatch(attempt);
  const reconnect = useCallback(() => setAttempt((n) => n + 1), []);
  const { view, notice, online } = useScorecard(match, status, reconnect);

  useEffect(() => {
    const onChange = () => setHash(location.hash);
    addEventListener('hashchange', onChange);
    return () => removeEventListener('hashchange', onChange);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  const activeTab = tabs.some((t) => t.id === page) || page === 'live' ? page : 'more';

  // Changes when an over starts or ends, which is when picks and points change
  const legal = match?.batting.legalBalls ?? 0;
  const refresh = `${match?.status}-${Math.floor(legal / 6)}-${Math.ceil(legal / 6)}`;

  async function share() {
    try {
      await navigator.clipboard.writeText(location.href);
      setToast('Link copied');
    } catch {
      setToast('Could not copy. Copy the address bar instead.');
    }
  }

  return (
    <div className="min-h-screen pb-24 sm:pb-8">
      <header className="mx-auto flex max-w-5xl items-center gap-4 p-4">
        <span className="font-score text-2xl font-bold text-lime">Krikbuzz Live</span>
        <span role="status" className="rounded border border-mist/40 px-2 text-xs text-mist">
          {!online ? 'Offline' : status === 'live' ? '● Live' : status === 'connecting' ? 'Connecting…' : 'Reconnecting…'}
        </span>
        <button onClick={share} aria-label="Copy match link" className="ml-auto p-2"><Share2 aria-hidden /></button>
      </header>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 flex border-t border-white/10 bg-turf sm:static sm:mx-auto sm:max-w-5xl sm:gap-2 sm:border-0 sm:bg-transparent sm:px-4">
        {tabs.map(({ id, label, Icon }) => (
          <a key={id} href={`#${id}`} aria-current={activeTab === id ? 'page' : undefined}
            className="flex flex-1 flex-col items-center gap-1 py-3 text-xs sm:text-sm aria-[current=page]:text-lime sm:flex-none sm:flex-row sm:rounded-lg sm:px-4 sm:aria-[current=page]:bg-turf">
            <Icon aria-hidden size={20} />{label}
          </a>
        ))}
      </nav>

      <main className="mx-auto max-w-5xl p-4">
        {page === 'live' || page === 'balls' ? (
          view ? (
            <>
              {notice && <p role="alert" className="mb-3 rounded-lg bg-white p-3 font-semibold text-pitch">{notice}</p>}
              {page === 'balls' ? <BallFeed balls={view.balls} /> : <MatchCentre match={view} />}
            </>
          )
          : status === 'reconnecting' ? <ErrorState onRetry={reconnect} />
          : ready ? <EmptyState text="Waiting for the first ball. Start the simulator to see play." />
          : <Skeleton />
        )
          : page === 'predict' ? <Predict refresh={refresh} notify={setToast} />
          : page === 'leaderboard' ? <Leaderboard refresh={refresh} notify={setToast} />
          : page === 'chat' ? <Chat />
          : page === 'ask' ? <Ask />
          : page === 'login' ? <AuthForm notify={setToast} />
          : page === 'signup' ? <AuthForm signup notify={setToast} />
          : page === 'profile' ? <Profile />
          : page === 'admin' ? <Admin notify={setToast} />
          : <More />}
      </main>

      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-20 flex justify-center">
        {toast && <p className="rounded-lg bg-white px-4 py-2 font-semibold text-pitch">{toast}</p>}
      </div>
    </div>
  );
}