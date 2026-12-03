import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import * as F from '../dist/index.mjs';

const SEED = 'a'.repeat(64);

test('sha256 matches node:crypto for many lengths', () => {
  for (let len = 0; len < 300; len++) {
    const data = randomBytes(len);
    assert.equal(F.toHex(F.sha256(data)), createHash('sha256').update(data).digest('hex'), `len ${len}`);
  }
  const big = randomBytes(100_000);
  assert.equal(F.toHex(F.sha256(big)), createHash('sha256').update(big).digest('hex'));
});

test('hmac-sha256 matches node:crypto (short and long keys)', () => {
  for (const klen of [0, 1, 32, 63, 64, 65, 200]) {
    const key = randomBytes(klen);
    for (const mlen of [0, 5, 64, 1000]) {
      const msg = randomBytes(mlen);
      assert.equal(F.toHex(F.hmacSha256(key, msg)), createHmac('sha256', key).update(msg).digest('hex'));
    }
  }
});

test('byte stream follows the spec: HMAC(serverSeed, `${client}:${nonce}:${block}`)', () => {
  const mac = new F.HmacSha256(F.utf8(SEED));
  const s = new F.ByteStream(mac, 'player', 7);
  const got = Array.from({ length: 70 }, () => s.byte());
  const expected = Buffer.concat([0, 1, 2].map((b) => createHmac('sha256', SEED).update(`player:7:${b}`).digest()));
  assert.deepEqual(got, [...expected.subarray(0, 70)]);
});

test('base64url round-trips', () => {
  for (let len = 0; len < 50; len++) {
    const b = randomBytes(len);
    assert.deepEqual([...F.fromBase64Url(F.toBase64Url(b))], [...b]);
    assert.equal(F.toBase64Url(b), b.toString('base64url'));
  }
});

test('commitment is sha256 of the hex text', () => {
  assert.equal(F.commitmentOf(SEED), createHash('sha256').update(SEED, 'utf8').digest('hex'));
});

test('dice are deterministic and in range; d6 is uniform (chi-square)', () => {
  const a = new F.FairDice({ serverSeed: SEED, clientSeed: 'x', dice: '2d6' });
  const b = new F.FairDice({ serverSeed: SEED, clientSeed: 'x', dice: '2d6' });
  const counts = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 30000; i++) {
    const r = a.roll();
    assert.deepEqual(r, b.roll());
    for (const v of r) {
      assert.ok(v >= 1 && v <= 6);
      counts[v - 1]++;
    }
  }
  const exp = 60000 / 6;
  const chi = counts.reduce((s, c) => s + (c - exp) ** 2 / exp, 0);
  assert.ok(chi < 20.5, `chi-square ${chi} too high (p < 0.001), counts ${counts}`);
});

test('different client seed or nonce changes results', () => {
  const a = new F.FairDice({ serverSeed: SEED, clientSeed: 'x' }).dice(6, 10);
  const b = new F.FairDice({ serverSeed: SEED, clientSeed: 'y' }).dice(6, 10);
  const c = new F.FairDice({ serverSeed: SEED, clientSeed: 'x', nonce: 1 }).dice(6, 10);
  assert.notDeepEqual(a, b);
  assert.notDeepEqual(a, c);
});

test('shuffle is a permutation of the deck', () => {
  const fd = new F.FairDice({ serverSeed: SEED });
  for (const deck of ['std52', 'std54', 'std36', 'std32', 'shoe:6', 'dom6', 'dom9', 'n:500']) {
    const s = fd.shuffle(deck);
    const d = F.buildDeck(deck);
    assert.equal(s.length, d.length);
    assert.deepEqual([...s].map(String).sort(), [...d].map(String).sort());
  }
});

test('deal splits a shuffled deck', () => {
  const fd = new F.FairDice({ serverSeed: SEED, clientSeed: 'deal' });
  const { hands, rest } = fd.deal('std52', 4, 13);
  assert.equal(hands.length, 4);
  for (const h of hands) assert.equal(h.length, 13);
  assert.equal(rest.length, 0);
  assert.equal(new Set(hands.flat()).size, 52);
  // deal == shuffle with the same nonce, sliced
  const sh = new F.FairDice({ serverSeed: SEED, clientSeed: 'deal' }).shuffle('std52');
  assert.deepEqual(hands.flat(), sh);
});

test('sample returns distinct values, works for huge n', () => {
  const fd = new F.FairDice({ serverSeed: SEED });
  const s = fd.sample(49, 6, 1);
  assert.equal(new Set(s).size, 6);
  for (const v of s) assert.ok(v >= 1 && v <= 49);
  const big = fd.sample(4_000_000_000, 1000, 1);
  assert.equal(new Set(big).size, 1000);
  const all = fd.sample(75, 75, 1);
  assert.deepEqual([...all].sort((x, y) => x - y), Array.from({ length: 75 }, (_, i) => i + 1));
});

