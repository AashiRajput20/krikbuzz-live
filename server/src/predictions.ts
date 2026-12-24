import { type RequestHandler, Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { scoreboard } from './cricket/rules';
import { getDb } from './db';
import { Prisma } from './generated/prisma/client';
import { RuleError } from './matches';
import { inningsOver } from './simulator/engine';

export const BUCKETS = ['0-5', '6-10', '11+'] as const;
export type Bucket = (typeof BUCKETS)[number];
export type Over = { inningsNumber: number; overNumber: number };

export const bucketFor = (runs: number): Bucket => (runs <= 5 ? '0-5' : runs <= 10 ? '6-10' : '11+');

/** 10 for the right bucket, 3 for the one next to it, otherwise 0. */
export const pointsFor = (pick: Bucket, runs: number) =>
  [10, 3, 0][Math.abs(BUCKETS.indexOf(pick) - BUCKETS.indexOf(bucketFor(runs)))];

/** Called inside the ball's transaction, so an over and its points save together. */
export async function scoreOver(tx: Prisma.TransactionClient, matchId: string, over: Over, runs: number) {
  for (const bucket of BUCKETS) {
    await tx.prediction.updateMany({
      where: { matchId, ...over, bucket, points: null },
      data: { points: pointsFor(bucket, runs) },
    });
  }
}

/** The first over that has not started yet. */
async function openOver(tx: Prisma.TransactionClient, matchId: string): Promise<Over | null> {
  const match = await tx.match.findUnique({ where: { id: matchId } });
  const innings = await tx.innings.findFirst({ where: { matchId }, orderBy: { number: 'desc' } });
  if (!match || !innings) return null;
  const ballsOf = (inningsNumber: number) => tx.ball.findMany({ where: { matchId, inningsNumber } });
  const balls = await ballsOf(innings.number);
  const target = innings.number % 2 === 0 ? scoreboard(await ballsOf(innings.number - 1)).runs + 1 : undefined;
  if (inningsOver(balls, match.maxOvers, target)) return { inningsNumber: innings.number + 1, overNumber: 0 };

  let overNumber = Math.floor(scoreboard(balls).legalBalls / 6);
  if (balls.some((b) => b.overNumber === overNumber)) overNumber++;
  return overNumber < match.maxOvers ? { inningsNumber: innings.number, overNumber } : null;
}

export function predictionStore(connectionString: string) {
  const db = getDb(connectionString);

  return {
    async current(matchId: string, userId: string) {
      const mine = await db.prediction.findMany({
        where: { matchId, userId },
        orderBy: { createdAt: 'desc' },
        take: 5,
      });
      return { open: await openOver(db, matchId), mine };
    },

    async submit(matchId: string, userId: string, over: Over, bucket: Bucket) {
      try {
        return await db.$transaction(async (tx) => {
          // Same row lock as recordBall: a ball cannot start the over while we check
          await tx.$queryRaw`SELECT id FROM "Match" WHERE id = ${matchId} FOR UPDATE`;
          const open = await openOver(tx, matchId);
          if (open?.inningsNumber !== over.inningsNumber || open.overNumber !== over.overNumber) {
            throw new RuleError('That over is locked');
          }
          return tx.prediction.create({ data: { matchId, userId, ...over, bucket } });
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          throw new RuleError('You already picked for this over');
        }
        throw error;
      }
    },

    async leaderboard(matchId: string) {
      const totals = await db.prediction.groupBy({
        by: ['userId'],
        where: { matchId, points: { not: null } },
        _sum: { points: true },
        orderBy: [{ _sum: { points: 'desc' } }, { userId: 'asc' }],
        take: 20,
      });
      const users = await db.user.findMany({
        where: { id: { in: totals.map((t) => t.userId) } },
        select: { id: true, displayName: true },
      });
      return totals.map((t) => ({
        userId: t.userId,
        name: users.find((u) => u.id === t.userId)?.displayName ?? 'Former fan',
        points: t._sum.points ?? 0,
      }));
    },
  };
}

export type PredictionStore = ReturnType<typeof predictionStore>;

const body = z.object({
  inningsNumber: z.number().int().min(1),
  overNumber: z.number().int().min(0),
  bucket: z.enum(BUCKETS),
});

export function predictionRoutes(store: PredictionStore, requireAuth: RequestHandler) {
  const router = Router();
  const limiter = rateLimit({ windowMs: 60_000, limit: 30, message: { error: 'Slow down a little' } });

  router.get('/:id/leaderboard', async (req, res) => {
    res.json({ leaderboard: await store.leaderboard(String(req.params.id)) });
  });

  router.get('/:id/predictions', requireAuth, async (req, res) => {
    res.json(await store.current(String(req.params.id), res.locals.user.id));
  });

  router.post('/:id/predictions', limiter, requireAuth, async (req, res) => {
    const input = body.safeParse(req.body);
    if (!input.success) return void res.status(400).json({ error: 'Choose 0-5, 6-10 or 11+' });
    const { bucket, ...over } = input.data;
    try {
      // The user comes from the token, never from the request body
      const prediction = await store.submit(String(req.params.id), res.locals.user.id, over, bucket);
      res.status(201).json({ prediction });
    } catch (error) {
      if (!(error instanceof RuleError)) throw error;
      res.status(409).json({ error: error.message });
    }
  });

  return router;
}