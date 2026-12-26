import { Router } from 'express';
import { z } from 'zod';
import { getDb } from './db';

/** Mounted behind the admin check in app.ts. */
export function adminRoutes(connectionString: string, fans: () => number) {
  const db = getDb(connectionString);
  const router = Router();
  const matchId = 'demo';

  router.get('/stats', async (_req, res) => {
    const started = Date.now();
    await db.$queryRaw`SELECT 1`;
    const databaseMs = Date.now() - started;
    const [match, balls, notes, picks, scored, messages] = await Promise.all([
      db.match.findUnique({ where: { id: matchId } }),
      db.ball.findMany({ where: { matchId }, orderBy: { seq: 'desc' }, take: 6 }),
      db.commentary.findMany({ orderBy: { createdAt: 'desc' }, take: 12 }),
      db.prediction.count({ where: { matchId } }),
      db.prediction.count({ where: { matchId, points: { not: null } } }),
      db.chatMessage.count({ where: { matchId } }),
    ]);
    res.json({
      running: match?.status === 'LIVE',
      fans: fans(),
      databaseMs,
      lastSeq: match?.lastSeq ?? 0,
      lastBallAt: balls[0]?.createdAt ?? null,
      picks,
      scored,
      messages,
      recent: balls.map((b) => ({ seq: b.seq, text: notes.find((n) => n.ballId === b.id)?.text ?? '' })),
    });
  });

  router.post('/simulator', async (req, res) => {
    const body = z.object({ running: z.boolean() }).safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: 'running must be true or false' });
    await db.match.update({ where: { id: matchId }, data: { status: body.data.running ? 'LIVE' : 'SCHEDULED' } });
    res.json({ running: body.data.running });
  });

  return router;
}