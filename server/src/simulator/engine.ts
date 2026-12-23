import { type Delivery, isLegal, scoreboard } from '../cricket/rules';

type Past = Delivery & { overNumber: number };
export type Squads = { batting: string[]; bowling: string[] };

export function inningsOver(balls: Delivery[], maxOvers: number, target?: number) {
  const s = scoreboard(balls);
  return s.wickets >= 10 || s.legalBalls >= maxOvers * 6 || (target !== undefined && s.runs >= target);
}

/** Works out who is at each end from the ball history, so restarts are safe. */
export function nextPlayers(balls: Past[], { batting, bowling }: Squads) {
  let [striker, nonStriker] = [batting[0], batting[1]];
  let used = 2;
  let legal = 0;
  for (const b of balls) {
    [striker, nonStriker] = [b.strikerId, b.nonStrikerId];
    const penalty = b.extraType === 'WIDE' || b.extraType === 'NO_BALL' ? 1 : 0;
    if ((b.runsOffBat + b.extraRuns - penalty) % 2 === 1) [striker, nonStriker] = [nonStriker, striker];
    if (b.wicketType) {
      const next = batting[used++];
      if (b.dismissedId === striker) striker = next;
      else nonStriker = next;
    }
    if (isLegal(b.extraType) && ++legal % 6 === 0) [striker, nonStriker] = [nonStriker, striker];
  }
  const bowlers = bowling.slice(-5);
  const over = Math.floor(legal / 6);
  const started = balls.find((b) => b.overNumber === over)?.bowlerId;
  const last = balls.find((b) => b.overNumber === over - 1)?.bowlerId;
  let bowlerId = started ?? bowlers[over % 5];
  if (!started && bowlerId === last) bowlerId = bowlers[(over + 1) % 5];
  return { strikerId: striker, nonStrikerId: nonStriker, bowlerId };
}

/** Seeded random numbers (mulberry32): the same seed gives the same match. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function nextDelivery(balls: Past[], squads: Squads, random: () => number): Delivery {
  const players = nextPlayers(balls, squads);
  const base: Delivery = { ...players, runsOffBat: 0, extraType: 'NONE', extraRuns: 0 };
  const roll = random();
  if (roll < 0.04) return { ...base, extraType: 'WIDE', extraRuns: 1 };
  if (roll < 0.05) return { ...base, extraType: 'NO_BALL', extraRuns: 1, runsOffBat: random() < 0.5 ? 1 : 4 };
  if (roll < 0.07) return { ...base, extraType: 'LEG_BYE', extraRuns: 1 };
  if (roll < 0.08) return { ...base, extraType: 'BYE', extraRuns: 1 };
  if (roll < 0.13) {
    const types = ['CAUGHT', 'CAUGHT', 'BOWLED', 'LBW', 'STUMPED', 'RUN_OUT'] as const;
    const wicketType = types[Math.floor(random() * types.length)];
    const nonStrikerOut = wicketType === 'RUN_OUT' && random() < 0.5;
    return { ...base, wicketType, dismissedId: nonStrikerOut ? players.nonStrikerId : players.strikerId };
  }
  const r = random();
  const runsOffBat = r < 0.34 ? 0 : r < 0.72 ? 1 : r < 0.81 ? 2 : r < 0.82 ? 3 : r < 0.93 ? 4 : 6;
  return { ...base, runsOffBat };
}

export function commentary(d: Delivery, name: (id: string) => string) {
  const lead = `${name(d.bowlerId)} to ${name(d.strikerId)}:`;
  if (d.wicketType) return `${lead} OUT! ${name(d.dismissedId!)} is ${d.wicketType.toLowerCase().replace('_', ' ')}.`;
  if (d.extraType !== 'NONE') {
    const total = d.runsOffBat + d.extraRuns;
    return `${lead} ${d.extraType.toLowerCase().replace('_', '-')}, ${total} ${total === 1 ? 'run' : 'runs'}.`;
  }
  const words: Record<number, string> = { 0: 'no run', 1: '1 run', 4: 'FOUR', 6: 'SIX' };
  return `${lead} ${words[d.runsOffBat] ?? `${d.runsOffBat} runs`}.`;
}