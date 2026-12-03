// fairdice.ir randomness beacon worker (runs under pm2 as "fairdice-beacon").
//
// Round r is due at unix time r*60. Its value is
//   output_r = SHA-256("fairdice-beacon-v1|" + r + "|" + chainValue_r + "|" + drandRandomness)
// where
//   chainValue_r = H^(L - i)(secretSeed), i = r - startRound + 1, H(x) = SHA-256 hex of the hex text x
// so SHA-256(chainValue_r) == chainValue_(r-1): every value was fixed when the chain (and its anchor
// H^L(seed)) was created, and drandRandomness is the League of Entropy round published at r*60,
// which nobody can know in advance. A round is never published without drand: the worker waits.
// (Rounds published before v1.1 used "none" when drand was unreachable; verifiers flag them.)
// Each chain is created, and its anchor published, about a week before its first round, and chains
// never overlap, so the chain values cannot be chosen after a drand value is known.
// Each round is signed with Ed25519 over "fairdice-beacon-v1|" + r + "|" + output.

import pg from 'pg';
import { createHash, createPrivateKey, randomBytes, sign } from 'node:crypto';

const ROUND_SECONDS = 60;
const CHAIN_LENGTH = Number(process.env.BEACON_CHAIN_LENGTH || 525600); // one year of minutes
const CHECKPOINT = 1024;
const DRAND_GENESIS = 1595431050; // drand mainnet "default" chain (30 s period)
const DRAND_PERIOD = 30;
const DRAND_HOSTS = ['https://api.drand.sh', 'https://api2.drand.sh', 'https://api3.drand.sh', 'https://drand.cloudflare.com'];
const PRECREATE_ROUNDS = Number(process.env.BEACON_PRECREATE_ROUNDS || 7 * 24 * 60); // announce the next chain a week ahead
const MAX_BACKFILL_PER_TICK = 240;

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
const log = (...a) => console.log(new Date().toISOString(), ...a);
const sha = (s) => createHash('sha256').update(s, 'utf8').digest('hex');

let signingKey = null;
async function key() {
  if (!signingKey) {
    const { rows } = await pool.query("SELECT value FROM kv WHERE key = 'signing_key'");
    if (!rows.length) throw new Error('signing key missing - run migrate first');
    signingKey = createPrivateKey({ key: Buffer.from(rows[0].value, 'base64'), format: 'der', type: 'pkcs8' });
  }
  return signingKey;
}

// ---------------------------------------------------------------- hash chain

const checkpoints = new Map(); // chainId -> string[] (H^(k*CHECKPOINT)(seed))

function buildCheckpoints(chain) {
  const cps = [];
  let v = chain.secret_seed;
  for (let k = 0; k <= chain.length; k++) {
    if (k % CHECKPOINT === 0) cps.push(v);
    if (k < chain.length) v = sha(v);
  }
  checkpoints.set(chain.id, cps);
  return v; // H^L(seed) = anchor
}

function hashPow(chain, m) {
  let cps = checkpoints.get(chain.id);
  if (!cps) {
    buildCheckpoints(chain);
    cps = checkpoints.get(chain.id);
  }
  const base = Math.floor(m / CHECKPOINT);
  let v = cps[base];
  for (let i = base * CHECKPOINT; i < m; i++) v = sha(v);
  return v;
}

const chainValue = (chain, round) => hashPow(chain, chain.length - (round - Number(chain.start_round) + 1));

// Chains never overlap; if they ever did, the first announced one wins (verifiers use the same rule).
async function activeChain(round) {
  const { rows } = await pool.query(
    'SELECT * FROM beacon_chains WHERE start_round <= $1 AND start_round + length > $1 ORDER BY id LIMIT 1',
    [round],
  );
  return rows[0] ?? null;
}

