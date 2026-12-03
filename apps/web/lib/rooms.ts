import 'server-only';
import type { PoolClient } from 'pg';
import { randomBytes } from 'node:crypto';
import {
  appendToLog,
  commitmentOf,
  computeDraw,
  encodeToken,
  mixClientSeed,
  validateOp,
  type LogEntry,
  type OpCode,
  type OpParams,
} from 'fairdice-ir';
import { db, q, type Queryable } from './db';
import { shortId } from './ids';
import { registerCommitment } from './notary';
import { roundTime } from './beacon';

/** Rolls a room can make. Keys are also used by the UI. */
export const ROOM_PRESETS: Record<string, [OpCode, OpParams]> = {
  backgammon: ['d', [6, 2]],
  d6: ['d', [6, 1]],
  yatzy: ['d', [6, 5]],
  d4: ['d', [4, 1]],
  d8: ['d', [8, 1]],
  d10: ['d', [10, 1]],
  d12: ['d', [12, 1]],
  d20: ['d', [20, 1]],
  d100: ['d', [100, 1]],
  coin: ['c', [1]],
};

export interface RollSpec {
  preset?: string;
  dice?: { sides: number; count: number };
  range?: { min: number; max: number };
  pick?: string[];
}

/** Turns a request into a validated op (+ display labels for pick). */
export function resolveSpec(spec: RollSpec): { code: OpCode; params: OpParams; labels?: string[] } | { error: string } {
  if (spec.preset && ROOM_PRESETS[spec.preset]) {
    const [code, params] = ROOM_PRESETS[spec.preset];
    return { code, params };
  }
  if (spec.dice) {
    const sides = Number(spec.dice.sides), count = Number(spec.dice.count);
    if (!Number.isInteger(sides) || sides < 2 || sides > 1000 || !Number.isInteger(count) || count < 1 || count > 20) return { error: 'Dice: 1-20 dice with 2-1000 sides' };
    return { code: 'd', params: [sides, count] };
  }
  if (spec.range) {
    const min = Number(spec.range.min), max = Number(spec.range.max);
    try {
      validateOp('i', [min, max, 1]);
    } catch {
      return { error: 'Invalid number range' };
    }
    return { code: 'i', params: [min, max, 1] };
  }
  if (Array.isArray(spec.pick)) {
    const labels = spec.pick.map((s) => String(s).trim().slice(0, 40)).filter(Boolean).slice(0, 100);
    if (labels.length < 2) return { error: 'Give at least two names' };
    return { code: 'p', params: [labels.length, 1, 0], labels };
  }
  return { error: 'Unknown roll' };
}

const cleanName = (s: unknown, fallback: string) => (typeof s === 'string' && s.trim() ? s.trim().slice(0, 32) : fallback);


type EpochRow = {
  room_id: string;
  epoch: number;
  server_seed: string;
  commitment: string;
  client_seed: string;
  log: LogEntry[];
  next_nonce: number;
  started_at: Date;
  committed_at: Date | null;
  beacon_round: string | null;
  beacon_output: string | null;
  revealed_at: Date | null;
  token: string | null;
};

/**
 * Seeds are made in advance: the server seed is generated, its commitment timestamped on the notary,
 * and the epoch then waits for the first beacon round after that timestamp. Its output is mixed into
 * the client seed (mixClientSeed([], [round, output])), so nobody - fairdice.ir included - could pick
 * a server seed with known dice. Rolls are refused until the round is published ("sealing").
 */
async function newEpoch(c: Queryable, roomId: string, epoch: number) {
  const exists = await c.query('SELECT 1 FROM room_epochs WHERE room_id = $1 AND epoch = $2', [roomId, epoch]);
  if (exists.rowCount) return;
  const seed = randomBytes(32).toString('hex');
  const commitment = commitmentOf(seed);
  const receipt = await registerCommitment(commitment, `Room ${roomId}, seed #${epoch}`, c); // same connection: no nested checkout inside a transaction
  const round = Math.floor(receipt.registered_at.getTime() / 1000 / 60) + 1;
  await c.query(
    `INSERT INTO room_epochs (room_id, epoch, server_seed, commitment, client_seed, committed_at, beacon_round)
     VALUES ($1, $2, $3, $4, '', $5, $6) ON CONFLICT DO NOTHING`,
    [roomId, epoch, seed, commitment, receipt.registered_at, round],
  );
}

