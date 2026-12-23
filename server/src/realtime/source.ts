import { getDb } from '../db';
import type { EventSource } from './hub';

export function ballSource(connectionString: string): EventSource {
  const db = getDb(connectionString);

  return {
    async startSeq(matchId) {
      if (!(await db.match.findUnique({ where: { id: matchId } }))) return null;
      const last = await db.ball.findFirst({ where: { matchId }, orderBy: { seq: 'desc' } });
      if (!last) return 0;
      const first = await db.ball.findFirstOrThrow({
        where: { matchId, inningsNumber: last.inningsNumber },
        orderBy: { seq: 'asc' },
      });
      return first.seq - 1;
    },

    async eventsSince(matchId, seq, limit) {
      const balls = await db.ball.findMany({ where: { matchId, seq: { gt: seq } }, orderBy: { seq: 'asc' }, take: limit });
      if (!balls.length) return [];
      const numbers = [...new Set(balls.map((b) => b.inningsNumber))];
      const [match, innings, players, teams, notes] = await Promise.all([
        db.match.findUniqueOrThrow({ where: { id: matchId } }),
        db.innings.findMany({ where: { matchId, number: { in: numbers } } }),
        db.player.findMany(),
        db.team.findMany(),
        db.commentary.findMany({ where: { ballId: { in: balls.map((b) => b.id) } } }),
      ]);
      const targets = new Map<number, number>();
      for (const n of numbers.filter((n) => n % 2 === 0)) {
        const { _sum } = await db.ball.aggregate({
          where: { matchId, inningsNumber: n - 1 },
          _sum: { runsOffBat: true, extraRuns: true },
        });
        targets.set(n, (_sum.runsOffBat ?? 0) + (_sum.extraRuns ?? 0) + 1);
      }
      const name = (id: string | null) => players.find((p) => p.id === id)?.name ?? '';

      return balls.map((b) => {
        const team = teams.find((t) => t.id === innings.find((i) => i.number === b.inningsNumber)?.battingTeamId);
        return {
          ...b,
          strikerName: name(b.strikerId),
          nonStrikerName: name(b.nonStrikerId),
          bowlerName: name(b.bowlerId),
          battingTeam: { name: team?.name ?? '', code: team?.code ?? '' },
          commentary: notes.find((c) => c.ballId === b.id)?.text ?? '',
          maxOvers: match.maxOvers,
          target: targets.get(b.inningsNumber) ?? null,
        };
      });
    },
  };
}