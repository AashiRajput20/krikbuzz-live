import { Router } from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import type { UserStore } from '../src/users';

describe('admin routes', () => {
  it('are closed to guests and fans', async () => {
    const secret = 'test-only-secret-not-for-real-use-123456';
    let role = 'FAN';
    const admin = Router().get('/stats', (_req, res) => void res.json({ ok: true }));
    const users = { findById: async () => ({ id: 'u', role }) } as unknown as UserStore;
    const app = createApp({ users, jwtSecret: secret, admin });
    const get = () => request(app).get('/api/admin/stats').set('Authorization', `Bearer ${jwt.sign({}, secret, { subject: 'u' })}`);

    expect((await request(app).get('/api/admin/stats')).status).toBe(401);
    expect((await get()).status).toBe(403);
    role = 'ADMIN';
    expect((await get()).status).toBe(200);
  });
});