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
  assert.equal(fd.clientSeed, 'a-seed|b-seed');
  fd.dice();
  assert.throws(() => fd.setClientSeed('late'), /before the first draw/);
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
});
