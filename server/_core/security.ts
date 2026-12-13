import type { NextFunction, Request, Response } from "express";
import { ENV } from "./env";

export type TrustProxySetting = boolean | number | string | string[];

const NAMED_PROXY_SUBNETS = new Set(["loopback", "linklocal", "uniquelocal"]);

/**
 * Parses TRUST_PROXY safely for Express `app.set("trust proxy", ...)`.
 * - Empty / "false" / "0" -> `false` (ignore X-Forwarded-For completely)
 * - Positive integer 1..10 -> trust that exact number of reverse proxy hops
 * - "true" -> clamped to `1` (never blindly trust arbitrary multi-hop XFF chains)
 * - Known subnet keywords ("loopback", "linklocal", "uniquelocal") or comma-separated IPs/CIDRs
 */
export function parseTrustProxySetting(raw?: string): TrustProxySetting {
  const trimmed = (raw ?? "").trim();
  if (!trimmed || trimmed.toLowerCase() === "false" || trimmed === "0") {
    return false;
  }

  if (trimmed.toLowerCase() === "true") {
    return 1;
  }

  if (/^\d+$/.test(trimmed)) {
    const hops = Number(trimmed);
    if (hops >= 1 && hops <= 10) {
      return hops;
    }
    return 1;
  }

  const parts = trimmed
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 1 && NAMED_PROXY_SUBNETS.has(parts[0].toLowerCase())) {
    return parts[0].toLowerCase();
  }

  if (parts.length > 0) {
    return parts;
  }

  return false;
}

/**
 * Derives the client IP safely from Express `req.ip` (which respects Express
 * `trust proxy`) or `req.socket.remoteAddress`. Never trusts raw X-Forwarded-For
 * headers directly.
 */
export function getClientIp(
  req?: { ip?: string; socket?: { remoteAddress?: string | null } } | null,
): string {
  const ip = typeof req?.ip === "string" ? req.ip.trim() : "";
  if (ip) return ip;

  const remoteAddr =
    typeof req?.socket?.remoteAddress === "string" ? req.socket.remoteAddress.trim() : "";
  if (remoteAddr) return remoteAddr;

  return "local";
}

type RateBucketEntry = number[];
const rateBuckets = new Map<string, RateBucketEntry>();
const MAX_RATE_BUCKETS = 10_000;

/**
 * Sliding-window per-key rate limiter. Throws an error when `limit` is reached
 * within `windowMs`.
 */
export function assertRateLimit(
  ip: string,
  bucket: string,
  limit = 25,
  windowMs = 60_000,
): void {
  const normalizedIp = ip.trim() || "local";
  const key = `${bucket}:${normalizedIp}`;
  const now = Date.now();
  const recent = (rateBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);

  if (recent.length >= limit) {
    rateBuckets.set(key, recent);
    throw new Error("Rate limit exceeded — please wait a moment and try again.");
  }

  recent.push(now);
  rateBuckets.set(key, recent);

  // Opportunistic cleanup so memory stays bounded under high-cardinality traffic.
  if (rateBuckets.size > MAX_RATE_BUCKETS) {
    for (const [entryKey, timestamps] of Array.from(rateBuckets.entries())) {
      const valid = timestamps.filter((ts) => now - ts < windowMs);
      if (valid.length === 0) {
        rateBuckets.delete(entryKey);
      } else {
        rateBuckets.set(entryKey, valid);
      }
    }
  }
}

/**
 * Express middleware that sets defensive HTTP security headers without breaking
 * embedded preview frames or self-origin microphone dictation.
 */
export function applySecurityHeaders() {
  return (req: Request, res: Response, next: NextFunction) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("X-XSS-Protection", "0");
    res.setHeader("Permissions-Policy", "camera=(), geolocation=(), microphone=(self)");
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");

    if (ENV.isProduction && (req.secure || req.protocol === "https")) {
      res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }

    if (req.path.startsWith("/api/")) {
      res.setHeader("Cache-Control", "no-store");
    }

    next();
  };
}

/**
 * Strict allowlist CORS middleware. Never reflects arbitrary origins or sets
 * wildcard origins with credentials.
 */
export function createCorsMiddleware(allowedOriginsRaw?: string) {
  const allowedOrigins = new Set(
    (allowedOriginsRaw ?? "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  );

  return (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

      if (req.method === "OPTIONS") {
        res.status(204).end();
        return;
      }
    } else if (origin && req.method === "OPTIONS") {
      res.status(403).json({ error: "CORS origin denied" });
      return;
    }

    next();
  };
}
