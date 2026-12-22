// SAMPLE DATA for Phase 1. Replaced by the API in later phases.
export type Ball = { seq: number; over: string; result: string; text: string };

export const sampleMatch = {
  status: 'Innings 2 in progress',
  batting: { code: 'IND', name: 'India', runs: 128, wickets: 3, legalBalls: 86 },
  bowling: { code: 'AUS', name: 'Australia', runs: 176, wickets: 7 },
  maxBalls: 120,
  target: 177,
  batters: [
    { role: 'Striker', name: 'R. Menon', runs: 54, balls: 36 },
    { role: 'Non-striker', name: 'K. Iyer', runs: 23, balls: 17 },
  ],
  bowler: { name: 'J. Carter', figures: '1/24', overs: '2.2' },
  partnership: { runs: 46, balls: 31 },
  balls: [
    { seq: 213, over: '14.2', result: '4', text: 'Driven through the covers for four.' },
    { seq: 212, over: '14.1', result: '1', text: 'Pushed to long on for a single.' },
    { seq: 211, over: '13.6', result: '0', text: 'Defended back to the bowler.' },
    { seq: 210, over: '13.5', result: '6', text: 'Lifted over midwicket for six.' },
    { seq: 209, over: '13.4', result: 'W', text: 'Caught at point.' },
    { seq: 208, over: '13.4', result: 'Wd', text: 'Wide outside off stump.' },
  ] as Ball[],
};
export type Match = typeof sampleMatch;