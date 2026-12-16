import { createHash } from "node:crypto";
import { NextRequest } from "next/server";

/**
 * A salted hash of the caller's address: enough to rate-limit, not enough to
 * identify. Shared by the chat and the admin login limits.
 *
 * Reads ADMIN_JWT_SECRET straight from the environment rather than through
 * requireSecret, on purpose: the chat is public, and a missing or weak admin
 * secret must not stop visitors from starting a conversation.
 */
export function ipHash(request: NextRequest): string {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("x-real-ip") ?? "unknown";
  const salt = process.env.ADMIN_JWT_SECRET ?? "chat";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

export type Geo = { country: string | null; region: string | null; city: string | null };

/** One header value, URL-decoded (Vercel encodes city names: "Chiang%20Mai"), trimmed and bounded. */
function header(request: NextRequest, name: string, max: number): string | null {
  const raw = request.headers.get(name);
  if (!raw) return null;
  let value = raw;
  try {
    value = decodeURIComponent(raw);
  } catch {
    // A malformed escape: keep the raw text rather than drop the location.
  }
  value = value.trim();
  return value ? value.slice(0, max) : null;
}

/**
 * Where a visitor is, as Vercel's edge already resolved it from their address
 * (x-vercel-ip-* headers, set on every request; absent locally). City level at
 * most: no coordinates, and the address itself is never stored. A mobile
 * visitor often resolves to their carrier's city, not their own.
 */
export function geoFrom(request: NextRequest): Geo {
  const country = header(request, "x-vercel-ip-country", 2)?.toUpperCase() ?? null;
  return {
    country: country && /^[A-Z]{2}$/.test(country) ? country : null,
    region: header(request, "x-vercel-ip-country-region", 10),
    city: header(request, "x-vercel-ip-city", 80),
  };
}