async function createChain(startRound) {
  // Stop before the next announced chain, if there is one, so chains never overlap.
  const { rows: later } = await pool.query('SELECT min(start_round) AS s FROM beacon_chains WHERE start_round > $1', [startRound]);
  const length = later[0].s === null ? CHAIN_LENGTH : Math.min(CHAIN_LENGTH, Number(later[0].s) - startRound);
  const seed = randomBytes(32).toString('hex');
  const chain = { id: -1, secret_seed: seed, length, start_round: startRound };
  const anchor = buildCheckpoints(chain);
  const { rows } = await pool.query(
    'INSERT INTO beacon_chains (secret_seed, anchor, length, start_round) VALUES ($1, $2, $3, $4) RETURNING *',
    [seed, anchor, length, startRound],
  );
  checkpoints.set(rows[0].id, checkpoints.get(-1));
  checkpoints.delete(-1);
  const late = startRound * ROUND_SECONDS < Date.now() / 1000;
  log(`beacon: new hash chain #${rows[0].id} for rounds ${startRound}-${startRound + length - 1}, anchor ${anchor}${late ? ' (created late: its first rounds are not fixed in advance)' : ''}`);
  return rows[0];
}

/** Announce the chain after the current one well before it is needed. */
async function ensureNextChain(round) {
  const chain = await activeChain(round);
  if (!chain) return;
  const end = Number(chain.start_round) + chain.length; // first round after this chain
  if (end - round > PRECREATE_ROUNDS) return;
  if (!(await activeChain(end))) await createChain(end);
}

// ---------------------------------------------------------------- drand

const drandRoundAt = (unixSeconds) => Math.floor((unixSeconds - DRAND_GENESIS) / DRAND_PERIOD) + 1;

async function fetchDrand(dr) {
  for (const host of DRAND_HOSTS) {
    try {
      const res = await fetch(`${host}/public/${dr}`, { signal: AbortSignal.timeout(4000) });
      if (!res.ok) continue;
      const j = await res.json();
      if (j.round === dr && /^[0-9a-f]{64}$/.test(j.randomness)) return j.randomness;
    } catch {
      /* try next mirror */
    }
  }
  return null;
}

// ---------------------------------------------------------------- tick

let lastWaitLog = 0;
async function publish(round, chain) {
  const time = round * ROUND_SECONDS;
  const dr = drandRoundAt(time);
  const randomness = await fetchDrand(dr);
  if (!randomness) {
    // Never publish without drand: the output would then be known to us in advance. Retry next tick.
    if (Date.now() - lastWaitLog > 60_000 && Date.now() / 1000 - time > 30) {
      lastWaitLog = Date.now();
      log(`beacon: waiting for drand round ${dr} (beacon round ${round})`);
    }
    return false;
  }
  const cv = chainValue(chain, round);
  const output = sha(`fairdice-beacon-v1|${round}|${cv}|${randomness}`);
  const signature = sign(null, Buffer.from(`fairdice-beacon-v1|${round}|${output}`, 'utf8'), await key()).toString('hex');
  await pool.query(
    `INSERT INTO beacon_rounds (round, chain_id, chain_index, time, chain_value, drand_round, drand_randomness, output, signature)
     VALUES ($1, $2, $3, to_timestamp($4), $5, $6, $7, $8, $9) ON CONFLICT (round) DO NOTHING`,
    [round, chain.id, round - Number(chain.start_round) + 1, time, cv, dr, randomness, output, signature],
  );
  return true;
}

let busy = false;
async function tick() {
  if (busy) return;
  busy = true;
  try {
    const current = Math.floor(Date.now() / 1000 / ROUND_SECONDS);
    const { rows } = await pool.query('SELECT max(round) AS r FROM beacon_rounds');
    let next = rows[0].r === null ? current : Number(rows[0].r) + 1;
    let n = 0;
    while (next <= current && n < MAX_BACKFILL_PER_TICK) {
      let chain = await activeChain(next);
      if (!chain) chain = await createChain(next);
      const ok = await publish(next, chain);
      if (!ok) break;
      next++;
      n++;
    }
    if (n > 1) log(`beacon: published ${n} rounds (up to ${next - 1})`);
    await ensureNextChain(current);
  } catch (e) {
    log('beacon: tick failed', e.message);
  } finally {
    busy = false;
  }
}

async function cleanup() {
  try {
    const r = await pool.query("DELETE FROM rooms WHERE last_active_at < now() - interval '30 days'");
    if (r.rowCount) log(`cleanup: removed ${r.rowCount} idle rooms`);
  } catch (e) {
    log('cleanup failed', e.message);
  }
}

log(`beacon worker started (round = ${ROUND_SECONDS}s, chain length ${CHAIN_LENGTH})`);
await tick();
setInterval(tick, 5000);
setInterval(cleanup, 3600 * 1000);
cleanup();

const stop = async () => {
  log('beacon worker stopping');
  await pool.end().catch(() => {});
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
