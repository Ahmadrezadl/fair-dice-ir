import 'server-only';
import { NextResponse } from 'next/server';
import { allow, clientIp } from './ratelimit';

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  NextResponse.json(data, { status, headers: { 'cache-control': 'no-store', ...headers } });

export const fail = (error: string, status = 400) => json({ error }, status);

/** Returns a 429 response if the caller exceeded `limit` requests per `windowMs` for `name`. */
export function limited(req: Request, name: string, limit: number, windowMs = 60_000) {
  return allow(`${name}:${clientIp(req)}`, limit, windowMs) ? null : fail('Too many requests, slow down a little.', 429);
}

export async function body<T = Record<string, unknown>>(req: Request, maxBytes = 2_500_000): Promise<T | null> {
  const text = await req.text();
  if (text.length > maxBytes) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}
