import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';

let client: PrismaClient | undefined;

/** One shared client, so the app opens one connection pool. */
export const getDb = (connectionString: string) =>
  (client ??= new PrismaClient({
    // Without time limits, one dead connection could stall the match for good
    adapter: new PrismaPg({ connectionString, connectionTimeoutMillis: 5000, query_timeout: 8000, idleTimeoutMillis: 10_000 }),
    transactionOptions: { maxWait: 5000, timeout: 15_000 },
  }));