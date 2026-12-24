import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { pointsFor, type PredictionStore } from '../src/predictions';
import type { UserStore } from '../src/users';

describe('predictions', () => {
  it('scores exact, adjacent and far picks', () => {
    expect([0, 5, 6, 10, 11].map((runs) => pointsFor('0-5', runs))).toEqual([10, 10, 3, 3, 0]);
    expect([5, 6, 11].map((runs) => pointsFor('6-10', runs))).toEqual([3, 10, 3]);
    expect([4, 9, 20].map((runs) => pointsFor('11+', runs))).toEqual([0, 3, 10]);
  });

  it('takes the user from the token and ignores a supplied score', async () => {
    const secret = 'test-only-secret-not-for-real-use-123456';
    const submit = vi.fn(async () => ({}));
    const app = createApp({
      users: { findById: async () => ({ id: 'me', role: 'FAN' }) } as unknown as UserStore,
      jwtSecret: secret,
      predictions: { submit } as unknown as PredictionStore,
    });
    const token = jwt.sign({}, secret, { subject: 'me' });
    const post = (body: object) =>
      request(app).post('/api/matches/demo/predictions').set('Authorization', `Bearer ${token}`).send(body);
    const pick = { inningsNumber: 1, overNumber: 2, bucket: '11+' };

    expect((await request(app).post('/api/matches/demo/predictions').send(pick)).status).toBe(401);
    expect((await post({ ...pick, bucket: '99' })).status).toBe(400);
    expect((await post({ ...pick, userId: 'someone-else', points: 100 })).status).toBe(201);
    expect(submit).toHaveBeenCalledWith('demo', 'me', { inningsNumber: 1, overNumber: 2 }, '11+');
  });
});