import { describe, expect, it } from 'vitest';
import { formatOvers, requiredRate, runRate } from '../../client/src/score';

describe('score maths', () => {
  it('formats overs from legal balls', () => expect(formatOvers(86)).toBe('14.2'));
  it('calculates run rate', () => expect(runRate(128, 86)).toBe('8.93'));
  it('handles zero balls', () => expect(runRate(0, 0)).toBe('0.00'));
  it('calculates required rate', () => expect(requiredRate(177, 128, 86, 120)).toBe('8.65'));
  it('hides required rate after the chase', () => expect(requiredRate(177, 178, 100, 120)).toBeNull());
});