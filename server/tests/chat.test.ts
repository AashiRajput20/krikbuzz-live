import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import WebSocket from 'ws';
import { createApp } from '../src/app';
import { type ChatStore, type ChatView, createChatHub } from '../src/chat/chat';
import { chatLimiter } from '../src/chat/limiter';
import { looksAbusive, moderator } from '../src/chat/moderation';
import type { UserStore } from '../src/users';

const secret = 'test-only-secret-not-for-real-use-123456';
const view: ChatView = { id: '1', userId: 'u', name: 'Fan', text: 'hi', createdAt: '2026-01-01T00:00:00.000Z' };
const fakeStore = () => ({
  matchExists: async (id: string) => id === 'demo',
  save: vi.fn(async () => view),
  recent: async () => [view],
});

function setup(moderate = moderator(undefined)) {
  const store = fakeStore();
  const publish = vi.fn();
  const app = createApp({
    users: { findById: async () => ({ id: 'u', displayName: 'Fan' }) } as unknown as UserStore,
    jwtSecret: secret,
    chat: { store, moderate, allow: chatLimiter(''), publish },
  });
  const token = jwt.sign({}, secret, { subject: 'u' });
  const send = (text: string) =>
    request(app).post('/api/matches/demo/chat').set('Authorization', `Bearer ${token}`).send({ text });
  return { app, store, publish, send };
}

describe('moderation', () => {
  it('blocks abuse, including disguised words', () => {
    for (const text of ['you idiot', 'I will kill you', 'f u c k', 'b@stard', 'chutiya']) {
      expect(looksAbusive(text), text).toBe(true);
    }
    for (const text of ['What a shot!', 'Bumrah will kill it', 'That was a stupid run out', 'India 4 the win']) {
      expect(looksAbusive(text), text).toBe(false);
    }
  });

  it('holds messages when the AI fails', async () => {
    const down = moderator(async () => Promise.reject(new Error('down')));
    const { send, store, publish } = setup(down);
    expect((await send('hello')).status).toBe(503);
    expect(store.save).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  });

  it('returns 422 when the AI blocks, without saving', async () => {
    const { send, store } = setup(moderator(async () => ({ allowed: false })));
    expect((await send('subtle abuse')).status).toBe(422);
    expect(store.save).not.toHaveBeenCalled();
  });
});

describe('chat API', () => {
  it('requires login and a valid length', async () => {
    const { app, send } = setup();
    expect((await request(app).post('/api/matches/demo/chat').send({ text: 'hi' })).status).toBe(401);
    expect((await send('   ')).status).toBe(400);
    expect((await send('a'.repeat(501))).status).toBe(400);
  });

  it('allows five messages in ten seconds', async () => {
    const { send } = setup();
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) codes.push((await send('hi')).status);
    expect(codes).toEqual([201, 201, 201, 201, 201, 429]);
  });

  it('opens up again after the window', async () => {
    const allow = chatLimiter('');
    for (let i = 0; i < 5; i++) await allow('u', 1000);
    expect(await allow('u', 10_999)).toBe(false);
    expect(await allow('u', 11_001)).toBe(true);
  });

  it('sends history, then new messages', async () => {
    const hub = createChatHub(fakeStore() as ChatStore, '');
    const server = createServer();
    hub.attach(server);
    await new Promise<void>((r) => server.listen(0, r));
    const ws = new WebSocket(`ws://localhost:${(server.address() as AddressInfo).port}/ws/chat?matchId=demo`);
    const next = () => new Promise<any>((r) => ws.once('message', (d) => r(JSON.parse(String(d)))));
    expect(await next()).toEqual({ type: 'history', messages: [view] });
    const live = next();
    hub.publish('demo', { ...view, id: '2' });
    expect((await live).message.id).toBe('2');
    ws.terminate();
    hub.close();
    server.close();
  });
});