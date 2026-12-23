export type ExtraType = 'NONE' | 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE';
export type WicketType = 'BOWLED' | 'CAUGHT' | 'LBW' | 'RUN_OUT' | 'STUMPED' | 'HIT_WICKET';

export interface Delivery {
  strikerId: string;
  nonStrikerId: string;
  bowlerId: string;
  runsOffBat: number;
  extraType: ExtraType;
  extraRuns: number;
  wicketType?: WicketType | null;
  dismissedId?: string | null;
}

export const isLegal = (extra: ExtraType) => extra !== 'WIDE' && extra !== 'NO_BALL';

/** Returns why a delivery breaks the rules, or null when it is valid. */
export function deliveryError(d: Delivery): string | null {
  const runs = [d.runsOffBat, d.extraRuns];
  if (runs.some((r) => !Number.isInteger(r) || r < 0 || r > 7)) return 'Invalid runs';
  if (d.strikerId === d.nonStrikerId) return 'Batters must be different';
  if (d.extraType === 'NONE' ? d.extraRuns !== 0 : d.extraRuns < 1) return 'Extra runs do not match the type';
  if (['WIDE', 'BYE', 'LEG_BYE'].includes(d.extraType) && d.runsOffBat !== 0) return 'No bat runs on this delivery';
  if (!d.wicketType) return d.dismissedId ? 'Missing wicket type' : null;
  if (d.wicketType === 'RUN_OUT') {
    return [d.strikerId, d.nonStrikerId].includes(d.dismissedId ?? '') ? null : 'Invalid run out';
  }
  if (d.dismissedId !== d.strikerId) return 'Only the striker can be out that way';
  if (d.extraType === 'NO_BALL') return 'Only a run out is possible on a no-ball';
  if (d.extraType === 'WIDE' && !['STUMPED', 'HIT_WICKET'].includes(d.wicketType)) return 'Not possible on a wide';
  return null;
}

/** Everything is derived from ball history, so totals cannot drift. */
export function scoreboard(balls: Delivery[]) {
  let runs = 0, wickets = 0, legalBalls = 0, extras = 0;
  for (const b of balls) {
    runs += b.runsOffBat + b.extraRuns;
    extras += b.extraRuns;
    if (b.wicketType) wickets++;
    if (isLegal(b.extraType)) legalBalls++;
  }
  return {
    runs, wickets, extras, legalBalls,
    overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
    runRate: legalBalls ? Number(((runs * 6) / legalBalls).toFixed(2)) : 0,
  };
}