import type { ByteStream } from './stream.js';

/**
 * Every draw is one "op". Ops are recorded in the proof as
 * [code, params, times] entries (run-length encoded), so a verifier can replay
 * the whole game with no other data.
 *
 *  d   dice      [sides, count]            -> number[] (1..sides)
 *  c   coin      [count]                   -> ('H'|'T')[]
 *  i   integers  [min, max, count]         -> number[] (inclusive)
 *  f   floats    [count]                   -> number[] in [0, 1)
 *  s   shuffle   [deck]                    -> Item[] (whole deck, shuffled)
 *  dl  deal      [deck, hands, perHand]    -> { hands: Item[][], rest: Item[] }
 *  p   pick      [n, k, offset]            -> number[] k distinct values in [offset, offset+n)
 *  w   weighted  [weights[], count]        -> number[] indices into weights
 *  r   roulette  ['eu'|'us', count]        -> (number|'00')[]
 *  b   bytes     [length]                  -> hex string
 */
export type OpCode = 'd' | 'c' | 'i' | 'f' | 's' | 'dl' | 'p' | 'w' | 'r' | 'b';
export type Param = number | string | number[];
export type OpParams = Param[];
export type Op = [OpCode, OpParams];
export type Item = string | number;
export interface DealResult {
  hands: Item[][];
  rest: Item[];
}
export type OpResult = number[] | string[] | Item[] | DealResult | string;

export const OP_CODES: readonly OpCode[] = ['d', 'c', 'i', 'f', 's', 'dl', 'p', 'w', 'r', 'b'];

const TWO_32 = 4294967296;
const MAX_COUNT = 10000;
const MAX_DECK = 100000;
const MAX_PICK = 100000;

// ---------------------------------------------------------------- decks

export const SUITS = ['S', 'H', 'D', 'C'] as const;
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K'] as const;

function cards(ranks: readonly string[]): string[] {
  const out: string[] = [];
  for (const s of SUITS) for (const r of ranks) out.push(r + s);
  return out;
}

function dominoes(max: number): string[] {
  const out: string[] = [];
  for (let a = 0; a <= max; a++) for (let b = a; b <= max; b++) out.push(`${a}-${b}`);
  return out;
}

/**
 * Deck specs (the unshuffled order is part of the protocol):
 *  std52        A..K of S,H,D,C (suit-major)          e.g. 'AS','TS','KC'
 *  std54        std52 + 'XR' (red joker) + 'XB' (black joker)
 *  std36        6..A of each suit (Durak)
 *  std32        7..A of each suit (Piquet, Skat, Belote)
 *  shoe:N       N std52 decks concatenated (1..16) - blackjack shoes
 *  dom6/9/12    double-six / nine / twelve domino sets  e.g. '0-0','3-5'
 *  n:N          the numbers 1..N (generic shuffle: turn order, tiles, tickets)
 */
export function buildDeck(spec: string): Item[] {
  if (typeof spec !== 'string') throw new TypeError('deck spec must be a string');
  switch (spec) {
    case 'std52':
      return cards(RANKS);
    case 'std54':
      return [...cards(RANKS), 'XR', 'XB'];
    case 'std36':
      return cards(['A', '6', '7', '8', '9', 'T', 'J', 'Q', 'K']);
    case 'std32':
      return cards(['A', '7', '8', '9', 'T', 'J', 'Q', 'K']);
    case 'dom6':
      return dominoes(6);
    case 'dom9':
      return dominoes(9);
    case 'dom12':
      return dominoes(12);
  }
  let m = /^shoe:(\d{1,2})$/.exec(spec);
  if (m) {
    const k = Number(m[1]);
    if (k < 1 || k > 16) throw new RangeError('shoe:N supports 1..16 decks');
    const one = cards(RANKS);
    const out: string[] = [];
    for (let i = 0; i < k; i++) out.push(...one);
    return out;
  }
  m = /^n:(\d{1,6})$/.exec(spec);
  if (m) {
    const n = Number(m[1]);
    if (n < 1 || n > MAX_DECK) throw new RangeError(`n:N supports 1..${MAX_DECK}`);
    return Array.from({ length: n }, (_, i) => i + 1);
  }
  throw new RangeError(`Unknown deck spec "${spec}"`);
}

export function deckSize(spec: string): number {
  if (spec === 'std52') return 52;
  if (spec === 'std54') return 54;
  if (spec === 'std36') return 36;
  if (spec === 'std32') return 32;
  if (spec === 'dom6') return 28;
  if (spec === 'dom9') return 55;
  if (spec === 'dom12') return 91;
  return buildDeck(spec).length;
}

