import { scoreboard } from '../cricket/rules';
import { getDb } from '../db';
import { matchStore } from '../matches';
import { commentary, inningsOver, nextDelivery, seeded } from './engine';
import { pushSender, pushStore, sendWicketAlert } from '../push';

export function simulator(connectionString: string, seed?: number) {
  const db = getDb(connectionString);
  const store = matchStore(connectionString);
  const send = pushSender();
  const subscribers = pushStore(connectionString);

  /** Records one delivery, starting a new innings first when needed. */
  return async function step(matchId: string,auto = false) {
    const match = await db.match.findUnique({ where: { id: matchId } });
    if (!match) return null;
    // Stopping in the dashboard pauses automatic play; an admin can still bowl one ball
    if (auto && match.status !== 'LIVE') return { paused: true as const };
    let innings = await db.innings.findFirstOrThrow({ where: { matchId }, orderBy: { number: 'desc' } });
    const inningsBalls = (number: number) =>
      db.ball.findMany({ where: { matchId, inningsNumber: number }, orderBy: { seq: 'asc' } });
    let balls = await inningsBalls(innings.number);

    // Even innings chase the score of the innings before
    const target = innings.number % 2 === 0 ? scoreboard(await inningsBalls(innings.number - 1)).runs + 1 : undefined;
    if (inningsOver(balls, match.maxOvers, target)) {
      const number = innings.number + 1;
      innings = await db.innings.upsert({
        where: { matchId_number: { matchId, number } },
        create: { matchId, number, battingTeamId: innings.bowlingTeamId, bowlingTeamId: innings.battingTeamId },
        update: {},
      });
      balls = [];
    }

    const players = await db.player.findMany({
      where: { teamId: { in: [innings.battingTeamId, innings.bowlingTeamId] } },
    });
    const squad = (teamId: string) =>
      players
        .filter((p) => p.teamId === teamId)
        .map((p) => p.id)
        .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    const random = seed === undefined ? Math.random : seeded(seed + match.lastSeq);
    const delivery = nextDelivery(balls, { batting: squad(innings.battingTeamId), bowling: squad(innings.bowlingTeamId) }, random);

    const name = (id: string) => players.find((p) => p.id === id)?.name ?? id;
    const text = commentary(delivery, name);
    const ball = await store.recordBall(matchId, innings.number, delivery, match.lastSeq, text);
    // Not awaited: notifications must never delay the ball
    if (send && ball.wicketType) {
      void sendWicketAlert(subscribers, send, ball.id, text).catch((error) => console.error('Alerts failed:', error.message));
    }
    return { ball, commentary: text };
  };
}