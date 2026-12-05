import { LRUCache } from "lru-cache";

type RateLimitContext = {
  tokenCount: number;
};

// 10 requests per minute
export const postAuthLimiter = new LRUCache<string, RateLimitContext>({
  max: 1000,
  ttl: 60 * 1000,
});

// 5 requests per minute (for brute force protection)
export const preAuthLimiter = new LRUCache<string, RateLimitContext>({
  max: 1000,
  ttl: 60 * 1000,
});

export function rateLimit(
  limiter: LRUCache<string, RateLimitContext>,
  key: string,
  limit: number
) {
  const current = limiter.get(key) ?? { tokenCount: 0 };
  if (current.tokenCount >= limit) {
    return false;
  }
  limiter.set(key, { tokenCount: current.tokenCount + 1 });
  return true;
}
