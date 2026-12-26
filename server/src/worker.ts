import { loadConfig } from './config';
import { notifier } from './realtime/notify';
import { simulator } from './simulator/step';

const seed = process.env.SIM_SEED ? Number(process.env.SIM_SEED) : undefined;
const { databaseUrl } = loadConfig();
const redis = notifier();
const step = simulator(databaseUrl, seed);
const INTERVAL_MS = 2500;

console.log('Simulator running. Press Ctrl+C to stop.');
for (;;) {
  const started = Date.now();
  try {
    const result = await step('demo',true);
    if (!result) throw new Error('No demo match. Run npm run db:seed -w server');
    if (result.ball) {
      const { ball } = result;
      redis.publish('demo');
      console.log(`#${ball.seq} [${ball.inningsNumber}] ${ball.overNumber}.${ball.ballNumber} ${result.commentary}`);
    }
  } catch (error) {
    console.error('Delivery failed, retrying:', error instanceof Error ? error.message : error);
  }
  await new Promise((done) => setTimeout(done, Math.max(0, INTERVAL_MS - (Date.now() - started))));
}