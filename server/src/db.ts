import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';

let client: PrismaClient | undefined;

/** One shared client, so the app opens one connection pool. */
export const getDb = (connectionString: string) =>
  (client ??= new PrismaClient({ adapter: new PrismaPg({ connectionString }) }));