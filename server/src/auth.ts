import bcrypt from 'bcrypt';
import { type RequestHandler, Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import type { UserStore } from './users';

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
// bcrypt ignores everything after 72 bytes
const password = z.string().min(8).refine((p) => Buffer.byteLength(p) <= 72, 'Password is too long');
const signupBody = z.object({ email, password, displayName: z.string().trim().min(2).max(30) });
const loginBody = z.object({ email, password });

type User = NonNullable<Awaited<ReturnType<UserStore['findById']>>>;
const publicUser = ({ id, email, displayName, role }: User) => ({ id, email, displayName, role });

export function authTools(users: UserStore, secret: string) {
  const session = (user: User) => ({
    token: jwt.sign({}, secret, { subject: user.id, expiresIn: '2h', algorithm: 'HS256' }),
    user: publicUser(user),
  });

  /** Loads the user from the database, so the role is never taken from the client. */
  const requireAuth: RequestHandler = async (req, res, next) => {
    let id: string | undefined;
    try {
      const token = req.headers.authorization?.replace(/^Bearer /, '') ?? '';
      const payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
      if (typeof payload !== 'string') id = payload.sub;
    } catch {
      // handled below
    }
    const user = id ? await users.findById(id) : null;
    if (!user) return void res.status(401).json({ error: 'Please log in again' });
    res.locals.user = user;
    next();
  };

  const requireAdmin: RequestHandler = (_req, res, next) => {
    if (res.locals.user?.role !== 'ADMIN') return void res.status(403).json({ error: 'Admins only' });
    next();
  };

  const router = Router();
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    message: { error: 'Too many attempts. Try again in 15 minutes.' },
  });
  const dummyHash = bcrypt.hashSync('timing-placeholder', 12);

  router.post('/signup', limiter, async (req, res) => {
    const body = signupBody.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: 'Check your name, email and password' });
    const { password, ...rest } = body.data;
    const user = await users.create({ ...rest, passwordHash: await bcrypt.hash(password, 12) });
    if (!user) return void res.status(409).json({ error: 'That email is already registered' });
    res.status(201).json(session(user));
  });

  router.post('/login', limiter, async (req, res) => {
    const body = loginBody.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: 'Enter your email and password' });
    const user = await users.findByEmail(body.data.email);
    const match = await bcrypt.compare(body.data.password, user?.passwordHash ?? dummyHash);
    if (!user || !match) return void res.status(401).json({ error: 'Wrong email or password' });
    res.json(session(user));
  });

  router.get('/me', requireAuth, (_req, res) => {
    res.json({ user: publicUser(res.locals.user) });
  });

  return { router, requireAuth, requireAdmin };
}