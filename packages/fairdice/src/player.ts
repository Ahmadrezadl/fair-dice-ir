import { randomBytes, toHex } from './encoding.js';
import { DEFAULT_BASE_URL, assertClientSeed, extractToken, verify, type VerifyResult } from './proof.js';
import type { OpResult } from './ops.js';

const HEX64 = /^[0-9a-f]{64}$/;

export interface PlayerCheck {
  /** every check passed */
  ok: boolean;
  /** the revealed seed matches the fingerprint received before the match */
  commitmentOk: boolean;
  /** this player's seed is one of the seeds mixed into the dice */
  seedIncluded: boolean;
  /** recorded results match the proof (null when nothing was recorded with saw()) */
  drawsOk: boolean | null;
  /** human-readable reasons when ok is false */
  problems: string[];
  /** verification link for this proof */
  url: string;
  /** full verification result (null when the proof could not be read) */
  result: VerifyResult | null;
}

export interface PlayerState {
  seed: string;
  commitment: string | null;
  seen: [number, OpResult][];
}

function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(b)) {
    const ka = Object.keys(a as object);
    const kb = Object.keys(b as object);
    return ka.length === kb.length && ka.every((k) => same((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
  }
  return false;
}

/**
 * The player's side of a FairDice match. Runs in the game app, not on the server,
 * so the player never has to look at hashes:
 *
 *   const me = new FairDicePlayer();
 *   socket.on('match-start', ({ fairdice }) => socket.emit('seed', me.join(fairdice)));
 *   socket.on('roll', (dice) => me.saw(dice));                 // optional
 *   socket.on('match-end', ({ proof }) => {
 *     const check = me.check(proof);                         // works offline
 *     showBadge(check.ok ? 'Fair dice, verified' : 'Could not verify', check.url);
 *   });
 *
 * Because the app sends its seed only after receiving the server's fingerprint,
 * the server could not have picked the seed with the dice already known.
 */
export class FairDicePlayer {
  readonly seed: string;
  readonly baseUrl: string;
  private _commitment: string | null = null;
  private _seen: [number, OpResult][] = [];

  constructor(opts: { seed?: string; baseUrl?: string } = {}) {
    this.seed = opts.seed ?? toHex(randomBytes(16));
    assertClientSeed(this.seed);
    this.baseUrl = (opts.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
  }

  /** Fingerprint received from the server, once join() was called. */
  get commitment(): string | null {
    return this._commitment;
  }

  /**
   * Call with the fingerprint (fd.commitment) the server sends at match start.
   * Returns this player's seed: send it back to the server, which mixes it in
   * with fd.addPlayerSeed(). Use one FairDicePlayer per match.
   */
  join(commitment: string): string {
    const c = String(commitment).trim().toLowerCase();
    if (!HEX64.test(c)) throw new TypeError('commitment must be 64 hex characters');
    if (this._commitment && this._commitment !== c) throw new Error('This FairDicePlayer already joined another match; create a new one per match');
    this._commitment = c;
    return this.seed;
  }

  /**
   * Optional: record a result the game showed (e.g. [3, 5] for a roll), in order.
   * Pass the draw index if the game does not show every draw to this player.
   */
  saw(result: OpResult, index?: number): void {
    const last = this._seen[this._seen.length - 1];
    const i = index ?? (last ? last[0] + 1 : 0);
    if (!Number.isSafeInteger(i) || i < 0) throw new RangeError('index must be a non-negative integer');
    this._seen.push([i, JSON.parse(JSON.stringify(result)) as OpResult]);
  }

  /**
   * Verify the proof link or token the server sent after the match. Fully offline.
   * With { complete: true } the proof must contain exactly the draws recorded with
   * saw(), which catches hidden extra draws when every draw is shown to players.
   */
  check(urlOrToken: string, opts: { complete?: boolean; maxWork?: number } = {}): PlayerCheck {
    const problems: string[] = [];
    let token = '';
    let result: VerifyResult | null = null;
    try {
      token = extractToken(urlOrToken);
      result = verify(token, { maxWork: opts.maxWork });
    } catch (e) {
      problems.push(`Not a valid proof: ${(e as Error).message}`);
    }
    const url = token ? `${this.baseUrl}/v/${token}` : '';
    if (!result) return { ok: false, commitmentOk: false, seedIncluded: false, drawsOk: null, problems, url, result };

    const commitmentOk = this._commitment !== null && result.commitment === this._commitment;
    if (this._commitment === null) problems.push('join() was never called, so there is no fingerprint to compare with');
    else if (!commitmentOk) problems.push('The revealed seed does not match the fingerprint received before the match');

    const seedIncluded = result.playerSeeds.includes(this.seed);
    if (!seedIncluded) problems.push("This player's seed was not mixed into the dice");

    let drawsOk: boolean | null = null;
    if (this._seen.length) {
      const draws = result.draws;
      drawsOk = this._seen.every(([i, r]) => i < draws.length && same(draws[i].result, r));
      if (!drawsOk) problems.push('Some results shown in the game differ from the proof');
    }
    if (opts.complete && result.count !== this._seen.length) {
      drawsOk = false;
      problems.push(`The proof has ${result.count} draws but the game showed ${this._seen.length}`);
    }
    return { ok: problems.length === 0, commitmentOk, seedIncluded, drawsOk, problems, url, result };
  }

  /** Persist across app restarts (contains no secrets of the server). */
  toJSON(): PlayerState {
    return { seed: this.seed, commitment: this._commitment, seen: this._seen.map(([i, r]) => [i, r]) };
  }

  static restore(state: PlayerState, opts: { baseUrl?: string } = {}): FairDicePlayer {
    const p = new FairDicePlayer({ seed: state.seed, baseUrl: opts.baseUrl });
    if (state.commitment) p.join(state.commitment);
    for (const [i, r] of state.seen ?? []) p.saw(r, i);
    return p;
  }
}
