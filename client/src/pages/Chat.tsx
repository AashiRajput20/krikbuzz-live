import { type FormEvent, useEffect, useState } from 'react';
import { authed, useSession } from '../api';
import { EmptyState } from '../components/ui';

type Message = { id: string; userId: string; name: string; text: string; createdAt: string };

function useChat() {
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [online, setOnline] = useState(false);

  useEffect(() => {
    let socket: WebSocket;
    let timer: number;
    let stopped = false;
    const merge = (incoming: Message[]) =>
      setMessages((old) => {
        const all = new Map([...(old ?? []), ...incoming].map((m) => [m.id, m]));
        return [...all.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(-100);
      });
    function connect() {
      const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
      socket = new WebSocket(`${protocol}://${location.host}/ws/chat?matchId=demo`);
      socket.onopen = () => setOnline(true);
      socket.onmessage = ({ data }) => {
        const event = JSON.parse(data);
        merge(event.type === 'history' ? event.messages : [event.message]);
      };
      socket.onclose = () => {
        setOnline(false);
        if (!stopped) timer = window.setTimeout(connect, 2000 + Math.random() * 1000);
      };
    }
    connect();
    return () => {
      stopped = true;
      clearTimeout(timer);
      socket.close();
    };
  }, []);

  return { messages, online };
}

export default function Chat() {
  const { user } = useSession();
  const { messages, online } = useChat();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await authed('/matches/demo/chat', { text });
      setText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Message not sent');
    }
    setBusy(false);
  }

  return (
    <section className="rounded-2xl bg-turf p-5">
      <h1 className="text-2xl font-bold">Fan chat</h1>
      <p role="status" className="mb-3 text-sm text-mist">{online ? 'Connected' : 'Connecting…'}</p>
      {!messages ? <p>Loading messages…</p> : !messages.length ? <EmptyState text="No messages yet. Start the conversation." /> : (
        <ul aria-live="polite" className="flex max-h-[50vh] flex-col-reverse gap-3 overflow-y-auto">
          {[...messages].reverse().map((m) => (
            <li key={m.id} className="break-words">
              <strong>{m.name}</strong>{' '}
              <time dateTime={m.createdAt} className="text-sm text-mist">
                {new Date(m.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
              </time>
              <p>{m.text}</p>
            </li>
          ))}
        </ul>
      )}
      {user === null && <p className="mt-4"><a href="#login" className="underline">Log in</a> to join the chat.</p>}
      {user && (
        <form onSubmit={send} className="mt-4">
          <div className="flex gap-2">
            <input aria-label="Message" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} required
              placeholder="Say something" className="min-w-0 flex-1 rounded-lg border border-white/20 bg-pitch p-3" />
            <button disabled={busy} className="rounded-lg bg-lime px-5 font-semibold text-pitch disabled:opacity-50">Send</button>
          </div>
          {error && <p role="alert" className="mt-2 text-red-300">{error}</p>}
          <p className="mt-1 text-right text-sm text-mist">{text.length}/500</p>
        </form>
      )}
    </section>
  );
}