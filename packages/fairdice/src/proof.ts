import { sha256, HmacSha256 } from './sha256.js';
import { utf8, toHex, toBase64Url, fromBase64Url, fromUtf8 } from './encoding.js';
import { ByteStream } from './stream.js';
import { OP_CODES, executeOp, opCost, validateOp, type OpCode, type OpParams, type OpResult } from './ops.js';

export const PROTOCOL_VERSION = 1;
export const DEFAULT_BASE_URL = 'https://fairdice.ir';

/** [code, params, times] - consecutive identical ops are merged. */
export type LogEntry = [OpCode, OpParams, number];
export type Meta = Record<string, string | number | boolean>;

/**
 * Everything needed to replay a session. Serialized (JSON -> UTF-8 -> base64url)
 * it becomes the proof token in https://fairdice.ir/v/<token>.
 */
export interface ProofV1 {
  v: 1;
  /** server seed: 64 lowercase hex chars, secret until the reveal */
  s: string;
  /** client seed */
  c: string;
  /** nonce of the first draw */
  n: number;
  /** run-length encoded op log */
  o: LogEntry[];
  /** optional game label, e.g. "Backgammon" */
  g?: string;
  /** optional operator metadata (match id, table, ...) - shown, not verified */
  m?: Meta;
  /** optional unix time (seconds) the session was created */
  t?: number;
}

export interface Draw {
  /** 0-based position in this session */
  index: number;
  nonce: number;
  code: OpCode;
  params: OpParams;
  result: OpResult;
}

const SEED_RE = /^[0-9a-f]{64}$/;

export function assertServerSeed(seed: string): void {
  if (typeof seed !== 'string' || !SEED_RE.test(seed)) {
    throw new TypeError('serverSeed must be 64 lowercase hex characters (32 bytes)');
  }
}

export function assertClientSeed(seed: string): void {
  if (typeof seed !== 'string' || seed.length < 1 || seed.length > 256) {
    throw new TypeError('clientSeed must be a string of 1..256 characters');
  }
}

/** SHA-256 of the server seed's hex text. Publish this before the game starts. */
export function commitmentOf(serverSeed: string): string {
  return toHex(sha256(utf8(serverSeed)));
}

/** Compute one draw directly from seeds - the primitive every verifier needs. */
export function computeDraw(serverSeed: string, clientSeed: string, nonce: number, code: OpCode, params: OpParams): OpResult {
  validateOp(code, params);
  const mac = new HmacSha256(utf8(serverSeed));
  return executeOp(new ByteStream(mac, clientSeed, nonce), code, params);
}

export function appendToLog(log: LogEntry[], code: OpCode, params: OpParams): void {
  const last = log[log.length - 1];
  if (last && last[0] === code && JSON.stringify(last[1]) === JSON.stringify(params)) last[2]++;
  else log.push([code, params.map((p) => (Array.isArray(p) ? [...p] : p)) as OpParams, 1]);
}

export function logCount(log: LogEntry[]): number {
  let n = 0;
  for (const e of log) n += e[2];
  return n;
}

// ---------------------------------------------------------------- token

export function encodeToken(proof: ProofV1): string {
  return toBase64Url(utf8(JSON.stringify(proof)));
}

/** Accepts a bare token, a /v/<token> URL, or a URL whose #fragment is the token. */
export function extractToken(input: string): string {
  const s = input.trim();
  const m = /\/v\/([A-Za-z0-9_\-+/=]+)/.exec(s);
  if (m) return m[1];
  const h = /#([A-Za-z0-9_\-+/=]+)$/.exec(s);
  if (h) return h[1];
  return s;
}

export function decodeToken(input: string): ProofV1 {
  let raw: unknown;
  try {
    raw = JSON.parse(fromUtf8(fromBase64Url(extractToken(input))));
  } catch {
    throw new SyntaxError('Not a valid FairDice proof token');
  }
  return validateProof(raw);
}