test('sample positions are uniform (each of 5 items first ~20%)', () => {
  const fd = new F.FairDice({ serverSeed: SEED });
  const c = [0, 0, 0, 0, 0];
  for (let i = 0; i < 20000; i++) c[fd.sample(5, 2, 0)[1]]++;
  for (const x of c) assert.ok(Math.abs(x - 4000) < 300, String(c));
});

test('weighted respects weights', () => {
  const fd = new F.FairDice({ serverSeed: SEED });
  const r = fd.weightedMany([1, 0, 3], 8000);
  const c = [0, 0, 0];
  for (const i of r) c[i]++;
  assert.equal(c[1], 0);
  assert.ok(Math.abs(c[0] / 8000 - 0.25) < 0.03, String(c));
});

test('int/float/coin/roulette/bytes ranges', () => {
  const fd = new F.FairDice({ serverSeed: SEED });
  for (let i = 0; i < 2000; i++) {
    const v = fd.int(-5, 5);
    assert.ok(v >= -5 && v <= 5);
    const f = fd.float();
    assert.ok(f >= 0 && f < 1);
    assert.ok(['H', 'T'].includes(fd.coin()));
    const r = fd.roulette('us');
    assert.ok(r === '00' || (r >= 0 && r <= 36));
  }
  assert.match(fd.bytes(16), /^[0-9a-f]{32}$/);
  assert.equal(fd.int(0, 4294967295) >= 0, true);
});

test('pick / pickMany / shuffleArray', () => {
  const fd = new F.FairDice({ serverSeed: SEED });
  const names = ['ali', 'sara', 'reza', 'mina'];
  assert.ok(names.includes(fd.pick(names)));
  assert.equal(new Set(fd.pickMany(names, 3)).size, 3);
  assert.deepEqual([...fd.shuffleArray(names)].sort(), [...names].sort());
});

test('proof token round-trip reproduces every draw', () => {
  const fd = new F.FairDice({ game: 'Backgammon', dice: '2d6', meta: { match: 'm-42' } });
  for (let i = 0; i < 57; i++) fd.roll();
  fd.shuffle('std52');
  fd.lotto(6, 49);
  for (let i = 0; i < 3; i++) fd.roll();
  const commitment = fd.commitment;
  const { url, token, proof } = fd.reveal();
  assert.ok(url.startsWith('https://fairdice.ir/v/'));
  assert.equal(proof.o.length, 4);
  assert.deepEqual(proof.o[0], ['d', [6, 2], 57]);
  const v = F.verify(url, { expectedCommitment: commitment });
  assert.equal(v.commitmentMatches, true);
  assert.equal(v.count, 62);
  assert.deepEqual(v.draws.map((d) => d.result), fd.history.map((d) => d.result));
  assert.equal(F.verify(token).proof.g, 'Backgammon');
  assert.equal(F.verify(token, { expectedCommitment: 'ff'.repeat(32) }).commitmentMatches, false);
  assert.throws(() => fd.roll(), /revealed/);
});

test('restore() continues a persisted session identically', () => {
  const a = new F.FairDice({ serverSeed: SEED, clientSeed: 'c', dice: '5d6' });
  a.roll(); a.roll(); a.shuffle('std52');
  const saved = JSON.parse(JSON.stringify(a.state()));
  const b = F.FairDice.restore(saved, { dice: '5d6' });
  assert.equal(b.count, 3);
  assert.deepEqual(a.roll(), b.roll());
  assert.deepEqual(a.state().o, b.state().o);
});

test('client seed is locked after the first draw', () => {
  const fd = new F.FairDice();
  fd.setPlayerSeeds(['b-seed', 'a-seed']);
  assert.equal(fd.clientSeed, F.mixClientSeed(['a-seed', 'b-seed']));
  fd.dice();
  assert.throws(() => fd.setClientSeed('late'), /before the first draw/);
  assert.throws(() => fd.addPlayerSeed('late'), /before the first draw/);
});

