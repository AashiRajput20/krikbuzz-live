import type { Server } from 'node:http';
import { getDb } from './db';

type Options = {
  port: number;
  databaseUrl: string;
  hub: { attach(server: Server): void; wake(matchId: string): void; watching(): boolean };
  step: (matchId: string, auto?: boolean) => Promise<unknown>;
};

/** Listens locally. On Vercel the platform drives the exported server instead. */
export function serve(server: Server, { port, databaseUrl, hub, step }: Options) {
  hub.attach(server);
  if (!process.env.VERCEL) {
    server.listen(port, () => console.log(`API listening on http://localhost:${port}`));
    return;
  }

  // Vercel cannot run a worker, so the match advances only while someone is watching
  const db = getDb(databaseUrl);
  let busy = false;
  setInterval(async () => {
    if (busy || !hub.watching()) return;
    busy = true;
    try {
      const last = await db.ball.findFirst({ where: { matchId: 'demo' }, orderBy: { seq: 'desc' } });
      // Another instance may have just bowled
      if (!last || Date.now() - last.createdAt.getTime() >= 2300) {
        await step('demo',true);
        hub.wake('demo');
      }
    } catch (error) {
      console.error('Tick skipped:', error instanceof Error ? error.message : error);
    }
    busy = false;
  }, 500);
}