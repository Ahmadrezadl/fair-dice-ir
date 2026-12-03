// Generates spec/test-vectors.json - the contract every FairDice implementation (JS, C#, Python, ...) must match.
import { writeFileSync } from 'node:fs';
import * as F from '../dist/index.mjs';

const seeds = [
  ['0000000000000000000000000000000000000000000000000000000000000000', 'client'],
  ['9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08', 'alice|bob'],
  ['e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'fdb:1234:' + 'ab'.repeat(32)],
  ['3a7bd3e2360a3d29eea436fcfb7e44c735d117c42d1c1835420b6b9942dd4f1b', 'سلام 🎲'],
];
const ops = [
  ['d', [6, 2]], ['d', [6, 5]], ['d', [20, 1]], ['d', [100, 3]], ['d', [7, 4]],
  ['c', [5]], ['i', [-10, 10, 4]], ['i', [0, 4294967295, 2]], ['f', [3]],
  ['s', ['std52']], ['s', ['std54']], ['s', ['dom6']], ['s', ['n:10']], ['s', ['shoe:2']],
  ['dl', ['std52', 4, 13]], ['dl', ['std36', 2, 6]],
  ['p', [49, 6, 1]], ['p', [10000000, 5, 1]], ['p', [75, 75, 1]], ['p', [3, 3, 0]],
  ['w', [[600, 300, 90, 10], 5]], ['w', [[1, 0, 1], 3]], ['r', ['eu', 3]], ['r', ['us', 3]], ['b', [40]],
];
const draws = [];
for (const [s, c] of seeds) {
  ops.forEach(([code, params], i) => {
    for (const nonce of [0, i + 1, 1000003]) {
      draws.push({ serverSeed: s, clientSeed: c, nonce, code, params, result: F.computeDraw(s, c, nonce, code, params) });
    }
  });
}
const commitments = seeds.map(([s]) => ({ serverSeed: s, commitment: F.commitmentOf(s) }));

const fd = new F.FairDice({ serverSeed: seeds[1][0], clientSeed: 'alice|bob', game: 'Backgammon', dice: '2d6', meta: { match: 'vector-1' } });
for (let i = 0; i < 10; i++) fd.roll();
fd.shuffle('std52');
fd.roll();
const rv = fd.reveal();
rv.proof.t = 1764720000; // fixed for reproducibility
const token = F.encodeToken(rv.proof);
const tokens = [{ token, proof: rv.proof, results: F.verify(token).draws.map((d) => d.result) }];

// mixed client seeds (player seeds + optional beacon round)
const beacon = [29937700, '5e'.repeat(32)];
const mixCases = [
  [['alice-seed', 'bob-seed'], null],
  [['bob-seed', 'alice-seed'], null],
  [['only-one'], null],
  [['x', 'x'], null],
  [['سلام 🎲', 'a'.repeat(256), '0'], null],
  [[], beacon],
  [['p1', 'p2', 'p3'], beacon],
];
const mix = mixCases.map(([playerSeeds, b]) => ({ playerSeeds, beacon: b, clientSeed: F.mixClientSeed(playerSeeds, b) }));

const fm = new F.FairDice({ serverSeed: seeds[2][0], game: 'Yatzy', dice: '5d6', playerSeeds: ['p1', 'p2', 'p3'], beacon });
for (let i = 0; i < 6; i++) fm.roll();
const rm = fm.reveal();
rm.proof.t = 1764720000;
const mixedToken = F.encodeToken(rm.proof);
tokens.push({ token: mixedToken, proof: rm.proof, results: F.verify(mixedToken).draws.map((d) => d.result) });

const stream = new F.ByteStream(new F.HmacSha256(F.utf8(seeds[0][0])), 'client', 0);
const streamBytes = F.toHex(new Uint8Array(Array.from({ length: 96 }, () => stream.byte())));

writeFileSync(
  new URL('../../../spec/test-vectors.json', import.meta.url),
  JSON.stringify({ protocol: 1, generatedBy: 'fairdice-js 1.1.0', stream: { serverSeed: seeds[0][0], clientSeed: 'client', nonce: 0, bytes: streamBytes }, commitments, mix, draws, tokens }, null, 1) + '\n',
);
console.log(`wrote ${draws.length} draw vectors`);
