import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { deliveryError, isLegal, scoreboard } from '../src/cricket/rules';
import { inningsOver, nextDelivery, seeded } from '../src/simulator/engine';
import type { UserStore } from '../src/users';

const team = (p: string) => Array.from({ length: 11 }, (_, i) => `${p}${i + 1}`);
const squads = { batting: team('a'), bowling: team('b') };

function playInnings(seed: number) {
  const random = seeded(seed);
  const balls: Parameters<typeof nextDelivery>[0] = [];
  let legal = 0;
  while (!inningsOver(balls, 20)) {
    const delivery = nextDelivery(balls, squads, random);
    balls.push({ ...delivery, overNumber: Math.floor(legal / 6) });
    if (isLegal(delivery.extraType)) legal++;
  }
  return balls;
}

describe('simulator', () => {
  it('repeats exactly with the same seed', () => expect(playInnings(7)).toEqual(playInnings(7)));

  it('plays valid innings', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const balls = playInnings(seed);
      const out = new Set<string>();
      balls.forEach((b, i) => {
        expect(deliveryError(b)).toBeNull();
        expect(b.strikerId && b.nonStrikerId).toBeTruthy();
        expect(out.has(b.strikerId) || out.has(b.nonStrikerId)).toBe(false);
        const previous = balls[i - 1];
        if (previous) expect(b.bowlerId === previous.bowlerId).toBe(b.overNumber === previous.overNumber);
        if (b.dismissedId) out.add(b.dismissedId);
      });
      const score = scoreboard(balls);
      expect(score.wickets === 10 || score.legalBalls === 120).toBe(true);
    }
  });

  it('lets only an admin simulate', async () => {
    const secret = 'test-only-secret-not-for-real-use-123456';
    let role = 'FAN';
    const users = { findById: async () => ({ id: 'u', role }) } as unknown as UserStore;
    const app = createApp({ users, jwtSecret: secret, simulate: async () => ({ ok: true }) });
    const token = jwt.sign({}, secret, { subject: 'u' });
    const post = () => request(app).post('/api/matches/demo/simulate').set('Authorization', `Bearer ${token}`);
    expect((await request(app).post('/api/matches/demo/simulate')).status).toBe(401);
    expect((await post()).status).toBe(403);
    role = 'ADMIN';
    expect((await post()).status).toBe(201);
  });
});