# fairdice

Provably fair, seed-based dice, cards and lottery draws for game servers. Zero dependencies, works
offline, verifiable by anyone at [fairdice.ir](https://fairdice.ir).

```sh
npm i https://fairdice.ir/sdk/fairdice-latest.tgz
```

(The `fairdice` name on the npm registry belongs to an unrelated package; install from the URL above.)

```js
import { FairDice, verify } from 'fairdice';

const fd = FairDice.backgammon();           // or new FairDice({ dice: '5d6' }), FairDice.cards(), ...
send(players, fd.commitment);               // before the game: SHA-256 of the secret seed
fd.setPlayerSeeds(seedsFromPlayers);        // optional, before the first draw

fd.roll();                                  // [3, 5]
fd.shuffle('std52');                        // ['7H', 'KS', ...]
fd.lotto(6, 49);                            // [4, 11, 23, 30, 38, 45]
fd.weighted([70, 25, 5]);                   // loot table index

const url = fd.url();                       // after the game: https://fairdice.ir/v/<token>
const r = verify(url, { expectedCommitment }); // anyone can run this; throws on a malformed proof
r.commitmentMatches;                        // true
r.draws;                                    // every draw, recomputed
```

Long-running games can persist `fd.state()` and continue later with `FairDice.restore(state)`.

Methods: `roll`, `dice`, `d('3d8')`, `coin`, `coins`, `int`, `ints`, `float`, `shuffle`, `deal`,
`shuffleArray`, `sample`, `lotto`, `pick`, `pickMany`, `weighted`, `weightedMany`, `roulette`, `bytes`,
`draw(op, params)`.

Online helpers (optional): `register()` notarizes the commitment at fairdice.ir, `useBeacon()` uses the
public randomness beacon as the client seed, `shortUrl()` stores the proof and returns a short link.

Documentation: <https://fairdice.ir/docs> · Python and C# ports with identical output:
<https://github.com/Ahmadrezadl/fair-dice-ir>
