import { randomUUID } from 'node:crypto';
import { Redis } from 'ioredis';

// Sliding window, run inside Redis so several servers cannot race
const script = `
redis.call('ZREMRANGEBYSCORE', KEYS[1], 0, ARGV[1] - ARGV[2])
if redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[3]) then return 0 end
redis.call('ZADD', KEYS[1], ARGV[1], ARGV[4])
redis.call('PEXPIRE', KEYS[1], ARGV[2])
return 1`;

export function chatLimiter(url = process.env.REDIS_URL, limit = 5, windowMs = 10_000) {
  const redis = url ? new Redis(url, { maxRetriesPerRequest: 1 }).on('error', () => {}) : undefined;
  const local = new Map<string, number[]>();

  return async (userId: string, now = Date.now()) => {
    if (redis) {
      try {
        return (await redis.eval(script, 1, `chat:${userId}`, now, windowMs, limit, randomUUID())) === 1;
      } catch {
        // Redis is down: still limit on this server
      }
    }
    const recent = (local.get(userId) ?? []).filter((t) => t > now - windowMs);
    if (recent.length < limit) recent.push(now);
    else return false;
    local.set(userId, recent);
    return true;
  };
}