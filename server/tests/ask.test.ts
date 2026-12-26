import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { answer, matchIntent } from '../src/ask';
import type { UserStore } from '../src/users';

const ball = (strikerId: string, runsOffBat: number, overNumber = 0) => ({
  strikerId, nonStrikerId: 'x', bowlerId: 'b', runsOffBat, extraType: 'NONE' as const, extraRuns: 0, overNumber,
});
const balls = [ball('a', 4), ball('a', 6), ball('c', 1), ball('c', 0), ball('c', 0), ball('c', 1), ball('a', 2, 1)];
const name = (id: string) => id.toUpperCase();

describe('Ask the Match', () => {
  it('computes answers from the balls', () => {
    expect(answer('runs', balls, 'India', name)).toBe('India have 14/0 after 1.1 overs.');
    expect(answer('topScorer', balls, 'India', name)).toBe('A leads India with 12 runs.');
    expect(answer('previousOver', balls, 'India', name)).toBe('Over 1 brought 12 runs and 0 wickets.');
    expect(answer('runs', [], 'India', name)).toContain('No balls');
  });

  it('recognises supported questions only', () => {
    expect(matchIntent('Who is the top scorer?')).toBe('topScorer');
    expect(matchIntent('How many runs has India scored?')).toBe('runs');
    expect(matchIntent('Who bowled the last delivery?')).toBe('lastBowler');
    expect(matchIntent('What is the required run rate?')).toBeNull();
    expect(matchIntent('How many runs has Menon scored?')).toBeNull();
    expect(matchIntent('What is the weather?')).toBeNull();
  });

  it('validates the question', async () => {
    const app = createApp({ users: {} as UserStore, jwtSecret: 'x'.repeat(32), ask: async () => 'ok' });
    const post = (question: string) => request(app).post('/api/matches/demo/ask').send({ question });
    expect((await post('')).status).toBe(400);
    expect((await post('score?')).body).toEqual({ answer: 'ok' });
  });
});