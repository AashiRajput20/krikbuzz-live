import { deliveryError, type Delivery, isLegal, scoreboard } from './cricket/rules';
import { getDb } from './db';
import { scoreOver } from './predictions';
export class RuleError extends Error {}

export function matchStore(connectionString: string) {
  const db = getDb(connectionString);

  return {
    async list() {
      const [matches, teams] = await Promise.all([db.match.findMany(), db.team.findMany()]);
      const team = (id: string) => teams.find((t) => t.id === id);
      return Promise.all(
        matches.map(async (m) => {
          // Only the latest two innings, so the response stays small as the demo loops
          const latest = await db.innings.findMany({ where: { matchId: m.id }, orderBy: { number: 'desc' }, take: 2 });
          const innings = latest.reverse();
          const balls = await db.ball.findMany({
            where: { matchId: m.id, inningsNumber: { in: innings.map((i) => i.number) } },
            orderBy: { seq: 'asc' },
          });
          return {
            id: m.id,
            status: m.status,
            maxOvers: m.maxOvers,
            lastSeq: m.lastSeq,
            home: team(m.homeTeamId),
            away: team(m.awayTeamId),
            innings: innings.map((i) => ({
              number: i.number,
              battingTeamId: i.battingTeamId,
              ...scoreboard(balls.filter((b) => b.inningsNumber === i.number)),
            })),
          };
        }),
      );
    },

    /** Returns null when the match does not exist. */
    async ballsSince(matchId: string, since: number) {
      if (!(await db.match.findUnique({ where: { id: matchId } }))) return null;
      return db.ball.findMany({ where: { matchId, seq: { gt: since } }, orderBy: { seq: 'asc' }, take: 500 });
    },

    recordBall(matchId: string, inningsNumber: number, delivery: Delivery, expectedSeq?: number, text?: string) {
      const problem = deliveryError(delivery);
      if (problem) return Promise.reject(new RuleError(problem));

      return db.$transaction(async (tx) => {
        // Incrementing first locks the match row, so concurrent writers queue up here
        const match = await tx.match.update({ where: { id: matchId }, data: { lastSeq: { increment: 1 } } });
        // Stops a second writer from saving a ball worked out from old data
        if (expectedSeq !== undefined && match.lastSeq !== expectedSeq + 1) {
          throw new RuleError('The match moved on. Try again.');
        }
        const key = { matchId_number: { matchId, number: inningsNumber } };
        const innings = await tx.innings.findUnique({ where: key });
        if (!innings) throw new RuleError('Innings not found');

        const previous = await tx.ball.findMany({ where: { matchId, inningsNumber }, orderBy: { seq: 'asc' } });
        const score = scoreboard(previous);
        if (score.wickets >= 10 || score.legalBalls >= match.maxOvers * 6) throw new RuleError('Innings is over');

        const overNumber = Math.floor(score.legalBalls / 6);
        const thisOver = previous.find((b) => b.overNumber === overNumber);
        const lastOver = previous.find((b) => b.overNumber === overNumber - 1);
        if (thisOver && thisOver.bowlerId !== delivery.bowlerId) throw new RuleError('Bowler cannot change mid-over');
        if (lastOver?.bowlerId === delivery.bowlerId) throw new RuleError('Bowler cannot bowl consecutive overs');

        const out = new Set(previous.map((b) => b.dismissedId));
        if (out.has(delivery.strikerId) || out.has(delivery.nonStrikerId)) throw new RuleError('Batter is already out');

        const players = await tx.player.findMany({
          where: { id: { in: [delivery.strikerId, delivery.nonStrikerId, delivery.bowlerId] } },
        });
        const teamOf = (id: string) => players.find((p) => p.id === id)?.teamId;
        if (
          teamOf(delivery.strikerId) !== innings.battingTeamId ||
          teamOf(delivery.nonStrikerId) !== innings.battingTeamId ||
          teamOf(delivery.bowlerId) !== innings.bowlingTeamId
        ) throw new RuleError('Player is not in the right team');

        const ball = await tx.ball.create({
          data: {
            ...delivery,
            matchId,
            inningsNumber,
            seq: match.lastSeq,
            overNumber,
            ballNumber: (score.legalBalls % 6) + 1,
            isLegal: isLegal(delivery.extraType),
          },
        });
        if (text) await tx.commentary.create({ data: { ballId: ball.id, text } });
        if (ball.isLegal && (score.legalBalls + 1) % 6 === 0) {
          const inOver = [...previous.filter((b) => b.overNumber === overNumber), ball];
          await scoreOver(tx, matchId, { inningsNumber, overNumber }, scoreboard(inOver).runs);
        }
        return ball;
      });
    },
  };
}

export type MatchStore = ReturnType<typeof matchStore>;