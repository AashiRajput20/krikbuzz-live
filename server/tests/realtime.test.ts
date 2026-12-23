import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { createHub, type LiveEvent } from '../src/realtime/hub';

let stop = () => {};
afterEach(() => stop());

async function start(delayMs = 0) {
  const logs: Record<string, LiveEvent[]> = { demo: [], other: [] };
  const hub = createHub(
    {
      startSeq: async (id) => (logs[id] ? 0 : null),
      async eventsSince(id, seq, limit) {
        const page = logs[id].filter((e) => e.seq > seq).slice(0, limit);
        await new Promise((r) => setTimeout(r, delayMs));
        return page;
      },
    },
    { pollMs: 20 },
  );
  const server = createServer();
  hub.attach(server);
  await new Promise<void>((r) => server.listen(0, r));
  const port = (server.address() as AddressInfo).port;
  stop = () => {
    hub.close();
    server.close();
  };
  const add = (n: number, id = 'demo') => {
    for (let i = 0; i < n; i++) logs[id].push({ seq: logs[id].length + 1 });
    hub.wake(id);
  };
  const connect = (query = 'matchId=demo&since=0') => {
    const ws = new WebSocket(`ws://localhost:${port}/ws?${query}`);
    const seqs: number[] = [];
    ws.on('message', (data) => {
      const message = JSON.parse(String(data));
      if (message.type === 'ball') seqs.push(message.seq);
    });
    return { ws, seqs };
  };
  return { add, connect };
}

const upTo = (n: number, from = 1) => Array.from({ length: n - from + 1 }, (_, i) => i + from);
const wait = (check: () => boolean) =>
  new Promise<void>((resolve, reject) => {
    const started = Date.now();
    const timer = setInterval(() => {
      if (!check() && Date.now() - started < 3000) return;
      clearInterval(timer);
      if (check()) resolve();
      else reject(new Error('Timed out'));
    }, 5);
  });

describe('live feed', () => {
  it('replays missed balls in order after a reconnect', async () => {
    const { add, connect } = await start();
    add(5);
    const first = connect();
    await wait(() => first.seqs.length === 5);
    first.ws.terminate();
    add(450);
    const again = connect('matchId=demo&since=5');
    await wait(() => again.seqs.length >= 450);
    expect(again.seqs).toEqual(upTo(455, 6));
  });

  it('has no gaps or repeats when balls arrive during replay', async () => {
    const { add, connect } = await start(15);
    add(300);
    const early = connect('matchId=demo&since=300');
    const late = connect();
    for (let i = 0; i < 20; i++) {
      add(1);
      await new Promise((r) => setTimeout(r, 7));
    }
    await wait(() => late.seqs.length >= 320 && early.seqs.length >= 20);
    expect(late.seqs).toEqual(upTo(320));
    expect(early.seqs).toEqual(upTo(320, 301));
  });

  it('delivers to 50 clients within a second', async () => {
    const { add, connect } = await start();
    const clients = Array.from({ length: 50 }, () => connect());
    await wait(() => clients.every((c) => c.ws.readyState === WebSocket.OPEN));
    const sent = Date.now();
    add(3);
    await wait(() => clients.every((c) => c.seqs.length === 3));
    expect(Date.now() - sent).toBeLessThan(1000);
  });

  it('keeps matches apart and refuses unknown ones', async () => {
    const { add, connect } = await start();
    const demo = connect();
    const other = connect('matchId=other&since=0');
    add(2);
    await wait(() => demo.seqs.length === 2);
    expect(other.seqs).toEqual([]);
    const bad = connect('matchId=nope');
    const code = await new Promise((r) => bad.ws.on('close', r));
    expect(code).toBe(4004);
  });
});