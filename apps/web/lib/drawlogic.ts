// Pure draw logic shared by the server (completing draws) and the browser (independent recompute).
import { computeDraw, sha256, toHex, utf8, encodeToken, type ProofV1 } from 'fairdice-ir';

export type DrawMode = 'winners' | 'order' | 'groups';
export const MAX_ENTRIES = 100_000;
export const MAX_ENTRY_LEN = 200;

export interface DrawSpec {
  id: string;
  /**
   * 1: client seed "draw:<id>:<entriesHash>", entries in the organizer's order (draws before v1.1).
   * 2: client seed "draw:<entriesHash>", entries sorted by code point before hashing, so neither
   *    the draw id nor the order of the list can be used to steer the result.
   */
  version: 1 | 2;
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

/** Unicode code point order (the same as comparing UTF-8 bytes), unlike JS's default UTF-16 order. */
export function compareCodePoints(a: string, b: string): number {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    let x = a.charCodeAt(i);
    let y = b.charCodeAt(i);
    if (x === y) continue;
    // Surrogates (U+D800-DFFF) encode code points above U+FFFF, so they sort after U+E000-FFFF.
    x = x >= 0xd800 && x <= 0xdfff ? x + 0x2000 : x >= 0xe000 ? x - 0x800 : x;
    y = y >= 0xd800 && y <= 0xdfff ? y + 0x2000 : y >= 0xe000 ? y - 0x800 : y;
    return x - y;
  }
  return a.length - b.length;
}

/** Canonical order of a version-2 entry list. */
export const sortEntries = (entries: string[]) => [...entries].sort(compareCodePoints);

/** SHA-256 of the entries joined by "\n" (version 2 sorts them first). */
export function hashEntries(entries: string[], version: 1 | 2 = 2): string {
  return toHex(sha256(utf8((version === 2 ? sortEntries(entries) : entries).join('\n'))));
}

export function hashRange(start: number, end: number): string {
  return toHex(sha256(utf8(`range:${start}-${end}`)));
}

export const drawClientSeed = (d: Pick<DrawSpec, 'id' | 'entriesHash' | 'version'>) =>
  d.version === 2 ? `draw:${d.entriesHash}` : `draw:${d.id}:${d.entriesHash}`;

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

/** The draw as a FairDice proof: server seed = beacon output (metadata names the draw and its round). */
export function drawProof(d: DrawSpec, beaconOutput: string, beaconRound?: number): ProofV1 {
  const [code, params] = drawOp(d);
  const m: Record<string, string | number> = { draw: d.id };
  if (beaconRound !== undefined) m.round = beaconRound;
  return { v: 1, s: beaconOutput, c: drawClientSeed(d), n: 0, o: [[code, params, 1]], g: d.title.slice(0, 80), m };
}

export const drawProofToken = (d: DrawSpec, beaconOutput: string, beaconRound?: number) => encodeToken(drawProof(d, beaconOutput, beaconRound));

/** Group index of each position for "groups" mode (round-robin over the random order). */
export const groupOf = (position: number, groups: number) => position % groups;