// ---------------------------------------------------------------- validation

const isInt = (x: unknown): x is number => typeof x === 'number' && Number.isSafeInteger(x);

function intIn(x: unknown, lo: number, hi: number, name: string): number {
  if (!isInt(x) || x < lo || x > hi) throw new RangeError(`${name} must be an integer in [${lo}, ${hi}]`);
  return x;
}

function arity(params: OpParams, n: number, code: string): void {
  if (!Array.isArray(params) || params.length !== n) throw new TypeError(`op "${code}" expects ${n} params`);
}

/** Throws if the op is malformed or outside the protocol limits. */
export function validateOp(code: OpCode, params: OpParams): void {
  switch (code) {
    case 'd':
      arity(params, 2, code);
      intIn(params[0], 2, 1_000_000_000, 'sides');
      intIn(params[1], 1, MAX_COUNT, 'count');
      return;
    case 'c':
      arity(params, 1, code);
      intIn(params[0], 1, MAX_COUNT, 'count');
      return;
    case 'i': {
      arity(params, 3, code);
      const min = params[0], max = params[1];
      if (!isInt(min) || !isInt(max) || max < min) throw new RangeError('min/max must be safe integers with min <= max');
      if (max - min + 1 > TWO_32) throw new RangeError('range (max - min + 1) must be <= 2^32');
      intIn(params[2], 1, MAX_COUNT, 'count');
      return;
    }
    case 'f':
      arity(params, 1, code);
      intIn(params[0], 1, MAX_COUNT, 'count');
      return;
    case 's':
      arity(params, 1, code);
      if (deckSize(params[0] as string) > MAX_DECK) throw new RangeError('deck too large');
      return;
    case 'dl': {
      arity(params, 3, code);
      const size = deckSize(params[0] as string);
      const hands = intIn(params[1], 1, 1000, 'hands');
      const per = intIn(params[2], 1, MAX_DECK, 'perHand');
      if (hands * per > size) throw new RangeError(`cannot deal ${hands}x${per} from a deck of ${size}`);
      return;
    }
    case 'p': {
      arity(params, 3, code);
      const n = intIn(params[0], 1, TWO_32, 'n');
      intIn(params[1], 1, Math.min(n, MAX_PICK), 'k');
      intIn(params[2], -9007199254740991 + TWO_32, 9007199254740991 - TWO_32, 'offset');
      return;
    }
    case 'w': {
      arity(params, 2, code);
      const ws = params[0];
      if (!Array.isArray(ws) || ws.length < 1 || ws.length > 10000) throw new RangeError('weights must be an array of 1..10000 integers');
      let total = 0;
      for (const w of ws) total += intIn(w, 0, TWO_32, 'weight');
      if (total < 1 || total > TWO_32) throw new RangeError('sum of weights must be in [1, 2^32]');
      intIn(params[1], 1, MAX_COUNT, 'count');
      return;
    }
    case 'r':
      arity(params, 2, code);
      if (params[0] !== 'eu' && params[0] !== 'us') throw new RangeError('roulette variant must be "eu" or "us"');
      intIn(params[1], 1, MAX_COUNT, 'count');
      return;
    case 'b':
      arity(params, 1, code);
      intIn(params[0], 1, 4096, 'length');
      return;
    default:
      throw new TypeError(`Unknown op code "${String(code)}"`);
  }
}

/** Rough amount of work (random values drawn) for an op - used to bound verification cost. */
export function opCost(code: OpCode, params: OpParams): number {
  switch (code) {
    case 'd':
    case 'c':
    case 'f':
    case 'r':
      return Number(params[code === 'd' ? 1 : code === 'f' || code === 'c' ? 0 : 1]);
    case 'i':
      return Number(params[2]);
    case 'w':
      return Number(params[1]) + (params[0] as number[]).length / 8;
    case 's':
    case 'dl':
      return deckSize(params[0] as string);
    case 'p':
      return Number(params[1]);
    case 'b':
      return Math.ceil(Number(params[0]) / 4);
  }
}

// ---------------------------------------------------------------- execution

/**
 * Forward Fisher-Yates over a virtual array 0..n-1, stopping after k steps.
 * Step i swaps position i with j = i + int(n - i). Sparse, so k picks from a
 * huge n (e.g. 10 million lottery tickets) need only O(k) memory.
 */
export function pickIndices(stream: ByteStream, n: number, k: number): number[] {
  const moved = new Map<number, number>();
  const out: number[] = new Array(k);
  for (let i = 0; i < k; i++) {
    const j = i + stream.int(n - i);
    const atI = moved.has(i) ? (moved.get(i) as number) : i;
    const atJ = moved.has(j) ? (moved.get(j) as number) : j;
    moved.set(j, atI);
    moved.delete(i);
    out[i] = atJ;
  }
  return out;
}

