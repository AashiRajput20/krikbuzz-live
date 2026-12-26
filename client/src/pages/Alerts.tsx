import { useEffect, useState } from 'react';
import { authed } from '../api';

const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const toBytes = (key: string) =>
  Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function registration() {
  const found = await navigator.serviceWorker.getRegistration();
  if (!found) throw new Error('Alerts work only on the deployed site');
  return found;
}

export default function Alerts() {
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (supported) registration().then((r) => r.pushManager.getSubscription()).then((s) => setOn(!!s), () => {});
  }, []);

  if (!supported) return <p className="text-mist">This browser does not support wicket alerts.</p>;

  async function toggle() {
    setBusy(true);
    setError('');
    try {
      const { pushManager } = await registration();
      const current = await pushManager.getSubscription();
      if (on && current) {
        await authed('/push/unsubscribe', { endpoint: current.endpoint });
        await current.unsubscribe();
        setOn(false);
      } else {
        const { publicKey } = await authed<{ publicKey: string | null }>('/push/key');
        if (!publicKey) throw new Error('Alerts are not set up on the server');
        if ((await Notification.requestPermission()) !== 'granted') throw new Error('Notification permission was not given');
        const next = current ?? (await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(publicKey) }));
        await authed('/push/subscribe', next.toJSON());
        setOn(true);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not change alerts');
    }
    setBusy(false);
  }

  return (
    <div>
      <button onClick={toggle} disabled={busy} aria-pressed={on} className="w-full rounded-lg border border-white/20 p-3 disabled:opacity-50">
        Wicket alerts on this device: {on ? 'On' : 'Off'}
      </button>
      {error && <p role="alert" className="mt-2 text-red-300">{error}</p>}
    </div>
  );
}