export type Ball = { seq: number; over: string; result: string; text: string };

export type Match = {
  status: string;
  batting: { code: string; name: string; runs: number; wickets: number; legalBalls: number };
  maxBalls: number;
  target: number | null;
  batters: { role: string; name: string; runs: number; balls: number }[];
  bowler: { name: string; figures: string; overs: string };
  partnership: { runs: number; balls: number };
  balls: Ball[];
};