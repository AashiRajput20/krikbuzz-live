import { type RequestHandler, Router } from 'express';
import * as webpush from 'web-push';
import { z } from 'zod';
import { getDb } from './db';

export type Subscription = { endpoint: string; userId: string; p256dh: string; auth: string };

// The server posts to this address, so only real push services are accepted
const PUSH_HOSTS = /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)$/;
export function allowedEndpoint(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && PUSH_HOSTS.test(url.hostname);
  } catch {
    return false;
  }
}

export function pushStore(connectionString: string) {
  const db = getDb(connectionString);
  return {
    save: (s: Subscription) =>
      db.pushSubscription.upsert({ where: { endpoint: s.endpoint }, create: s, update: s }),
    remove: (endpoint: string, userId?: string) => db.pushSubscription.deleteMany({ where: { endpoint, userId } }),
    all: (): Promise<Subscription[]> => db.pushSubscription.findMany(),
    /** True only the first time, thanks to the unique (userId, ballId) index. */
    async claim(userId: string, ballId: string) {
      const { count } = await db.notification.createMany({ data: { userId, ballId }, skipDuplicates: true });
      return count === 1;
    },
  };
}
export type PushStore = ReturnType<typeof pushStore>;

type Send = (s: Subscription, payload: string) => Promise<unknown>;

export function pushSender(): Send | undefined {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject } = process.env;
  if (!publicKey || !privateKey || !subject) return undefined;
  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
  } catch (error) {
    // Alerts are optional: scores must keep working
    console.error('Alerts disabled, check the VAPID settings:', error instanceof Error ? error.message : error);
    return undefined;
  }
  return (s, payload) =>
    webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60, timeout: 5000 });
}

export async function sendWicketAlert(store: PushStore, send: Send, ballId: string, text: string) {
  const byUser = new Map<string, Subscription[]>();
  for (const s of await store.all()) byUser.set(s.userId, [...(byUser.get(s.userId) ?? []), s]);
  const payload = JSON.stringify({ title: 'Wicket!', body: text, tag: ballId });

  await Promise.all([...byUser].map(async ([userId, devices]) => {
    if (!(await store.claim(userId, ballId))) return;
    await Promise.all(devices.map((device) =>
      send(device, payload).catch(async (error) => {
        // The browser has dropped this subscription
        if ([404, 410].includes(error.statusCode)) await store.remove(device.endpoint);
        else console.error('Push failed:', error.message);
      }),
    ));
  }));
}

const subscription = z.object({
  endpoint: z.string().max(1000).refine(allowedEndpoint),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

export function pushRoutes(store: PushStore, requireAuth: RequestHandler) {
  const router = Router();
  router.get('/key', (_req, res) => {
    res.json({ publicKey: process.env.VAPID_PUBLIC_KEY ?? null });
  });
  router.post('/subscribe', requireAuth, async (req, res) => {
    const body = subscription.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: 'Invalid subscription' });
    const { endpoint, keys } = body.data;
    await store.save({ endpoint, ...keys, userId: res.locals.user.id });
    res.status(201).json({ subscribed: true });
  });
  router.post('/unsubscribe', requireAuth, async (req, res) => {
    await store.remove(String(req.body?.endpoint ?? ''), res.locals.user.id);
    res.json({ subscribed: false });
  });
  return router;
}