test('mixClientSeed: spec formula, order-independent, every seed counts', () => {
  const sha = (x) => createHash('sha256').update(x, 'utf8').digest('hex');
  const seeds = ['alice-seed', 'bob-seed'];
  const hashes = seeds.map(sha).sort();
  assert.equal(F.mixClientSeed(seeds), 'mix:' + sha(`fairdice-mix-v1|${hashes.join(',')}|`));
  assert.equal(F.mixClientSeed(['bob-seed', 'alice-seed']), F.mixClientSeed(seeds));
  const b = [42, 'cd'.repeat(32)];
  assert.equal(F.mixClientSeed(seeds, b), 'mix:' + sha(`fairdice-mix-v1|${hashes.join(',')}|42:${'cd'.repeat(32)}`));
  assert.equal(F.mixClientSeed([], b), 'mix:' + sha(`fairdice-mix-v1||42:${'cd'.repeat(32)}`));
  // the old truncation attack: a 256-char seed that sorts first must not erase the others
  const long = '0'.repeat(256);
  assert.notEqual(F.mixClientSeed([long, 'honest']), F.mixClientSeed([long]));
  assert.notEqual(F.mixClientSeed(['x', 'x']), F.mixClientSeed(['x']));
  assert.throws(() => F.mixClientSeed(Array.from({ length: 65 }, (_, i) => `s${i}`)), /At most/);
  assert.throws(() => F.mixClientSeed([''])); 
  assert.throws(() => F.mixClientSeed(['a'], [1, 'zz']));
});

test('player seeds and beacon travel in the proof and are checked', () => {
  const b = [29937700, 'ef'.repeat(32)];
  const fd = new F.FairDice({ dice: '2d6', beacon: b });
  fd.addPlayerSeed('p1').addPlayerSeed('p2');
  for (let i = 0; i < 5; i++) fd.roll();
  const state = fd.state();
  assert.deepEqual(state.p, ['p1', 'p2']);
  assert.deepEqual(state.b, b);
  assert.equal(state.c, F.mixClientSeed(['p1', 'p2'], b));
  const v = F.verify(F.encodeToken(state));
  assert.deepEqual(v.playerSeeds, ['p1', 'p2']);
  assert.deepEqual(v.beacon, { round: b[0], output: b[1] });
  // restore keeps the inputs
  const r = F.FairDice.restore(state, { dice: '2d6' });
  assert.deepEqual(r.playerSeeds, ['p1', 'p2']);
  assert.deepEqual(fd.roll(), r.roll());
  // tampering with the listed seeds (to claim someone was included) is rejected
  assert.throws(() => F.validateProof({ ...state, p: ['p1', 'p3'] }), /does not match/);
  assert.throws(() => F.validateProof({ ...state, b: [b[0] + 1, b[1]] }), /does not match/);
  assert.throws(() => new F.FairDice({ clientSeed: 'other', playerSeeds: ['p1'] }), /does not match/);
  // setClientSeed drops mixed inputs
  const plain = new F.FairDice().addPlayerSeed('x').setClientSeed('raw');
  assert.equal(plain.state().p, undefined);
});

test('FairDicePlayer: silent handshake and automatic check', () => {
  const server = F.FairDice.backgammon();
  const alice = new F.FairDicePlayer();
  const bob = new F.FairDicePlayer();
  server.addPlayerSeed(alice.join(server.commitment));
  server.addPlayerSeed(bob.join(server.commitment));
  for (let i = 0; i < 20; i++) {
    const r = server.roll();
    alice.saw(r);
    bob.saw(r);
  }
  const url = server.url();
  const a = alice.check(url, { complete: true });
  assert.equal(a.ok, true, a.problems.join('; '));
  assert.equal(a.url, url);
  assert.equal(bob.check(url).ok, true);
  // persisted player state survives an app restart
  assert.equal(F.FairDicePlayer.restore(JSON.parse(JSON.stringify(alice))).check(url, { complete: true }).ok, true);
  assert.throws(() => alice.join('ab'.repeat(32)), /another match/);
  assert.throws(() => new F.FairDicePlayer().join('nope'), /64 hex/);
});

