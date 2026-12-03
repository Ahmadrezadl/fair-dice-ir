import 'server-only';
import type { PoolClient } from 'pg';
import { randomBytes } from 'node:crypto';
import {
  appendToLog,
  commitmentOf,
  computeDraw,
  encodeToken,
  validateOp,
  type LogEntry,
  type OpCode,
  type OpParams,
} from 'fairdice';
import { db, q } from './db';
import { shortId } from './ids';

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

async function newEpoch(c: PoolClient | null, roomId: string, epoch: number) {
  const seed = randomBytes(32).toString('hex');
  const sql = 'INSERT INTO room_epochs (room_id, epoch, server_seed, commitment, client_seed) VALUES ($1, $2, $3, $4, $5)';
  const params = [roomId, epoch, seed, commitmentOf(seed), `room:${roomId}:${epoch}`];
  if (c) await c.query(sql, params);
  else await q(sql, params);
}

export async function createRoom(name: unknown, preset: unknown) {
  const id = shortId(7);
  const p = typeof preset === 'string' && ROOM_PRESETS[preset] ? preset : 'backgammon';
  await q('INSERT INTO rooms (id, name, preset) VALUES ($1, $2, $3)', [id, cleanName(name, 'Dice room'), p]);
  await newEpoch(null, id, 1);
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
  const epochs = await q<{ epoch: number; commitment: string; client_seed: string; next_nonce: number; started_at: Date; revealed_at: Date | null; token: string | null }>(
    'SELECT epoch, commitment, client_seed, next_nonce, started_at, revealed_at, token FROM room_epochs WHERE room_id = $1 ORDER BY epoch',
    [id],
  );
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
      clientSeed: e.client_seed,
      nextNonce: e.next_nonce,
      startedAt: e.started_at.toISOString(),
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
    const ep = (await c.query('SELECT * FROM room_epochs WHERE room_id = $1 AND epoch = $2', [id, room.epoch])).rows[0];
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
    const ep = (await c.query('SELECT * FROM room_epochs WHERE room_id = $1 AND epoch = $2', [id, room.epoch])).rows[0];
    const token = encodeToken({
      v: 1,
      s: ep.server_seed,
      c: ep.client_seed,
      n: 0,
      o: ep.log,
      g: `Room: ${room.name}`.slice(0, 80),
      m: { room: id, seed: room.epoch },
      t: Math.floor(new Date(ep.started_at).getTime() / 1000),
    });
    await c.query('UPDATE room_epochs SET revealed_at = now(), token = $3 WHERE room_id = $1 AND epoch = $2', [id, room.epoch, token]);
    await c.query('UPDATE rooms SET epoch = epoch + 1, last_active_at = now() WHERE id = $1', [id]);
    await newEpoch(c, id, room.epoch + 1);
    const ev = (
      await c.query(
        `INSERT INTO room_events (room_id, epoch, kind, actor, result) VALUES ($1, $2, 'reveal', $3, $4) RETURNING *`,
        [id, room.epoch, cleanName(actor, 'Player'), JSON.stringify({ token, rolls: ep.next_nonce })],
      )
    ).rows[0];
    return { event: toEvent(ev), token };
  });
}
