import 'server-only';
import { q } from './db';
import { publicKeyHex } from './signing';

export const ROUND_SECONDS = 60;
export const roundTime = (round: number) => new Date(round * ROUND_SECONDS * 1000);
/** First beacon round at or after the given time. */
export const roundAtOrAfter = (d: Date) => Math.ceil(d.getTime() / 1000 / ROUND_SECONDS);

export interface BeaconRound {
  round: number;
  time: string;
  output: string;
  chainValue: string;
  chainId: number;
  chainIndex: number;
  drandRound: number | null;
  drandRandomness: string | null;
  signature: string;
}

type Row = {
  round: string;
  time: Date;
  output: string;
  chain_value: string;
  chain_id: number;
  chain_index: number;
  drand_round: string | null;
  drand_randomness: string | null;
  signature: string;
};

const toDto = (r: Row): BeaconRound => ({
  round: Number(r.round),
  time: r.time.toISOString(),
  output: r.output,
  chainValue: r.chain_value,
  chainId: r.chain_id,
  chainIndex: r.chain_index,
  drandRound: r.drand_round === null ? null : Number(r.drand_round),
  drandRandomness: r.drand_randomness,
  signature: r.signature,
});

const COLS = 'round, time, output, chain_value, chain_id, chain_index, drand_round, drand_randomness, signature';

export async function getRound(round: number | 'latest'): Promise<BeaconRound | null> {
  const rows =
    round === 'latest'
      ? await q<Row>(`SELECT ${COLS} FROM beacon_rounds ORDER BY round DESC LIMIT 1`)
      : await q<Row>(`SELECT ${COLS} FROM beacon_rounds WHERE round = $1`, [round]);
  return rows[0] ? toDto(rows[0]) : null;
}

export async function listRounds(before: number | null, limit = 20): Promise<BeaconRound[]> {
  const rows = before
    ? await q<Row>(`SELECT ${COLS} FROM beacon_rounds WHERE round < $1 ORDER BY round DESC LIMIT $2`, [before, limit])
    : await q<Row>(`SELECT ${COLS} FROM beacon_rounds ORDER BY round DESC LIMIT $1`, [limit]);
  return rows.map(toDto);
}

export interface BeaconChain {
  id: number;
  anchor: string;
  length: number;
  startRound: number;
  endRound: number;
  /** when the chain (and its anchor) was created; a round is fixed in advance only if this is before the round is due */
  announcedAt: string;
}

export async function beaconChains(): Promise<BeaconChain[]> {
  const chains = await q<{ id: number; anchor: string; length: number; start_round: string; created_at: Date }>(
    'SELECT id, anchor, length, start_round, created_at FROM beacon_chains ORDER BY id',
  );
  return chains.map((c) => ({
    id: c.id,
    anchor: c.anchor,
    length: c.length,
    startRound: Number(c.start_round),
    endRound: Number(c.start_round) + c.length - 1,
    announcedAt: c.created_at.toISOString(),
  }));
}

export async function beaconInfo() {
  const chains = await beaconChains();
  return {
    roundSeconds: ROUND_SECONDS,
    publicKey: await publicKeyHex(),
    signatureScheme: 'Ed25519 over UTF-8 "fairdice-beacon-v1|<round>|<output>"',
    outputFormula: 'SHA-256("fairdice-beacon-v1|<round>|<chainValue>|<drandRandomness>")',
    chainRule: 'SHA-256(chainValue[r]) == chainValue[r-1]; SHA-256(chainValue[startRound]) == anchor',
    chainPolicy:
      'Each chain is announced (its anchor listed here) about a week before its first round and chains never overlap. A round counts as fixed in advance only if its chain was announced before the round was due and no earlier-announced chain covers it.',
    drandPolicy: 'Rounds are never published without drand. Rounds from before v1.1 may contain drandRandomness null ("none" in the formula); do not rely on those.',
    drand: { chainHash: '8990e7a9aaed2ffed73dbd7092123d6f289930540d7651336225dc172e51b2ce', genesis: 1595431050, period: 30, api: 'https://api.drand.sh/public/<round>' },
    chains,
  };
}

/** Checks that a round's chain was fixed before the round was due (see chainPolicy). */
export function chainStatus(round: number, chainId: number, chains: BeaconChain[]): 'ok' | 'late' | 'overlap' | 'unknown' {
  const covering = chains.filter((c) => c.startRound <= round && c.endRound >= round);
  const own = covering.find((c) => c.id === chainId);
  if (!own) return 'unknown';
  if (covering.some((c) => c.id < chainId)) return 'overlap';
  return new Date(own.announcedAt).getTime() < roundTime(round).getTime() ? 'ok' : 'late';
}
