import { useEffect, useState } from 'react';

export type User = { id: string; email: string; displayName: string; role: 'FAN' | 'ADMIN' };
const KEY = 'krikbuzz-token';

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, init).catch(() => null);
  if (!res) throw new Error('Cannot reach the server');
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'Request failed. Try again.');
  return data as T;
}

export async function authenticate(mode: 'login' | 'signup', body: object) {
  const data = await call<{ token: string; user: User }>(`/auth/${mode}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  localStorage.setItem(KEY, data.token);
  return data.user;
}

/** undefined while loading, null when logged out. */
export function useSession() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => {
    const token = localStorage.getItem(KEY);
    if (!token) return setUser(null);
    call<{ user: User }>('/auth/me', { headers: { Authorization: `Bearer ${token}` } })
      .then((data) => setUser(data.user), () => setUser(null));
  }, []);
  const logout = () => {
    localStorage.removeItem(KEY);
    setUser(null);
  };
  return { user, logout };
}
/** A request that carries the login token. Passing a body makes it a POST. */
export function authed<T>(path: string, body?: object) {
  const headers: Record<string, string> = { Authorization: `Bearer ${localStorage.getItem(KEY) ?? ''}` };
  if (body) headers['Content-Type'] = 'application/json';
  return call<T>(path, { method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body) });
}