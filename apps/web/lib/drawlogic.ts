// Pure draw logic shared by the server (completing draws) and the browser (independent recompute).
import { computeDraw, sha256, toHex, utf8, encodeToken, type ProofV1 } from 'fairdice';

export type DrawMode = 'winners' | 'order' | 'groups';
export const MAX_ENTRIES = 100_000;
export const MAX_ENTRY_LEN = 200;

export interface DrawSpec {
  id: string;
  title: string;
  mode: DrawMode;
  /** winners: number of winners; groups: number of groups; order: unused (0) */
  pick: number;
  entryCount: number;
  rangeStart: number | null;
  rangeEnd: number | null;
  entriesHash: string;
}

/** One entry per line, trimmed, empty lines dropped. Duplicates are kept (multiple tickets). */
export function normalizeEntries(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function hashEntries(entries: string[]): string {
  return toHex(sha256(utf8(entries.join('\n'))));
}

export function hashRange(start: number, end: number): string {
  return toHex(sha256(utf8(`range:${start}-${end}`)));
}

export const drawClientSeed = (d: Pick<DrawSpec, 'id' | 'entriesHash'>) => `draw:${d.id}:${d.entriesHash}`;

/** The single FairDice op of a draw: pick k distinct positions (or ticket numbers). */
export function drawOp(d: DrawSpec): ['p', [number, number, number]] {
  const n = d.entryCount;
  const k = d.mode === 'winners' ? Math.min(d.pick, n) : n;
  const offset = d.rangeStart ?? 0;
  return ['p', [n, k, offset]];
}

/** Picks: for lists, 0-based indices into the entry list; for ranges, ticket numbers. */
export function computePicks(d: DrawSpec, beaconOutput: string): number[] {
  const [code, params] = drawOp(d);
  return computeDraw(beaconOutput, drawClientSeed(d), 0, code, params) as number[];
}

export function drawProof(d: DrawSpec, beaconOutput: string): ProofV1 {
  const [code, params] = drawOp(d);
  return { v: 1, s: beaconOutput, c: drawClientSeed(d), n: 0, o: [[code, params, 1]], g: d.title.slice(0, 80) };
}

export const drawProofToken = (d: DrawSpec, beaconOutput: string) => encodeToken(drawProof(d, beaconOutput));

/** Group index of each position for "groups" mode (round-robin over the random order). */
export const groupOf = (position: number, groups: number) => position % groups;
