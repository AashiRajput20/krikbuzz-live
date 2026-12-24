import { createApp } from './app';
import { loadConfig } from './config';
import { matchStore } from './matches';
import { createHub } from './realtime/hub';
import { notifier } from './realtime/notify';
import { ballSource } from './realtime/source';
import { simulator } from './simulator/step';
import { prismaUserStore } from './users';
import { predictionStore } from './predictions';

const { port, databaseUrl, jwtSecret } = loadConfig();
const hub = createHub(ballSource(databaseUrl));
const redis = notifier();
redis.subscribe(hub.wake);
const step = simulator(databaseUrl);

const app = createApp({
  users: prismaUserStore(databaseUrl),
  jwtSecret,
  matches: matchStore(databaseUrl),
  predictions: predictionStore(databaseUrl),
  async simulate(matchId) {
    const result = await step(matchId);
    if (result) {
      hub.wake(matchId);
      redis.publish(matchId);
    }
    return result;
  },
});

const server = app.listen(port, (error) => {
  if (error) throw error;
  console.log(`API listening on http://localhost:${port}`);
});
hub.attach(server);