export function validateProof(raw: unknown): ProofV1 {
  if (!raw || typeof raw !== 'object') throw new TypeError('proof must be an object');
  const p = raw as Record<string, unknown>;
  if (p.v !== 1) throw new TypeError(`Unsupported proof version ${String(p.v)}`);
  assertServerSeed(p.s as string);
  assertClientSeed(p.c as string);
  if (!Number.isSafeInteger(p.n) || (p.n as number) < 0) throw new TypeError('n (first nonce) must be a non-negative integer');
  if (!Array.isArray(p.o)) throw new TypeError('o (op log) must be an array');
  for (const e of p.o as unknown[]) {
    if (!Array.isArray(e) || e.length !== 3) throw new TypeError('op log entries must be [code, params, times]');
    if (!OP_CODES.includes(e[0] as OpCode)) throw new TypeError(`Unknown op code "${String(e[0])}"`);
    if (!Number.isSafeInteger(e[2]) || (e[2] as number) < 1) throw new TypeError('op times must be a positive integer');
    validateOp(e[0] as OpCode, e[1] as OpParams);
  }
  if (p.g !== undefined && (typeof p.g !== 'string' || p.g.length > 80)) throw new TypeError('g must be a short string');
  if (p.m !== undefined) {
    if (!p.m || typeof p.m !== 'object' || Array.isArray(p.m)) throw new TypeError('m must be an object');
    const entries = Object.entries(p.m as object);
    if (entries.length > 20) throw new TypeError('m supports at most 20 keys');
    for (const [k, v] of entries) {
      if (k.length > 40 || !['string', 'number', 'boolean'].includes(typeof v) || String(v).length > 200) {
        throw new TypeError('m values must be short strings, numbers or booleans');
      }
    }
  }
  if (p.t !== undefined && !Number.isSafeInteger(p.t)) throw new TypeError('t must be unix seconds');
  return p as unknown as ProofV1;
}

// ---------------------------------------------------------------- verification

export interface VerifyOptions {
  /** commitment the player saw before the game; checked against SHA-256(serverSeed) */
  expectedCommitment?: string;
  /** cap on random values to recompute (default 5,000,000) */
  maxWork?: number;
}

export interface VerifyResult {
  proof: ProofV1;
  commitment: string;
  /** true/false when expectedCommitment was given, otherwise undefined */
  commitmentMatches?: boolean;
  count: number;
  firstNonce: number;
  draws: Draw[];
}

/** Iterate over every draw of a proof, in order. */
export function* replay(proof: ProofV1): Generator<Draw> {
  const mac = new HmacSha256(utf8(proof.s));
  let index = 0;
  for (const [code, params, times] of proof.o) {
    for (let t = 0; t < times; t++) {
      const nonce = proof.n + index;
      const result = executeOp(new ByteStream(mac, proof.c, nonce), code, params);
      yield { index, nonce, code, params, result };
      index++;
    }
  }
}

export function proofWork(proof: ProofV1): number {
  let w = 0;
  for (const [code, params, times] of proof.o) w += opCost(code, params) * times;
  return w;
}

/** Recompute every draw of a token/proof. Throws on malformed input. */
export function verify(tokenOrProof: string | ProofV1, opts: VerifyOptions = {}): VerifyResult {
  const proof = typeof tokenOrProof === 'string' ? decodeToken(tokenOrProof) : validateProof(tokenOrProof);
  const max = opts.maxWork ?? 5_000_000;
  if (proofWork(proof) > max) throw new RangeError(`Proof is too large to verify here (work > ${max})`);
  const commitment = commitmentOf(proof.s);
  const draws = [...replay(proof)];
  return {
    proof,
    commitment,
    commitmentMatches: opts.expectedCommitment === undefined ? undefined : opts.expectedCommitment.trim().toLowerCase() === commitment,
    count: draws.length,
    firstNonce: proof.n,
    draws,
  };
}

// ---------------------------------------------------------------- beacon-derived client seeds

/** Client seeds of the form "fdb:<round>:<output>" come from the fairdice.ir public beacon. */
export function parseBeaconSeed(clientSeed: string): { round: number; output: string } | null {
  const m = /^fdb:(\d{1,15}):([0-9a-f]{64})$/.exec(clientSeed);
  return m ? { round: Number(m[1]), output: m[2] } : null;
}

export function beaconSeed(round: number, output: string): string {
  return `fdb:${round}:${output}`;
}
