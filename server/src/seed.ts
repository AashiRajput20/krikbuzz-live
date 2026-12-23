import { loadConfig } from './config';
import { getDb } from './db';

const db = getDb(loadConfig().databaseUrl);

// Fictional players. Safe to run more than once.
const squads = [
  { id: 'ind', name: 'India', code: 'IND', players: ['R. Menon', 'K. Iyer', 'A. Rao', 'S. Das', 'V. Nair', 'P. Singh', 'M. Khan', 'D. Joshi', 'N. Patel', 'T. Gill', 'H. Bose'] },
  { id: 'aus', name: 'Australia', code: 'AUS', players: ['J. Carter', 'L. Hayes', 'B. Stone', 'C. Webb', 'O. Price', 'E. Ford', 'G. Reid', 'W. Lane', 'F. Cole', 'Z. Hart', 'Q. Bell'] },
];
for (const { players, ...team } of squads) {
  await db.team.upsert({ where: { id: team.id }, create: team, update: {} });
  for (const [i, name] of players.entries()) {
    const id = `${team.id}-${i + 1}`;
    await db.player.upsert({ where: { id }, create: { id, name, teamId: team.id }, update: {} });
  }
}
await db.match.upsert({
  where: { id: 'demo' },
  create: { id: 'demo', homeTeamId: 'ind', awayTeamId: 'aus', status: 'LIVE' },
  update: {},
});
await db.innings.upsert({
  where: { matchId_number: { matchId: 'demo', number: 1 } },
  create: { matchId: 'demo', number: 1, battingTeamId: 'ind', bowlingTeamId: 'aus' },
  update: {},
});
console.log('Demo match is ready');
await db.$disconnect();