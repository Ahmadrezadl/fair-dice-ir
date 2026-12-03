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
  /** Ed25519 signature (hex) of `${hash}:${registeredAt}` by the fairdice.ir notary key */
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

async function call<T>(path: string, init: RequestInit | undefined, opts: OnlineOptions): Promise<T> {
  const f = opts.fetch ?? globalThis.fetch;
  if (!f) throw new Error('fetch is not available in this runtime');
  const base = (opts.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
  const res = await f(base + path, init);
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(body.error || `fairdice.ir request failed (${res.status})`);
  return body as T;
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

/** Store a proof token and get a short link. */
export function shortenToken(token: string, opts: OnlineOptions = {}): Promise<{ id: string; url: string }> {
  return call<{ id: string; url: string }>(
    '/api/proofs',
    { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) },
    opts,
  );
}
