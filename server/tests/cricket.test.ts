import { describe, expect, it } from 'vitest';
import { type Delivery, deliveryError, scoreboard } from '../src/cricket/rules';

const ball = (over: Partial<Delivery> = {}): Delivery => ({
  strikerId: 'a', nonStrikerId: 'b', bowlerId: 'c', runsOffBat: 0, extraType: 'NONE', extraRuns: 0, ...over,
});

describe('cricket rules', () => {
  it('does not count wides and no-balls as legal', () => {
    const score = scoreboard([
      ball({ extraType: 'WIDE', extraRuns: 1 }),
      ball({ extraType: 'NO_BALL', extraRuns: 1, runsOffBat: 4 }),
      ball({ extraType: 'LEG_BYE', extraRuns: 2 }),
      ball({ runsOffBat: 6 }),
    ]);
    expect(score).toMatchObject({ runs: 14, extras: 4, legalBalls: 2, overs: '0.2', runRate: 42 });
  });

  it('completes an over after six legal balls', () => {
    expect(scoreboard(Array.from({ length: 6 }, () => ball())).overs).toBe('1.0');
  });

  it('checks dismissals', () => {
    expect(deliveryError(ball({ wicketType: 'RUN_OUT', dismissedId: 'b' }))).toBeNull();
    expect(deliveryError(ball({ wicketType: 'BOWLED', dismissedId: 'b' }))).not.toBeNull();
    expect(deliveryError(ball({ wicketType: 'CAUGHT', dismissedId: 'a', extraType: 'NO_BALL', extraRuns: 1 }))).not.toBeNull();
  });

  it('rejects mismatched extras', () => {
    expect(deliveryError(ball({ extraRuns: 1 }))).not.toBeNull();
    expect(deliveryError(ball({ extraType: 'BYE', extraRuns: 1, runsOffBat: 1 }))).not.toBeNull();
  });
});