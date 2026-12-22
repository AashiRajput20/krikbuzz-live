import { useEffect, useState } from 'react';
import type { HealthResponse } from '../../shared/src/types';

export default function App() {
  const [message, setMessage] = useState('Checking the API…');

  useEffect(() => {
    fetch('/api/health')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<HealthResponse>;
      })
      .then((data) => setMessage(`API is ${data.status}`))
      .catch(() => setMessage('API is unreachable. Start it with npm run dev.'));
  }, []);

  return (
    <main className="grid min-h-screen place-content-center bg-pitch p-6 text-center text-white">
      <h1 className="text-4xl font-bold text-lime">Krikbuzz Live</h1>
      <p role="status" className="mt-3">{message}</p>
    </main>
  );
}