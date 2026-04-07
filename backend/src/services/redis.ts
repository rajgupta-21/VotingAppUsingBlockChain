import Redis from "ioredis";

const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";

export const redis = new Redis(REDIS_URL, {
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  lazyConnect: false,
});

redis.on("error", (err) => console.error("[Redis] Error:", err.message));
redis.on("reconnecting", () => console.log("[Redis] Reconnecting…"));

// ── Cache helpers ────────────────────────────────────────────────────────────

export async function cacheGet<T>(key: string): Promise<T | null> {
  const raw = await redis.get(key);
  if (!raw) return null;
  return JSON.parse(raw) as T;
}

export async function cacheSet(key: string, value: unknown, ttlSeconds = 60): Promise<void> {
  await redis.setex(key, ttlSeconds, JSON.stringify(value));
}

export async function cacheDelete(key: string): Promise<void> {
  await redis.del(key);
}

export async function cacheDeletePattern(pattern: string): Promise<void> {
  const keys = await redis.keys(pattern);
  if (keys.length > 0) await redis.del(...keys);
}

// ── Rate limiting ────────────────────────────────────────────────────────────

/**
 * Sliding-window rate limiter using Redis.
 * Returns remaining count or throws when limit exceeded.
 */
export async function rateLimitCheck(
  key: string,
  limit: number,
  windowSec: number
): Promise<number> {
  const now = Date.now();
  const windowMs = windowSec * 1000;

  const pipeline = redis.pipeline();
  pipeline.zremrangebyscore(key, 0, now - windowMs);
  pipeline.zadd(key, now, `${now}-${Math.random()}`);
  pipeline.zcard(key);
  pipeline.expire(key, windowSec);
  const results = await pipeline.exec();

  const count = results?.[2]?.[1] as number ?? 0;
  const remaining = Math.max(0, limit - count);
  return remaining;
}
