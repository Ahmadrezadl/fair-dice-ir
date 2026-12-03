import { HmacSha256 } from './sha256.js';
import { utf8, toHex, randomBytes } from './encoding.js';
import { ByteStream } from './stream.js';
import {
  executeOp,
  parseDice,
  validateOp,
  type DealResult,
  type Item,
  type Op,
  type OpCode,
  type OpParams,
  type OpResult,
} from './ops.js';
import {
  DEFAULT_BASE_URL,
  appendToLog,
  assertClientSeed,
  assertServerSeed,
  beaconSeed,
  commitmentOf,
  encodeToken,
  logCount,
  validateProof,
  type Draw,
  type LogEntry,
  type Meta,
  type ProofV1,
} from './proof.js';
import { PRESETS, type PresetId } from './presets.js';
import { getBeacon, registerCommitment, shortenToken, type BeaconRound, type CommitmentReceipt } from './online.js';

export interface FairDiceOptions {
  /** 64 lowercase hex chars. Omit to generate a fresh secure seed (recommended). */
  serverSeed?: string;
  /** Player-provided entropy. Set it before the first draw. Defaults to a random value. */
  clientSeed?: string;
  /** Nonce of the first draw (default 0). */
  nonce?: number;
  /** Default op for roll() as dice notation, e.g. "2d6" for backgammon or "5d6" for Yatzy. */
  dice?: string;
  /** Default op for roll() from a preset, e.g. "backgammon", "hokm", "lotto649". */
  preset?: PresetId;
  /** Default op for roll() given explicitly. */
  op?: Op;
  /** Label shown on the verification page, e.g. "Backgammon". */
  game?: string;
  /** Small metadata shown on the verification page (match id, table...). Not verified. */
  meta?: Meta;
  /** Keep every result in memory (fd.history). Default true. */
  keepHistory?: boolean;
  /** Base URL for links. Default https://fairdice.ir */
  baseUrl?: string;
}

export interface Reveal {
  proof: ProofV1;
  token: string;
  url: string;
  commitment: string;
  count: number;
}

/**
 * A provably fair, seed-based random source for one game / match / round.
 *
 *   const fd = new FairDice({ dice: '2d6', game: 'Backgammon' });
 *   show(fd.commitment);        // tell players before the game starts
 *   fd.roll();                  // -> [3, 5]   (works offline, no API calls)
 *   ...
 *   fd.url();                   // -> https://fairdice.ir/v/<token>  (reveals the seed)
 */
export class FairDice {
  readonly serverSeed: string;
  readonly commitment: string;
  readonly firstNonce: number;
  readonly game?: string;
  readonly meta?: Meta;
  readonly baseUrl: string;
  readonly createdAt: number;
  /** All draws made so far (when keepHistory is on). */
  readonly history: Draw[] = [];

  private _clientSeed: string;
  private readonly mac: HmacSha256;
  private readonly log: LogEntry[] = [];
  private readonly defaultOp?: Op;
  private readonly keepHistory: boolean;
  private _count = 0;
  private _revealed = false;

  constructor(opts: FairDiceOptions = {}) {
    const seed = (opts.serverSeed ?? toHex(randomBytes(32))).toLowerCase();
    assertServerSeed(seed);
    const client = opts.clientSeed ?? toHex(randomBytes(8));
    assertClientSeed(client);
    const nonce = opts.nonce ?? 0;
    if (!Number.isSafeInteger(nonce) || nonce < 0) throw new TypeError('nonce must be a non-negative integer');

    this.serverSeed = seed;
    this.commitment = commitmentOf(seed);
    this._clientSeed = client;
    this.firstNonce = nonce;
    this.mac = new HmacSha256(utf8(seed));
    this.game = opts.game;
    this.meta = opts.meta;
    this.keepHistory = opts.keepHistory ?? true;
    this.baseUrl = (opts.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, '');
    this.createdAt = Math.floor(Date.now() / 1000);

    if (opts.op) this.defaultOp = opts.op;
    else if (opts.dice) this.defaultOp = ['d', parseDice(opts.dice)];
    else if (opts.preset) {
      const p = PRESETS[opts.preset];
      if (!p) throw new RangeError(`Unknown preset "${opts.preset}"`);
      this.defaultOp = p.op;
      if (!this.game) this.game = p.label;
    }
    if (this.defaultOp) validateOp(this.defaultOp[0], this.defaultOp[1]);
  }

  // ------------------------------------------------------------ presets

