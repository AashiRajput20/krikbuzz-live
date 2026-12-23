import { createApp } from './app';
import { loadConfig } from './config';
import { matchStore } from './matches';
import { prismaUserStore } from './users';

const { port, databaseUrl, jwtSecret } = loadConfig();

createApp({ users: prismaUserStore(databaseUrl), jwtSecret, matches: matchStore(databaseUrl) }).listen(port, (error) => {
  if (error) throw error;
  console.log(`API listening on http://localhost:${port}`);
});