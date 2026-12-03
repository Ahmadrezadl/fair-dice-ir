import 'server-only';
import { q } from './db';
import { shortId } from './ids';
import { getRound, roundAtOrAfter, roundTime } from './beacon';
import {
  MAX_ENTRIES,
  MAX_ENTRY_LEN,
  computePicks,
  hashEntries,
  hashRange,
  normalizeEntries,
  sortEntries,
  type DrawMode,
  type DrawSpec,
} from './drawlogic';

export interface DrawDTO extends DrawSpec {
  description: string | null;
  organizer: string | null;
  beaconRound: number;
  drawAt: string;
  createdAt: string;
  listed: boolean;
  status: 'scheduled' | 'completed';
  /** picks: list indices (0-based) or ticket numbers; null until completed */
  picks: number[] | null;
  beaconOutput: string | null;
  completedAt: string | null;
  entries?: string[];
}

type Row = {
  id: string;
  title: string;
  description: string | null;
  organizer: string | null;
  mode: DrawMode;
  pick: number;
  entries?: string[] | null;
  range_start: string | null;
  range_end: string | null;
  entry_count: string;
  entries_hash: string;
  version: number;
  beacon_round: string;
  draw_at: Date;
  listed: boolean;
  created_at: Date;
  result: { picks: number[]; output: string } | null;
  completed_at: Date | null;
};

function toDto(r: Row, withEntries: boolean): DrawDTO {
  const d: DrawDTO = {
    id: r.id,
    title: r.title,
    description: r.description,
    organizer: r.organizer,
    mode: r.mode,
    pick: r.pick,
    entryCount: Number(r.entry_count),
    rangeStart: r.range_start === null ? null : Number(r.range_start),
    rangeEnd: r.range_end === null ? null : Number(r.range_end),
    entriesHash: r.entries_hash,
    version: r.version === 2 ? 2 : 1,
    beaconRound: Number(r.beacon_round),
    drawAt: r.draw_at.toISOString(),
    createdAt: r.created_at.toISOString(),
    listed: r.listed,
    status: r.result ? 'completed' : 'scheduled',
    picks: r.result?.picks ?? null,
    beaconOutput: r.result?.output ?? null,
    completedAt: r.completed_at?.toISOString() ?? null,
  };
  if (withEntries && r.entries) d.entries = r.entries;
  return d;
}

/** Completes the draw if its beacon round has been published. */
async function complete(r: Row): Promise<Row> {
  if (r.result) return r;
  const round = await getRound(Number(r.beacon_round));
  if (!round) return r;
  const picks = computePicks(toDto(r, false), round.output);
  const result = { picks, output: round.output };
  const rows = await q<Row>(
    'UPDATE draws SET result = $2, completed_at = now() WHERE id = $1 AND result IS NULL RETURNING *',
    [r.id, JSON.stringify(result)],
  );
  return rows[0] ?? { ...r, result, completed_at: new Date() };
}

export async function getDraw(id: string, withEntries = true): Promise<DrawDTO | null> {
  const cols = withEntries ? '*' : 'id, title, description, organizer, mode, pick, range_start, range_end, entry_count, entries_hash, version, beacon_round, draw_at, listed, created_at, result, completed_at';
  const rows = await q<Row>(`SELECT ${cols} FROM draws WHERE id = $1`, [id]);
  if (!rows[0]) return null;
  const r = await complete(rows[0]);
  if (withEntries && !r.entries && rows[0].entries) r.entries = rows[0].entries;
  return toDto(r, withEntries);
}

export async function listDraws(limit = 24): Promise<DrawDTO[]> {
  const rows = await q<Row>(
    'SELECT id, title, description, organizer, mode, pick, range_start, range_end, entry_count, entries_hash, version, beacon_round, draw_at, listed, created_at, result, completed_at FROM draws WHERE listed ORDER BY created_at DESC LIMIT $1',
    [limit],
  );
  const out: DrawDTO[] = [];
  for (const r of rows) out.push(toDto(await complete(r), false));
  return out;
}

