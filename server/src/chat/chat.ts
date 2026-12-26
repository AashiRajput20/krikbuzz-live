import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import { type RequestHandler, Router } from 'express';
import { Redis } from 'ioredis';
import { type WebSocket, WebSocketServer } from 'ws';
import { z } from 'zod';
import { getDb } from '../db';
import type { Verdict } from './moderation';

export type ChatView = { id: string; userId: string; name: string; text: string; createdAt: string };

export interface ChatStore {
  matchExists(matchId: string): Promise<boolean>;
  save(matchId: string, user: { id: string; displayName: string }, text: string): Promise<ChatView>;
  recent(matchId: string): Promise<ChatView[]>;
}

export function chatStore(connectionString: string): ChatStore {
  const db = getDb(connectionString);
  return {
    matchExists: async (id) => !!(await db.match.findUnique({ where: { id } })),
    async save(matchId, user, text) {
      const row = await db.chatMessage.create({ data: { matchId, userId: user.id, text } });
      return { id: row.id, userId: user.id, name: user.displayName, text, createdAt: row.createdAt.toISOString() };
    },
    async recent(matchId) {
      const rows = await db.chatMessage.findMany({ where: { matchId }, orderBy: { createdAt: 'desc' }, take: 50 });
      const users = await db.user.findMany({
        where: { id: { in: rows.map((r) => r.userId) } },
        select: { id: true, displayName: true },
      });
      return rows.reverse().map((r) => ({
        id: r.id,
        userId: r.userId,
        name: users.find((u) => u.id === r.userId)?.displayName ?? 'Former fan',
        text: r.text,
        createdAt: r.createdAt.toISOString(),
      }));
    },
  };
}

/** Sockets on /ws/chat. Redis passes new messages between servers. */
export function createChatHub(store: ChatStore, redisUrl = process.env.REDIS_URL) {
  const rooms = new Map<string, Set<WebSocket>>();
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const origin = randomUUID();
  const connect = () => new Redis(redisUrl!).on('error', (e) => console.error('Redis:', e.message));
  const publisher = redisUrl ? connect() : undefined;

  function deliver(matchId: string, message: ChatView) {
    const data = JSON.stringify({ type: 'message', message });
    for (const ws of rooms.get(matchId) ?? []) {
      // A client that cannot keep up is dropped; it gets history again on reconnect
      if (ws.bufferedAmount > 1_000_000) ws.terminate();
      else if (ws.readyState === ws.OPEN) ws.send(data);
    }
  }

  if (redisUrl) {
    const subscriber = connect();
    subscriber.on('message', (_channel, raw) => {
      const event = JSON.parse(raw);
      if (event.origin !== origin) deliver(event.matchId, event.message);
    });
    void subscriber.subscribe('chat').catch(() => {});
  }

  const alive = new WeakSet<WebSocket>();
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.has(ws)) ws.terminate();
      else {
        alive.delete(ws);
        ws.ping();
      }
    }
  }, 15_000);

  async function join(ws: WebSocket, matchId: string) {
    ws.on('error', () => ws.terminate());
    if (!(await store.matchExists(matchId))) return ws.close(4004, 'Match not found');
    if (ws.readyState !== ws.OPEN) return;
    const room = rooms.get(matchId) ?? new Set<WebSocket>();
    rooms.set(matchId, room.add(ws));
    alive.add(ws);
    ws.on('pong', () => alive.add(ws));
    ws.on('close', () => room.delete(ws));
    // Joined before reading history, so nothing falls between; the client removes repeats
    ws.send(JSON.stringify({ type: 'history', messages: await store.recent(matchId) }));
  }

  return {
    attach(server: Server) {
      server.on('upgrade', (req, socket, head) => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        if (url.pathname !== '/ws/chat') return;
        wss.handleUpgrade(req, socket, head, (ws) => {
          join(ws, url.searchParams.get('matchId') ?? '').catch((error) => {
            console.error(error);
            ws.close(1011, 'Server error');
          });
        });
      });
    },
    publish(matchId: string, message: ChatView) {
      deliver(matchId, message);
      void publisher?.publish('chat', JSON.stringify({ origin, matchId, message })).catch(() => {});
    },
    close() {
      clearInterval(heartbeat);
      wss.clients.forEach((ws) => ws.terminate());
    },
  };
}

export type ChatDeps = {
  store: ChatStore;
  moderate: (text: string) => Promise<Verdict>;
  allow: (userId: string) => Promise<boolean>;
  publish: (matchId: string, message: ChatView) => void;
};

const body = z.object({ text: z.string().trim().min(1).max(500) });

export function chatRoutes({ store, moderate, allow, publish }: ChatDeps, requireAuth: RequestHandler) {
  const router = Router();
  router.post('/:id/chat', requireAuth, async (req, res) => {
    const input = body.safeParse(req.body);
    if (!input.success) return void res.status(400).json({ error: 'Write 1 to 500 characters' });
    const matchId = String(req.params.id);
    if (!(await store.matchExists(matchId))) return void res.status(404).json({ error: 'Match not found' });
    if (!(await allow(res.locals.user.id))) {
      return void res.status(429).json({ error: 'Too fast. Five messages every 10 seconds.' });
    }
    // Moderation runs before anything is saved or shown
    const verdict = await moderate(input.data.text);
    if (verdict === 'blocked') return void res.status(422).json({ error: 'That message breaks the chat rules' });
    if (verdict === 'unavailable') {
      return void res.status(503).json({ error: 'We cannot check messages right now. Try again shortly.' });
    }
    const message = await store.save(matchId, res.locals.user, input.data.text);
    publish(matchId, message);
    res.status(201).json({ message });
  });
  return router;
}