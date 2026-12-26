import type { Server } from 'node:http';
import { type WebSocket, WebSocketServer } from 'ws';

export type LiveEvent = { seq: number; [key: string]: unknown };
export interface EventSource {
  /** The seq just before the current innings, or null for an unknown match. */
  startSeq(matchId: string): Promise<number | null>;
  /** Events after seq, oldest first, at most `limit`. */
  eventsSince(matchId: string, seq: number, limit: number): Promise<LiveEvent[]>;
}

type Client = { ws: WebSocket; cursor: number; ready: boolean; alive: boolean };
type Room = { clients: Set<Client>; busy: boolean; again: boolean };
const PAGE = 200;
const MAX_BUFFERED = 1_000_000;

/**
 * Replay and live delivery share one path: each client has a cursor into the
 * ordered ball log, and one pump per match moves it forward. There is no
 * separate "switch to live" step, so there is nothing to race.
 */
export function createHub(source: EventSource, { pollMs = 500, heartbeatMs = 15_000 } = {}) {
  const rooms = new Map<string, Room>();
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });

  async function pump(matchId: string) {
    const room = rooms.get(matchId);
    if (!room) return;
    if (room.busy) return void (room.again = true);
    room.busy = true;
    try {
      let more = true;
      while (more || room.again) {
        more = room.again = false;
        // Snapshot first: a client that joins during a query waits for the next pass
        const groups = new Map<number, Client[]>();
        for (const c of room.clients) {
          if (c.ws.bufferedAmount > MAX_BUFFERED) continue; // slow client: resume later, lose nothing
          groups.set(c.cursor, [...(groups.get(c.cursor) ?? []), c]);
        }
        for (const [cursor, clients] of groups) {
          const events = await source.eventsSince(matchId, cursor, PAGE);
          const messages = events.map((e) => JSON.stringify({ ...e, type: 'ball', matchId }));
          if (events.length === PAGE) more = true;
          for (const c of clients) {
            if (c.ws.readyState !== c.ws.OPEN) continue;
            messages.forEach((m) => c.ws.send(m));
            c.cursor = events.at(-1)?.seq ?? c.cursor;
            if (!c.ready && events.length < PAGE) {
              c.ready = true;
              c.ws.send(JSON.stringify({ type: 'ready', matchId }));
            }
          }
        }
      }
    } catch (error) {
      console.error('Live delivery failed, will retry:', error);
    } finally {
      room.busy = false;
    }
  }

  async function join(ws: WebSocket, url: URL) {
    ws.on('error', () => ws.terminate());
    const matchId = url.searchParams.get('matchId') ?? '';
    const since = url.searchParams.get('since');
    if (since !== null && !/^\d{1,9}$/.test(since)) return ws.close(4000, 'Bad since');
    const start = await source.startSeq(matchId);
    if (start === null) return ws.close(4004, 'Match not found');
    if (ws.readyState !== ws.OPEN) return;

    const room = rooms.get(matchId) ?? { clients: new Set<Client>(), busy: false, again: false };
    rooms.set(matchId, room);
    const client: Client = { ws, cursor: since === null ? start : Number(since), ready: false, alive: true };
    room.clients.add(client);
    ws.on('pong', () => (client.alive = true));
    ws.on('close', () => room.clients.delete(client));
    await pump(matchId);
  }

  const poll = setInterval(() => {
    for (const [id, room] of rooms) if (room.clients.size) void pump(id);
  }, pollMs);
  const heartbeat = setInterval(() => {
    for (const room of rooms.values()) {
      for (const c of room.clients) {
        if (!c.alive) c.ws.terminate();
        else {
          c.alive = false;
          c.ws.ping();
        }
      }
    }
  }, heartbeatMs);

  return {
    attach(server: Server) {
      server.on('upgrade', (req, socket, head) => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        if (url.pathname === '/ws/chat') return; // the chat hub handles this        
        if (url.pathname !== '/ws') return socket.destroy();
        wss.handleUpgrade(req, socket, head, (ws) => {
          join(ws, url).catch((error) => {
            console.error(error);
            ws.close(1011, 'Server error');
          });
        });
      });
    },
    wake: (matchId: string) => void pump(matchId),
    fans: () => [...rooms.values()].reduce((n, room) => n + room.clients.size, 0),
    watching: () => [...rooms.values()].some((r) => r.clients.size > 0),
    close() {
      clearInterval(poll);
      clearInterval(heartbeat);
      wss.clients.forEach((ws) => ws.terminate());
    },
  };
}