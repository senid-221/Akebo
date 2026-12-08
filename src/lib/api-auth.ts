import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

/** Temporary server-side API key gate. Replace with per-user session authorization before public launch. */
export function isApiAuthorized(request: NextRequest): boolean {
  const expected = process.env.AKEBO_API_SECRET;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!expected || !supplied) return false;
  const expectedBuffer = Buffer.from(expected);
  const suppliedBuffer = Buffer.from(supplied);
  if (expectedBuffer.length !== suppliedBuffer.length) return false;
  return timingSafeEqual(expectedBuffer, suppliedBuffer);
}
