/**
 * Optional online helpers. The core SDK never needs the network; these only
 * talk to fairdice.ir when you explicitly call them.
 */

import { DEFAULT_BASE_URL } from './proof.js';

export interface OnlineOptions {
  baseUrl?: string;
  /** custom fetch (defaults to globalThis.fetch) */
  fetch?: typeof fetch;
}

export interface CommitmentReceipt {
  hash: string;
  label: string | null;
  /** ISO time the commitment was first registered */
  registeredAt: string;
  /** Ed25519 signature (hex) of "fairdice-commitment-v1|<hash>|<registeredAt>" by the fairdice.ir key */
  signature: string;
  url: string;
}

export interface BeaconRound {
  round: number;
  /** ISO time of the round */
  time: string;
  /** 64-hex beacon output - use as unpredictable public randomness */
  output: string;
  /** hash-chain value revealed in this round */
  chainValue: string;
  drandRound: number | null;
  drandRandomness: string | null;
  signature: string;
}

class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init: RequestInit | undefined, opts: OnlineOptions): Promise<T> {
  const f = opts.fetch ?? globalThis.fetch;
  if (!f) throw new Error('fetch is not available in this runtime');
  const base = (opts.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
  const res = await f(base + path, init);
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new HttpError(body.error || `fairdice.ir request failed (${res.status})`, res.status);
  return body as T;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Round r of the beacon is due at unix time r * 60. */
export const BEACON_ROUND_SECONDS = 60;
/** First beacon round strictly after a moment (ISO string, Date or unix ms). */
export function beaconRoundAfter(time: string | Date | number): number {
  const ms = typeof time === 'number' ? time : new Date(time).getTime();
  return Math.floor(ms / 1000 / BEACON_ROUND_SECONDS) + 1;
}

/** Timestamp a commitment (hash) on the fairdice.ir notary. Idempotent per hash. */
export function registerCommitment(hash: string, opts: OnlineOptions & { label?: string } = {}): Promise<CommitmentReceipt> {
  return call<CommitmentReceipt>(
    '/api/commitments',
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hash, label: opts.label }) },
    opts,
  );
}

export function getCommitment(hash: string, opts: OnlineOptions = {}): Promise<CommitmentReceipt> {
  return call<CommitmentReceipt>(`/api/commitments/${hash}`, undefined, opts);
}

/** Latest (or a specific) round of the fairdice.ir public randomness beacon. */
export function getBeacon(round: number | 'latest' = 'latest', opts: OnlineOptions = {}): Promise<BeaconRound> {
  return call<BeaconRound>(`/api/beacon/${round}`, undefined, opts);
}

/**
 * Wait until a beacon round is published (it is due at round * 60 s) and return it.
 * Rejects after timeoutMs (default: until 90 s past the due time).
 */
export async function waitForBeacon(round: number, opts: OnlineOptions & { timeoutMs?: number; pollMs?: number } = {}): Promise<BeaconRound> {
  const due = round * BEACON_ROUND_SECONDS * 1000;
  const deadline = opts.timeoutMs !== undefined ? Date.now() + opts.timeoutMs : Math.max(Date.now(), due) + 90_000;
  for (;;) {
    const wait = due - Date.now();
    if (wait > 0) await sleep(Math.min(wait + 500, Math.max(0, deadline - Date.now())));
    try {
      return await getBeacon(round, opts);
    } catch (e) {
      if (!(e instanceof HttpError) || e.status !== 404) throw e;
    }
    if (Date.now() >= deadline) throw new Error(`Beacon round ${round} was not published in time`);
    await sleep(opts.pollMs ?? 2000);
  }
}

/** Store a proof token and get a short link. */
export function shortenToken(token: string, opts: OnlineOptions = {}): Promise<{ id: string; url: string }> {
  return call<{ id: string; url: string }>(
    '/api/proofs',
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) },
    opts,
  );
}
