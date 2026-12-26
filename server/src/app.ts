import express, { type ErrorRequestHandler, type Router } from 'express';
import type { HealthResponse } from '../../shared/src/types';
import { authTools } from './auth';
import { type MatchStore, RuleError } from './matches';
import type { UserStore } from './users';
import { type PredictionStore, predictionRoutes } from './predictions';
import { type ChatDeps, chatRoutes } from './chat/chat';
import { type Ask, askRoutes } from './ask';
import { type PushStore, pushRoutes } from './push';


type Deps = { users: UserStore; jwtSecret: string; matches?: MatchStore; simulate?: (matchId: string) => Promise<object | null>, predictions?: PredictionStore; chat?: ChatDeps; ask?: Ask; admin?: Router; push?: PushStore };

export function createApp({ users, jwtSecret, matches, simulate, predictions, chat, ask, admin, push }: Deps) {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.VERCEL) app.set('trust proxy', 1);
  app.use(express.json({ limit: '10kb' }));

  const auth = authTools(users, jwtSecret);
  if (predictions) app.use('/api/matches', predictionRoutes(predictions, auth.requireAuth));
  if (chat) app.use('/api/matches', chatRoutes(chat, auth.requireAuth));
  if (ask) app.use('/api/matches', askRoutes(ask,))
  if (admin) app.use('/api/admin', auth.requireAuth, auth.requireAdmin, admin);
  if (push) app.use('/api/push', pushRoutes(push, auth.requireAuth));
  app.use('/api/auth', auth.router);
  

  app.get('/api/health', async (_req, res) => {
    const database = await users.ping().then(() => 'up' as const, () => 'down' as const);
    const body: HealthResponse = { status: 'ok', service: 'krikbuzz-api', database, time: new Date().toISOString() };
    res.status(database === 'up' ? 200 : 503).json(body);
  });

  app.get('/api/admin/check', auth.requireAuth, auth.requireAdmin, (_req, res) => {
    res.json({ admin: true });
  });

  if (matches) {
    app.get('/api/matches', async (_req, res) => {
      res.json({ matches: await matches.list() });
    });

    app.get('/api/matches/:id/balls', async (req, res) => {
      const raw = req.query.since ?? '0';
      if (typeof raw !== 'string' || !/^\d{1,9}$/.test(raw)) {
        return void res.status(400).json({ error: 'since must be a whole number' });
      }
      const balls = await matches.ballsSince(String(req.params.id), Number(raw));
      if (!balls) return void res.status(404).json({ error: 'Match not found' });
      res.json({ balls });
    });
  }

  if (simulate) {
    app.post('/api/matches/:id/simulate', auth.requireAuth, auth.requireAdmin, async (req, res) => {
      try {
        const result = await simulate(String(req.params.id));
        if (!result) return void res.status(404).json({ error: 'Match not found' });
        res.status(201).json(result);
      } catch (error) {
        if (!(error instanceof RuleError)) throw error;
        res.status(409).json({ error: error.message });
      }
    });
  }

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  const onError: ErrorRequestHandler = (error, _req, res, _next) => {
    const status = error.status >= 400 && error.status < 500 ? error.status : 500;
    if (status === 500) console.error(error);
    res.status(status).json({ error: status === 500 ? 'Server error. Try again.' : 'Invalid request' });
  };
  app.use(onError);

  return app;
}