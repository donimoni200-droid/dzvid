/**
 * Simple in-memory sliding-window rate limiter.
 *
 * Good enough for a single-VPS deployment (the production setup in this
 * repo runs exactly one app container behind Caddy). For multi-instance
 * deployments, swap the store for Redis — the interface stays the same.
 */

interface Bucket {
  hits: number[];
}

const buckets = new Map<string, Bucket>();

// Periodically drop empty buckets so the map cannot grow forever.
const CLEANUP_INTERVAL_MS = 10 * 60 * 1000;
let lastCleanup = Date.now();

function cleanup(now: number) {
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
  lastCleanup = now;
  for (const [key, bucket] of buckets) {
    if (bucket.hits.length === 0 || bucket.hits[bucket.hits.length - 1] < now - 3600_000) {
      buckets.delete(key);
    }
  }
}

export interface RateLimitResult {
  ok: boolean;
  /** Seconds until the caller may retry (only meaningful when ok === false). */
  retryAfter: number;
  remaining: number;
}

/**
 * Records one hit against `key` and reports whether it is allowed.
 * @param key      unique per caller + action, e.g. `login:1.2.3.4`
 * @param limit    max hits inside the window
 * @param windowMs window size in milliseconds
 */
export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  cleanup(now);

  const bucket = buckets.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((t) => t > now - windowMs);

  if (bucket.hits.length >= limit) {
    const retryAfterMs = bucket.hits[0] + windowMs - now;
    buckets.set(key, bucket);
    return { ok: false, retryAfter: Math.ceil(retryAfterMs / 1000), remaining: 0 };
  }

  bucket.hits.push(now);
  buckets.set(key, bucket);
  return { ok: true, retryAfter: 0, remaining: limit - bucket.hits.length };
}

/** Best-effort client IP for rate-limit keys (behind Caddy use X-Forwarded-For). */
export function clientIp(headers: Headers): string {
  const fwd = headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return headers.get("x-real-ip") ?? "unknown";
}