/** Mixes the beacon round into the epoch once it is published. Returns the sealed row, or null while waiting. */
async function seal(c: Queryable, ep: EpochRow): Promise<EpochRow | null> {
  if (ep.beacon_round === null || ep.beacon_output) return ep; // legacy epoch (fixed client seed) or already sealed
  const b = await c.query<{ output: string }>('SELECT output FROM beacon_rounds WHERE round = $1', [ep.beacon_round]);
  if (!b.rows[0]) return null;
  const output = b.rows[0].output;
  const clientSeed = mixClientSeed([], [Number(ep.beacon_round), output]);
  await c.query('UPDATE room_epochs SET beacon_output = $3, client_seed = $4 WHERE room_id = $1 AND epoch = $2 AND beacon_output IS NULL', [ep.room_id, ep.epoch, output, clientSeed]);
  return { ...ep, beacon_output: output, client_seed: clientSeed };
}

const sealingError = (ep: EpochRow) => ({
  error: 'The new seed is being sealed with the next public beacon round. Try again in a moment.',
  sealing: true,
  readyAt: roundTime(Number(ep.beacon_round)).toISOString(),
});

export async function createRoom(name: unknown, preset: unknown) {
  const id = shortId(7);
  const p = typeof preset === 'string' && ROOM_PRESETS[preset] ? preset : 'backgammon';
  await q('INSERT INTO rooms (id, name, preset) VALUES ($1, $2, $3)', [id, cleanName(name, 'Dice room'), p]);
  await newEpoch(db(), id, 1);
  await newEpoch(db(), id, 2); // ready in advance, so a reveal rarely has to wait for the beacon
  return { id };
}

export interface RoomEvent {
  id: number;
  epoch: number;
  kind: 'roll' | 'reveal';
  actor: string;
  nonce: number | null;
  code: string | null;
  params: OpParams | null;
  result: unknown;
  labels: string[] | null;
  time: string;
}

type EventRow = {
  id: string;
  epoch: number;
  kind: 'roll' | 'reveal';
  actor: string;
  nonce: number | null;
  code: string | null;
  params: OpParams | null;
  result: unknown;
  labels: string[] | null;
  created_at: Date;
};

const toEvent = (r: EventRow): RoomEvent => ({
  id: Number(r.id),
  epoch: r.epoch,
  kind: r.kind,
  actor: r.actor,
  nonce: r.nonce,
  code: r.code,
  params: r.params,
  result: r.result,
  labels: r.labels,
  time: r.created_at.toISOString(),
});

export async function getRoom(id: string, after = 0) {
  const rooms = await q<{ id: string; name: string; preset: string; epoch: number; created_at: Date }>(
    'SELECT id, name, preset, epoch, created_at FROM rooms WHERE id = $1',
    [id],
  );
  const room = rooms[0];
  if (!room) return null;
  let epochs = await q<EpochRow>('SELECT * FROM room_epochs WHERE room_id = $1 AND epoch <= $2 ORDER BY epoch', [id, room.epoch]);
  const cur = epochs.find((e) => e.epoch === room.epoch);
  if (cur && cur.beacon_round !== null && !cur.beacon_output) {
    const sealed = await seal(db(), cur);
    if (sealed) epochs = epochs.map((e) => (e.epoch === sealed.epoch ? sealed : e));
  }
  const events = await q<EventRow>(
    after > 0
      ? 'SELECT * FROM room_events WHERE room_id = $1 AND id > $2 ORDER BY id LIMIT 300'
      : 'SELECT * FROM (SELECT * FROM room_events WHERE room_id = $1 AND id > $2 ORDER BY id DESC LIMIT 300) t ORDER BY id',
    [id, after],
  );
  return {
    id: room.id,
    name: room.name,
    preset: room.preset,
    epoch: room.epoch,
    createdAt: room.created_at.toISOString(),
    epochs: epochs.map((e) => ({
      epoch: e.epoch,
      commitment: e.commitment,
      clientSeed: e.client_seed || null,
      nextNonce: e.next_nonce,
      startedAt: e.started_at.toISOString(),
      committedAt: e.committed_at?.toISOString() ?? null,
      beaconRound: e.beacon_round === null ? null : Number(e.beacon_round),
      sealed: e.beacon_round === null || !!e.beacon_output,
      readyAt: e.beacon_round === null ? null : roundTime(Number(e.beacon_round)).toISOString(),
      revealedAt: e.revealed_at?.toISOString() ?? null,
      token: e.token,
    })),
    events: events.map(toEvent),
  };
}

