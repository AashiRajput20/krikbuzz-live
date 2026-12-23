import { beforeAll, describe, expect, it } from 'vitest';
import { getDb } from '../src/db';
import { matchStore } from '../src/matches';

// Deletes demo balls, so it runs only against a throwaway database
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('match store on PostgreSQL', () => {
  const delivery = { strikerId: 'ind-1', nonStrikerId: 'ind-2', bowlerId: 'aus-1', runsOffBat: 1, extraType: 'NONE' as const, extraRuns: 0 };

  beforeAll(async () => {
    await getDb(url!).ball.deleteMany({ where: { matchId: 'demo' } });
    await getDb(url!).innings.deleteMany({ where: { matchId: 'demo', number: { gt: 1 } } });
    await getDb(url!).match.update({ where: { id: 'demo' }, data: { lastSeq: 0 } });
  });

  it('gives concurrent balls unique ordered numbers', async () => {
    const store = matchStore(url!);
    await Promise.all(Array.from({ length: 5 }, () => store.recordBall('demo', 1, delivery)));
    const balls = (await store.ballsSince('demo', 0))!;
    expect(balls.map((b) => b.seq)).toEqual([1, 2, 3, 4, 5]);
    expect(balls.map((b) => b.ballNumber)).toEqual([1, 2, 3, 4, 5]);
  });

  it('rolls back a rejected ball', async () => {
    const store = matchStore(url!);
    await expect(store.recordBall('demo', 1, { ...delivery, bowlerId: 'aus-2' })).rejects.toThrow('mid-over');
    expect((await store.list())[0]).toMatchObject({ lastSeq: 5, innings: [{ runs: 5, overs: '0.5' }] });
  });
});