test('FairDicePlayer catches a swapped seed, a dropped seed and hidden draws', () => {
  // server swapped its seed after the handshake
  const shown = F.FairDice.backgammon();
  const real = F.FairDice.backgammon();
  const p1 = new F.FairDicePlayer();
  real.addPlayerSeed(p1.join(shown.commitment));
  real.roll();
  let c = p1.check(real.url());
  assert.equal(c.ok, false);
  assert.equal(c.commitmentOk, false);

  // server left this player's seed out
  const s2 = F.FairDice.backgammon();
  const p2 = new F.FairDicePlayer();
  p2.join(s2.commitment);
  s2.addPlayerSeed('server-made-seed');
  s2.roll();
  c = p2.check(s2.url());
  assert.equal(c.seedIncluded, false);
  assert.equal(c.ok, false);

  // server burned a hidden draw to skip a roll
  const s3 = F.FairDice.backgammon();
  const p3 = new F.FairDicePlayer();
  s3.addPlayerSeed(p3.join(s3.commitment));
  p3.saw(s3.roll());
  s3.coin(); // never shown
  p3.saw(s3.roll());
  c = p3.check(s3.url(), { complete: true });
  assert.equal(c.ok, false);
  assert.equal(c.drawsOk, false);

  // game displayed a different roll than the proof
  const s4 = F.FairDice.backgammon();
  const p4 = new F.FairDicePlayer();
  s4.addPlayerSeed(p4.join(s4.commitment));
  s4.roll();
  p4.saw([6, 6]);
  const real4 = s4.history[0].result;
  c = p4.check(s4.url());
  assert.equal(c.drawsOk, JSON.stringify(real4) === '[6,6]');

  assert.equal(new F.FairDicePlayer().check('garbage!!').ok, false);
});

test('useBeacon waits for the first round after registration', async () => {
  const realFetch = globalThis.fetch;
  const registeredAt = '2020-01-01T00:00:30.000Z';
  const target = Math.floor(Date.parse(registeredAt) / 60000) + 1;
  const output = '12'.repeat(32);
  let beaconCalls = 0;
  globalThis.fetch = async (url, init) => {
    const u = String(url);
    const reply = (status, body) => ({ ok: status < 400, status, json: async () => body });
    if (u.endsWith('/api/commitments')) {
      const { hash } = JSON.parse(init.body);
      return reply(201, { hash, label: null, registeredAt, signature: 'aa', url: '' });
    }
    if (u.endsWith(`/api/beacon/${target}`)) {
      beaconCalls++;
      return beaconCalls === 1 ? reply(404, { error: 'Round not published yet' }) : reply(200, { round: target, time: '', output, chainValue: '', drandRound: 1, drandRandomness: 'x', signature: '' });
    }
    return reply(500, { error: 'unexpected ' + u });
  };
  try {
    const fd = new F.FairDice({ dice: '2d6' }).addPlayerSeed('p');
    const b = await F.waitForBeacon(target, { pollMs: 5, timeoutMs: 2000 }).catch((e) => e);
    assert.equal(b.round, target);
    beaconCalls = 1; // next call succeeds immediately
    const got = await fd.useBeacon();
    assert.equal(got.round, target);
    assert.equal(fd.clientSeed, F.mixClientSeed(['p'], [target, output]));
    assert.deepEqual(fd.state().b, [target, output]);
    await assert.rejects(new F.FairDice().useBeacon(target - 5), /not after the commitment/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('validation rejects malformed or abusive proofs', () => {
  const bad = (p) => assert.throws(() => F.validateProof(p));
  bad({ v: 2 });
  bad({ v: 1, s: 'xyz', c: 'a', n: 0, o: [] });
  bad({ v: 1, s: SEED, c: '', n: 0, o: [] });
  bad({ v: 1, s: SEED, c: 'a', n: -1, o: [] });
  bad({ v: 1, s: SEED, c: 'a', n: 0, o: [['zz', [], 1]] });
  bad({ v: 1, s: SEED, c: 'a', n: 0, o: [['d', [1, 1], 1]] });
  bad({ v: 1, s: SEED, c: 'a', n: 0, o: [['dl', ['std52', 5, 13], 1]] });
  assert.throws(() => F.verify({ v: 1, s: SEED, c: 'a', n: 0, o: [['d', [6, 10000], 100000]] }), /too large/);
  assert.throws(() => F.decodeToken('not-a-token!!'));
});

test('beacon client seed parsing', () => {
  const out = 'ab'.repeat(32);
  assert.deepEqual(F.parseBeaconSeed(F.beaconSeed(123, out)), { round: 123, output: out });
  assert.equal(F.parseBeaconSeed('player-seed'), null);
});

test('matches the published cross-language test vectors', () => {
  const path = new URL('../../../spec/test-vectors.json', import.meta.url);
  if (!existsSync(path)) return;
  const vec = JSON.parse(readFileSync(path, 'utf8'));
  for (const c of vec.draws) {
    assert.deepEqual(F.computeDraw(c.serverSeed, c.clientSeed, c.nonce, c.code, c.params), c.result, JSON.stringify(c.params));
  }
  for (const c of vec.commitments) assert.equal(F.commitmentOf(c.serverSeed), c.commitment);
  for (const t of vec.tokens) assert.deepEqual(F.verify(t.token).draws.map((d) => d.result), t.results);
  for (const m of vec.mix ?? []) assert.equal(F.mixClientSeed(m.playerSeeds, m.beacon), m.clientSeed);
});
