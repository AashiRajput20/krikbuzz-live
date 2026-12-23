import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import type { UserStore } from '../src/users';

// Test double only. The running app uses PostgreSQL.
function memoryStore(): UserStore {
  const rows = new Map<string, NonNullable<Awaited<ReturnType<UserStore['findById']>>>>();
  const byEmail = async (email: string) => [...rows.values()].find((u) => u.email === email) ?? null;
  return {
    async create(data) {
      if (await byEmail(data.email)) return null;
      const user = { ...data, id: randomUUID(), role: 'FAN' as const, createdAt: new Date() };
      rows.set(user.id, user);
      return user;
    },
    findByEmail: byEmail,
    findById: async (id) => rows.get(id) ?? null,
    async makeAdmin(email) {
      const user = await byEmail(email);
      if (user) user.role = 'ADMIN';
      return !!user;
    },
    ping: async () => {},
  };
}

const secret = 'test-only-secret-not-for-real-use-123456';
const fan = { email: 'Fan@Example.com', password: 'password123', displayName: 'Fan' };
let users: UserStore;
let app: ReturnType<typeof createApp>;
beforeEach(() => {
  users = memoryStore();
  app = createApp({ users, jwtSecret: secret });
});
const signup = (body: object = fan) => request(app).post('/api/auth/signup').send(body);
const get = (path: string, token: string) => request(app).get(path).set('Authorization', `Bearer ${token}`);

describe('auth', () => {
  it('reports health and unknown routes', async () => {
    expect((await request(app).get('/api/health')).body.database).toBe('up');
    expect((await request(app).get('/api/nope')).status).toBe(404);
  });

  it('creates a FAN, ignores a supplied role and hides the hash', async () => {
    const res = await signup({ ...fan, role: 'ADMIN' });
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: 'fan@example.com', role: 'FAN' });
    expect(res.body.user.passwordHash).toBeUndefined();
    expect((await users.findByEmail('fan@example.com'))?.passwordHash).not.toBe(fan.password);
  });

  it('rejects duplicates and bad input', async () => {
    await signup();
    expect((await signup()).status).toBe(409);
    expect((await signup({ ...fan, password: 'short' })).status).toBe(400);
    const bad = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{');
    expect(bad.status).toBe(400);
  });

  it('logs in only with the right password', async () => {
    await signup();
    const login = (password: string) => request(app).post('/api/auth/login').send({ email: fan.email, password });
    expect((await login(fan.password)).status).toBe(200);
    expect((await login('wrong-password')).status).toBe(401);
  });

  it('rejects missing and expired tokens', async () => {
    const { body } = await signup();
    expect((await get('/api/auth/me', body.token)).status).toBe(200);
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const expired = jwt.sign({ exp: 1 }, secret, { subject: body.user.id });
    expect((await get('/api/auth/me', expired)).status).toBe(401);
  });

  it('protects admin routes using the database role', async () => {
    const { body } = await signup();
    expect((await get('/api/admin/check', body.token)).status).toBe(403);
    await users.makeAdmin('fan@example.com');
    expect((await get('/api/admin/check', body.token)).status).toBe(200);
  });

  it('rate limits repeated attempts', async () => {
    let status = 0;
    for (let i = 0; i < 21; i++) status = (await request(app).post('/api/auth/login').send({})).status;
    expect(status).toBe(429);
  });
});