async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await db().connect();
  try {
    await c.query('BEGIN');
    const r = await fn(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

export async function rollInRoom(id: string, actor: unknown, spec: RollSpec) {
  const op = resolveSpec(spec);
  if ('error' in op) return { error: op.error };
  return tx(async (c) => {
    const room = (await c.query('SELECT epoch FROM rooms WHERE id = $1 FOR UPDATE', [id])).rows[0];
    if (!room) return { error: 'Room not found' };
    const row = (await c.query<EpochRow>('SELECT * FROM room_epochs WHERE room_id = $1 AND epoch = $2', [id, room.epoch])).rows[0];
    const ep = await seal(c, row);
    if (!ep) return sealingError(row);
    if (ep.next_nonce >= 5000) return { error: 'This seed is full; reveal it to start a new one' };
    const result = computeDraw(ep.server_seed, ep.client_seed, ep.next_nonce, op.code, op.params);
    const log: LogEntry[] = ep.log;
    appendToLog(log, op.code, op.params);
    await c.query('UPDATE room_epochs SET next_nonce = next_nonce + 1, log = $3 WHERE room_id = $1 AND epoch = $2', [id, room.epoch, JSON.stringify(log)]);
    await c.query('UPDATE rooms SET last_active_at = now() WHERE id = $1', [id]);
    const ev = (
      await c.query(
        `INSERT INTO room_events (room_id, epoch, kind, actor, nonce, code, params, result, labels)
         VALUES ($1, $2, 'roll', $3, $4, $5, $6, $7, $8) RETURNING *`,
        [id, room.epoch, cleanName(actor, 'Player'), ep.next_nonce, op.code, JSON.stringify(op.params), JSON.stringify(result), op.labels ? JSON.stringify(op.labels) : null],
      )
    ).rows[0];
    return { event: toEvent(ev) };
  });
}

export async function revealRoom(id: string, actor: unknown) {
  return tx(async (c) => {
    const room = (await c.query('SELECT epoch, name FROM rooms WHERE id = $1 FOR UPDATE', [id])).rows[0];
    if (!room) return { error: 'Room not found' };
    const row = (await c.query<EpochRow>('SELECT * FROM room_epochs WHERE room_id = $1 AND epoch = $2', [id, room.epoch])).rows[0];
    const ep = await seal(c, row);
    if (!ep) return sealingError(row);
    const token = encodeToken({
      v: 1,
      s: ep.server_seed,
      c: ep.client_seed,
      n: 0,
      o: ep.log,
      g: `Room: ${room.name}`.slice(0, 80),
      m: { room: id, seed: room.epoch },
      t: Math.floor((ep.committed_at ?? ep.started_at).getTime() / 1000),
      ...(ep.beacon_round !== null ? { b: [Number(ep.beacon_round), ep.beacon_output!] as [number, string] } : {}),
    });
    await c.query('UPDATE room_epochs SET revealed_at = now(), token = $3 WHERE room_id = $1 AND epoch = $2', [id, room.epoch, token]);
    await c.query('UPDATE rooms SET epoch = epoch + 1, last_active_at = now() WHERE id = $1', [id]);
    await newEpoch(c, id, room.epoch + 1); // exists already unless the room predates v1.1
    await newEpoch(c, id, room.epoch + 2);
    const ev = (
      await c.query(
        `INSERT INTO room_events (room_id, epoch, kind, actor, result) VALUES ($1, $2, 'reveal', $3, $4) RETURNING *`,
        [id, room.epoch, cleanName(actor, 'Player'), JSON.stringify({ token, rolls: ep.next_nonce })],
      )
    ).rows[0];
    return { event: toEvent(ev), token };
  });
}