export function executeOp(stream: ByteStream, code: OpCode, params: OpParams): OpResult {
  switch (code) {
    case 'd': {
      const sides = params[0] as number, count = params[1] as number;
      const out: number[] = new Array(count);
      for (let i = 0; i < count; i++) out[i] = 1 + stream.int(sides);
      return out;
    }
    case 'c': {
      const count = params[0] as number;
      const out: string[] = new Array(count);
      for (let i = 0; i < count; i++) out[i] = stream.int(2) === 0 ? 'H' : 'T';
      return out;
    }
    case 'i': {
      const min = params[0] as number, max = params[1] as number, count = params[2] as number;
      const out: number[] = new Array(count);
      for (let i = 0; i < count; i++) out[i] = min + stream.int(max - min + 1);
      return out;
    }
    case 'f': {
      const count = params[0] as number;
      const out: number[] = new Array(count);
      for (let i = 0; i < count; i++) out[i] = stream.float();
      return out;
    }
    case 's': {
      const deck = buildDeck(params[0] as string);
      return pickIndices(stream, deck.length, deck.length).map((i) => deck[i]);
    }
    case 'dl': {
      const deck = buildDeck(params[0] as string);
      const hands = params[1] as number, per = params[2] as number;
      const shuffled = pickIndices(stream, deck.length, deck.length).map((i) => deck[i]);
      const out: Item[][] = [];
      for (let h = 0; h < hands; h++) out.push(shuffled.slice(h * per, (h + 1) * per));
      return { hands: out, rest: shuffled.slice(hands * per) };
    }
    case 'p': {
      const n = params[0] as number, k = params[1] as number, offset = params[2] as number;
      return pickIndices(stream, n, k).map((i) => i + offset);
    }
    case 'w': {
      const ws = params[0] as number[], count = params[1] as number;
      let total = 0;
      for (const w of ws) total += w;
      const out: number[] = new Array(count);
      for (let c = 0; c < count; c++) {
        let r = stream.int(total);
        let idx = 0;
        while (r >= ws[idx]) {
          r -= ws[idx];
          idx++;
        }
        out[c] = idx;
      }
      return out;
    }
    case 'r': {
      const us = params[0] === 'us', count = params[1] as number;
      const out: Item[] = new Array(count);
      for (let i = 0; i < count; i++) {
        const x = stream.int(us ? 38 : 37);
        out[i] = x === 37 ? '00' : x;
      }
      return out;
    }
    case 'b': {
      const len = params[0] as number;
      let hex = '';
      for (let i = 0; i < len; i++) hex += stream.byte().toString(16).padStart(2, '0');
      return hex;
    }
  }
}

/** Short human label, e.g. "2d6", "Shuffle std52", "Deal std52 4x13", "Pick 6 of 1-49". */
export function describeOp(code: OpCode, params: OpParams): string {
  switch (code) {
    case 'd':
      return `${params[1]}d${params[0]}`;
    case 'c':
      return params[0] === 1 ? 'Coin flip' : `${params[0]} coin flips`;
    case 'i':
      return `${params[2] === 1 ? '' : params[2] + ' x '}Number ${params[0]}-${params[1]}`;
    case 'f':
      return `${params[0] === 1 ? '' : params[0] + ' x '}Float [0,1)`;
    case 's':
      return `Shuffle ${params[0]}`;
    case 'dl':
      return `Deal ${params[0]} ${params[1]}x${params[2]}`;
    case 'p': {
      const n = params[0] as number, off = params[2] as number;
      return `Pick ${params[1]} of ${off}-${off + n - 1}`;
    }
    case 'w':
      return `${params[1] === 1 ? '' : params[1] + ' x '}Weighted (${(params[0] as number[]).length} options)`;
    case 'r':
      return `${params[1] === 1 ? '' : params[1] + ' x '}Roulette ${params[0] === 'us' ? 'US' : 'EU'}`;
    case 'b':
      return `${params[0]} random bytes`;
  }
}

/** Parses dice notation like "2d6", "d20", "5D6". */
export function parseDice(notation: string): [number, number] {
  const m = /^\s*(\d*)\s*[dD]\s*(\d+)\s*$/.exec(notation);
  if (!m) throw new SyntaxError(`Invalid dice notation "${notation}" (expected e.g. "2d6")`);
  const count = m[1] ? Number(m[1]) : 1;
  const sides = Number(m[2]);
  validateOp('d', [sides, count]);
  return [sides, count];
}
