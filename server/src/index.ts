import { createApp } from './app';
import { loadConfig } from './config';
import { matchStore } from './matches';
import { createHub } from './realtime/hub';
import { notifier } from './realtime/notify';
import { ballSource } from './realtime/source';
import { simulator } from './simulator/step';
import { prismaUserStore } from './users';
import { predictionStore } from './predictions';
import { createServer } from 'node:http';
import { serve } from './serve';
import { chatStore, createChatHub } from './chat/chat';
import { chatLimiter } from './chat/limiter';
import { moderator } from './chat/moderation';
import { askService } from './ask';
import { adminRoutes } from './admin';
import { pushStore } from './push';

const { port, databaseUrl, jwtSecret } = loadConfig();
const hub = createHub(ballSource(databaseUrl));
const redis = notifier();
redis.subscribe(hub.wake);
const step = simulator(databaseUrl);
const messages = chatStore(databaseUrl);
const chatHub = createChatHub(messages);


const app = createApp({
  ask: askService(databaseUrl),
  admin: adminRoutes(databaseUrl, hub.fans),
  chat: { store: messages, moderate: moderator(), allow: chatLimiter(), publish: chatHub.publish },
  users: prismaUserStore(databaseUrl),
  jwtSecret,
  matches: matchStore(databaseUrl),
  predictions: predictionStore(databaseUrl),
  push: pushStore(databaseUrl),
  async simulate(matchId) {
    const result = await step(matchId);
    if (result) {
      hub.wake(matchId);
      redis.publish(matchId);
    }
    return result;
  },
});

const server = createServer(app);
serve(server, { port, databaseUrl, hub, step });
chatHub.attach(server);
export default server;