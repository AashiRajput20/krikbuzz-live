export const formatOvers = (balls: number) => `${Math.floor(balls / 6)}.${balls % 6}`;

export const runRate = (runs: number, balls: number) =>
  balls > 0 ? ((runs * 6) / balls).toFixed(2) : '0.00';

/** Returns null when there is nothing left to chase. */
export function requiredRate(target: number, runs: number, balls: number, maxBalls: number) {
  if (runs >= target || balls >= maxBalls) return null;
  return runRate(target - runs, maxBalls - balls);
}