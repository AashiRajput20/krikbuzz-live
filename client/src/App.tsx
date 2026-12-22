import { ListOrdered, Menu, MessageCircle, Radio, Share2, Target } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ErrorState, Skeleton } from './components/ui';
import { type Match, sampleMatch } from './data';
import { Admin, AuthForm, More, Profile } from './pages/Account';
import BallFeed from './pages/BallFeed';
import { Ask, Chat, Leaderboard, Predict } from './pages/Fans';
import MatchCentre from './pages/MatchCentre';

const tabs = [
  { id: 'live', label: 'Live', Icon: Radio },
  { id: 'balls', label: 'Balls', Icon: ListOrdered },
  { id: 'predict', label: 'Predict', Icon: Target },
  { id: 'chat', label: 'Chat', Icon: MessageCircle },
  { id: 'more', label: 'More', Icon: Menu },
];

export default function App() {
  const [hash, setHash] = useState(location.hash);
  const [match, setMatch] = useState<Match | null>(null);
  const [failed, setFailed] = useState(false);
  const [toast, setToast] = useState('');
  const [attempt, setAttempt] = useState(0);
  // Preview states with #live-error, #chat-empty, #leaderboard-empty
  const [page = 'live', preview] = hash.slice(1).split('-').filter(Boolean);

  useEffect(() => {
    const onChange = () => setHash(location.hash);
    addEventListener('hashchange', onChange);
    return () => removeEventListener('hashchange', onChange);
  }, []);

  useEffect(() => {
    setFailed(false);
    setMatch(null);
    const timer = setTimeout(() => {
      if (preview === 'error') setFailed(true);
      else setMatch(preview === 'empty' ? { ...sampleMatch, balls: [] } : sampleMatch);
    }, 500);
    return () => clearTimeout(timer);
  }, [preview, attempt]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  const fan = { empty: preview === 'empty', notify: setToast };
  const activeTab = tabs.some((t) => t.id === page) || page === 'live' ? page : 'more';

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
        <span className="rounded border border-mist/40 px-2 text-xs text-mist">Sample data</span>
        <button onClick={share} aria-label="Copy match link" className="ml-auto p-2"><Share2 aria-hidden /></button>
      </header>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 flex border-t border-white/10 bg-turf sm:static sm:mx-auto sm:max-w-5xl sm:gap-2 sm:border-0 sm:bg-transparent sm:px-4">
        {tabs.map(({ id, label, Icon }) => (
          <a key={id} href={`#${id}`} aria-current={activeTab === id ? 'page' : undefined}
            className="flex flex-1 flex-col items-center gap-1 py-3 text-sm aria-[current=page]:text-lime sm:flex-none sm:flex-row sm:rounded-lg sm:px-4 sm:aria-[current=page]:bg-turf">
            <Icon aria-hidden size={20} />{label}
          </a>
        ))}
      </nav>

      <main className="mx-auto max-w-5xl p-4">
        {failed ? <ErrorState onRetry={() => { location.hash = page; setAttempt((n) => n + 1); }} />
          : !match ? <Skeleton />
          : page === 'balls' ? <BallFeed balls={match.balls} />
          : page === 'predict' ? <Predict {...fan} />
          : page === 'leaderboard' ? <Leaderboard {...fan} />
          : page === 'chat' ? <Chat {...fan} />
          : page === 'ask' ? <Ask {...fan} />
          : page === 'login' ? <AuthForm notify={setToast} />
          : page === 'signup' ? <AuthForm signup notify={setToast} />
          : page === 'profile' ? <Profile />
          : page === 'admin' ? <Admin />
          : page === 'more' ? <More />
          : <MatchCentre match={match} />}
      </main>

      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-24 z-20 flex justify-center">
        {toast && <p className="rounded-lg bg-white px-4 py-2 font-semibold text-pitch">{toast}</p>}
      </div>
    </div>
  );
}