export interface CreateDrawInput {
  title?: unknown;
  description?: unknown;
  organizer?: unknown;
  mode?: unknown;
  pick?: unknown;
  entries?: unknown;
  rangeStart?: unknown;
  rangeEnd?: unknown;
  drawAt?: unknown;
  listed?: unknown;
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export async function createDraw(input: CreateDrawInput): Promise<{ draw?: DrawDTO; error?: string }> {
  const title = str(input.title, 120);
  if (title.length < 2) return { error: 'Title is required' };
  const mode = input.mode as DrawMode;
  if (!['winners', 'order', 'groups'].includes(mode)) return { error: 'mode must be winners, order or groups' };

  let entries: string[] | null = null;
  let rangeStart: number | null = null;
  let rangeEnd: number | null = null;
  let count: number;
  let entriesHash: string;
  if (typeof input.entries === 'string' || Array.isArray(input.entries)) {
    // Sorted, so the order of the list cannot be used to steer the result (draw version 2).
    entries = sortEntries(Array.isArray(input.entries) ? normalizeEntries(input.entries.map(String).join('\n')) : normalizeEntries(input.entries));
    if (entries.length < 1) return { error: 'Add at least one entry' };
    if (entries.length > MAX_ENTRIES) return { error: `At most ${MAX_ENTRIES} entries` };
    if (entries.some((e) => e.length > MAX_ENTRY_LEN)) return { error: `Each entry must be at most ${MAX_ENTRY_LEN} characters` };
    count = entries.length;
    entriesHash = hashEntries(entries, 2);
  } else {
    rangeStart = Number(input.rangeStart);
    rangeEnd = Number(input.rangeEnd);
    if (!Number.isSafeInteger(rangeStart) || !Number.isSafeInteger(rangeEnd) || rangeStart < 0 || rangeEnd > 1e15 || rangeEnd < rangeStart) return { error: 'Invalid ticket range' };
    count = rangeEnd - rangeStart + 1;
    if (count > 4294967296) return { error: 'A range can hold at most 2^32 tickets' };
    entriesHash = hashRange(rangeStart, rangeEnd);
  }

  let pick = Number(input.pick ?? 0);
  if (mode === 'winners') {
    if (!Number.isSafeInteger(pick) || pick < 1 || pick > Math.min(count, 10000)) return { error: 'Number of winners must be between 1 and the number of entries (max 10,000)' };
  } else if (mode === 'groups') {
    if (!Number.isSafeInteger(pick) || pick < 2 || pick > Math.min(count, 1000)) return { error: 'Number of groups must be between 2 and the number of entries' };
    if (count > MAX_ENTRIES) return { error: `Groups support at most ${MAX_ENTRIES} entries` };
  } else {
    pick = 0;
    if (count > MAX_ENTRIES) return { error: `Random order supports at most ${MAX_ENTRIES} entries` };
  }

  const now = new Date();
  let drawAt = input.drawAt ? new Date(String(input.drawAt)) : now;
  if (isNaN(drawAt.getTime())) return { error: 'Invalid draw time' };
  if (drawAt.getTime() > now.getTime() + 366 * 86400_000) return { error: 'Draw time must be within a year' };
  // The beacon round must be strictly in the future, so nobody (us included) knows it yet.
  const minRound = Math.floor(now.getTime() / 1000 / 60) + 1;
  const beaconRound = Math.max(minRound, roundAtOrAfter(drawAt));
  drawAt = roundTime(beaconRound);

  const id = shortId(8);
  await q(
    `INSERT INTO draws (id, title, description, organizer, mode, pick, entries, range_start, range_end, entry_count, entries_hash, beacon_round, draw_at, listed, version)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,2)`,
    [
      id,
      title,
      str(input.description, 2000) || null,
      str(input.organizer, 80) || null,
      mode,
      pick,
      entries ? JSON.stringify(entries) : null,
      rangeStart,
      rangeEnd,
      count,
      entriesHash,
      beaconRound,
      drawAt,
      input.listed !== false,
    ],
  );
  return { draw: (await getDraw(id, false)) ?? undefined };
}