  static backgammon(opts: FairDiceOptions = {}): FairDice {
    return new FairDice({ game: 'Backgammon', ...opts, preset: 'backgammon' });
  }
  static yatzy(opts: FairDiceOptions = {}): FairDice {
    return new FairDice({ game: 'Yatzy', ...opts, preset: 'yatzy' });
  }
  static ludo(opts: FairDiceOptions = {}): FairDice {
    return new FairDice({ game: 'Ludo', ...opts, preset: 'ludo' });
  }
  static cards(opts: FairDiceOptions = {}): FairDice {
    return new FairDice({ game: 'Cards', ...opts, preset: 'poker' });
  }

  // ------------------------------------------------------------ state

  get clientSeed(): string {
    return this._clientSeed;
  }
  /** Number of draws made so far. */
  get count(): number {
    return this._count;
  }
  /** Nonce the next draw will use. */
  get nonce(): number {
    return this.firstNonce + this._count;
  }
  get revealed(): boolean {
    return this._revealed;
  }

  /**
   * Set the client seed (e.g. combined seeds sent by the players after they saw
   * the commitment). Only allowed before the first draw.
   */
  setClientSeed(seed: string): this {
    if (this._count > 0) throw new Error('setClientSeed() must be called before the first draw');
    assertClientSeed(seed);
    this._clientSeed = seed;
    return this;
  }

  /** Combine several players' seeds into one client seed (order-independent). */
  setPlayerSeeds(seeds: string[]): this {
    const sorted = [...seeds].map(String).sort();
    return this.setClientSeed(sorted.join('|').slice(0, 256));
  }

  // ------------------------------------------------------------ core

  /** Perform any op. All helpers below go through here. */
  draw<T extends OpResult = OpResult>(code: OpCode, params: OpParams): T {
    if (this._revealed) throw new Error('This FairDice session was revealed; start a new one for further draws');
    validateOp(code, params);
    const nonce = this.nonce;
    const result = executeOp(new ByteStream(this.mac, this._clientSeed, nonce), code, params);
    appendToLog(this.log, code, params);
    if (this.keepHistory) this.history.push({ index: this._count, nonce, code, params, result });
    this._count++;
    return result as T;
  }

  /** Perform the default op (from `dice`, `preset` or `op`). */
  roll<T extends OpResult = number[]>(): T {
    if (!this.defaultOp) throw new Error('No default op: pass { dice: "2d6" } or { preset } to the constructor, or call dice()');
    return this.draw<T>(this.defaultOp[0], this.defaultOp[1]);
  }

  /** Roll `count` dice with `sides` sides (1..sides each). */
  dice(sides = 6, count = 1): number[] {
    return this.draw<number[]>('d', [sides, count]);
  }

  /** Roll dice notation: d("2d6"), d("d20"). */
  d(notation: string): number[] {
    const [sides, count] = parseDice(notation);
    return this.dice(sides, count);
  }

  coin(): 'H' | 'T' {
    return this.draw<string[]>('c', [1])[0] as 'H' | 'T';
  }
  coins(count: number): ('H' | 'T')[] {
    return this.draw<string[]>('c', [count]) as ('H' | 'T')[];
  }

  /** Uniform integer in [min, max] (inclusive). */
  int(min: number, max: number): number {
    return this.draw<number[]>('i', [min, max, 1])[0];
  }
  ints(min: number, max: number, count: number): number[] {
    return this.draw<number[]>('i', [min, max, count]);
  }

  /** Uniform float in [0, 1). */
  float(): number {
    return this.draw<number[]>('f', [1])[0];
  }

  /** Shuffle a deck: 'std52' | 'std54' | 'std36' | 'std32' | 'shoe:N' | 'dom6' | 'dom9' | 'dom12' | 'n:N'. */
  shuffle(deck = 'std52'): Item[] {
    return this.draw<Item[]>('s', [deck]);
  }

  /** Shuffle and deal `hands` hands of `perHand` items; the remainder is returned as `rest`. */
  deal(deck: string, hands: number, perHand: number): DealResult {
    return this.draw<DealResult>('dl', [deck, hands, perHand]);
  }

  /** Shuffle your own array (records a shuffle of n:N). */
  shuffleArray<T>(items: readonly T[]): T[] {
    const order = this.draw<number[]>('s', [`n:${items.length}`]);
    return order.map((i) => items[i - 1]);
  }

