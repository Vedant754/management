import { timingSafeEqual } from "node:crypto";

const buckets = new Map<string, { count: number; resetAt: number }>();
export function secretMatches(value: string | null, expected: string | undefined): boolean {
  if (!value || !expected) return false;
  const left = Buffer.from(value); const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}
export function bearerMatches(request: Request, secret: string | undefined) { return secretMatches(request.headers.get("authorization"), secret ? `Bearer ${secret}` : undefined); }
/** Process-local backstop; use Vercel/WAF edge limits for distributed production enforcement. */
export function isRateLimited(request: Request, scope: string, limit: number, windowMs = 60_000): boolean {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"; const key = `${scope}:${forwarded}`; const now = Date.now(); const current = buckets.get(key);
  if (!current || current.resetAt <= now) { buckets.set(key, { count: 1, resetAt: now + windowMs }); return false; }
  current.count += 1; return current.count > limit;
}
