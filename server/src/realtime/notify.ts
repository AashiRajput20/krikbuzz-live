import { Redis } from 'ioredis';

/**
 * Redis only says "there is a new ball". The balls themselves come from
 * PostgreSQL, so a lost message delays an update but never loses one.
 */
export function notifier(url = process.env.REDIS_URL) {
  if (!url) return { publish: (_matchId: string) => {}, subscribe: (_wake: (matchId: string) => void) => {} };
  const connect = () => new Redis(url).on('error', (e) => console.error('Redis:', e.message));
  const publisher = connect();
  return {
    publish: (matchId: string) => void publisher.publish('balls', matchId).catch(() => {}),
    subscribe(wake: (matchId: string) => void) {
      const subscriber = connect();
      subscriber.on('message', (_channel, matchId) => wake(matchId));
      void subscriber.subscribe('balls').catch(() => {});
    },
  };
}