  /** k distinct numbers from offset..offset+n-1 in draw order (lotto, raffles, bingo). */
  sample(n: number, k: number, offset = 1): number[] {
    return this.draw<number[]>('p', [n, k, offset]);
  }

  /** Lotto-style draw: k distinct numbers from 1..n, in the order they were drawn. */
  lotto(k: number, n: number): number[] {
    return this.sample(n, k, 1);
  }

  /** Pick one element of an array uniformly. */
  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new RangeError('pick() needs a non-empty array');
    return items[this.sample(items.length, 1, 0)[0]];
  }

  /** Pick k distinct elements of an array. */
  pickMany<T>(items: readonly T[], k: number): T[] {
    return this.sample(items.length, k, 0).map((i) => items[i]);
  }

  /** Index chosen with integer weights, e.g. weighted([60, 30, 9, 1]). */
  weighted(weights: number[]): number {
    return this.draw<number[]>('w', [weights, 1])[0];
  }
  weightedMany(weights: number[], count: number): number[] {
    return this.draw<number[]>('w', [weights, count]);
  }

  roulette(variant: 'eu' | 'us' = 'eu'): number | '00' {
    return this.draw<Item[]>('r', [variant, 1])[0] as number | '00';
  }

  /** Random bytes as hex - e.g. a fair seed for procedural map generation. */
  bytes(length = 32): string {
    return this.draw<string>('b', [length]);
  }

  // ------------------------------------------------------------ persistence & proof

  /** Serializable state (includes the secret seed!) to persist a running session. */
  state(): ProofV1 {
    const p: ProofV1 = {
      v: 1,
      s: this.serverSeed,
      c: this._clientSeed,
      n: this.firstNonce,
      o: this.log.map(([c, params, t]) => [c, params, t]),
    };
    if (this.game) p.g = this.game;
    if (this.meta) p.m = this.meta;
    p.t = this.createdAt;
    return p;
  }

  /** Resume a session from state() - e.g. after a server restart. */
  static restore(state: ProofV1, opts: Omit<FairDiceOptions, 'serverSeed' | 'clientSeed' | 'nonce' | 'game' | 'meta'> = {}): FairDice {
    const p = validateProof(state);
    const fd = new FairDice({ ...opts, serverSeed: p.s, clientSeed: p.c, nonce: p.n, game: p.g, meta: p.m, keepHistory: opts.keepHistory ?? false });
    // replay the op log to rebuild counters (results are cheap to recompute)
    for (const [code, params, times] of p.o) for (let i = 0; i < times; i++) fd.draw(code, params);
    if (p.t) (fd as { createdAt: number }).createdAt = p.t;
    return fd;
  }

  /** Reveal the seed: returns the proof, token and verification URL. Ends the session. */
  reveal(): Reveal {
    const proof = this.state();
    const token = encodeToken(proof);
    this._revealed = true;
    return { proof, token, url: `${this.baseUrl}/v/${token}`, commitment: this.commitment, count: this._count };
  }

  /** Proof token (reveals the seed). */
  token(): string {
    return this.reveal().token;
  }

  /** https://fairdice.ir/v/<token> - share it after the game (reveals the seed). */
  url(): string {
    return this.reveal().url;
  }

  /** Public pre-game link showing only the commitment - safe to share before/during the game. */
  commitUrl(): string {
    const q = this.game ? `?g=${encodeURIComponent(this.game)}` : '';
    return `${this.baseUrl}/c/${this.commitment}${q}`;
  }

  // ------------------------------------------------------------ optional online helpers

  /** Timestamp the commitment on fairdice.ir (optional; proves it existed before the game). */
  register(label?: string): Promise<CommitmentReceipt> {
    return registerCommitment(this.commitment, { label: label ?? this.game, baseUrl: this.baseUrl });
  }

  /**
   * Use the next public beacon value as the client seed. Call AFTER register():
   * the commitment is then provably older than the client seed, so the operator
   * could not have searched for a favourable server seed.
   */
  async useBeacon(round: number | 'latest' = 'latest'): Promise<BeaconRound> {
    const b = await getBeacon(round, { baseUrl: this.baseUrl });
    this.setClientSeed(beaconSeed(b.round, b.output));
    return b;
  }

  /** Reveal and store the proof on fairdice.ir for a short link like https://fairdice.ir/p/Ab3xY9. */
  async shortUrl(): Promise<string> {
    const { token } = this.reveal();
    const r = await shortenToken(token, { baseUrl: this.baseUrl });
    return r.url;
  }
}

export { logCount };
