import { describe, expect, it, vi } from 'vitest';
import { allowedEndpoint, type PushStore, sendWicketAlert } from '../src/push';

const device = (endpoint: string) => ({ endpoint, userId: 'u', p256dh: 'p', auth: 'a' });

describe('wicket notifications', () => {
  it('accepts only real push services', () => {
    expect(allowedEndpoint('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
    expect(allowedEndpoint('http://fcm.googleapis.com/x')).toBe(false);
    expect(allowedEndpoint('https://localhost/x')).toBe(false);
    expect(allowedEndpoint('https://evilpush.apple.com.example.org/x')).toBe(false);
  });

  it('reaches every device once and drops dead ones', async () => {
    const claimed = new Set<string>();
    const store = {
      all: async () => [device('phone'), device('laptop')],
      claim: async (user: string, ball: string) => !claimed.has(user + ball) && !!claimed.add(user + ball),
      remove: vi.fn(),
    } as unknown as PushStore;
    const send = vi.fn(async (d: { endpoint: string }) => {
      if (d.endpoint === 'laptop') throw { statusCode: 410 };
    });
    await sendWicketAlert(store, send, 'ball-1', 'OUT!');
    await sendWicketAlert(store, send, 'ball-1', 'OUT!');
    expect(send).toHaveBeenCalledTimes(2);
    expect(store.remove).toHaveBeenCalledWith('laptop');
  });
});