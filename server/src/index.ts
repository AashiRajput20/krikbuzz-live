import { createApp } from './app';
import { loadConfig } from './config';
import { matchStore } from './matches';
import { simulator } from './simulator/step';
import { prismaUserStore } from './users';

const { port, databaseUrl, jwtSecret } = loadConfig();

const app = createApp({
  users: prismaUserStore(databaseUrl),
  jwtSecret,
  matches: matchStore(databaseUrl),
  simulate: simulator(databaseUrl),
});

app.listen(port, (error) => {
  if (error) throw error;
  console.log(`API listening on http://localhost:${port}`);
});