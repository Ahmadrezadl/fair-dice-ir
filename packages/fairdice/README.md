# fairdice-ir

Provably fair, seed-based dice, cards and lottery draws for game servers and player apps. Zero
dependencies, works offline, verifiable by anyone at [fairdice.ir](https://fairdice.ir). Results are
identical to the Python (`pip install fairdice`) and .NET (`dotnet add package FairDice`) SDKs.

```sh
npm install fairdice-ir
```

## Game server

```js
import { FairDice } from 'fairdice-ir';

const fd = FairDice.backgammon();           // or new FairDice({ dice: '5d6' }), FairDice.cards(), ...
broadcast({ fairdice: fd.commitment });     // match start: the apps keep it, players never see it
fd.addPlayerSeed(seedFromAlice);            // each app answers with FairDicePlayer.join()
fd.addPlayerSeed(seedFromBob);

fd.roll();                                  // [3, 5]  - computed locally, no network
fd.shuffle('std52');                        // ['7H', 'KS', ...]
fd.lotto(6, 49);                            // [4, 11, 23, 30, 38, 45]
fd.weighted([70, 25, 5]);                   // loot table index

broadcast({ proof: fd.url() });             // after the match: https://fairdice.ir/v/<token>
```

The server seed is locked (its SHA-256 sent to the apps) before any player seed arrives, so the server
cannot search for a lucky seed; the player seeds are listed in the proof, so it cannot drop one either.

## Player app

```js
import { FairDicePlayer } from 'fairdice-ir';

const me = new FairDicePlayer();
socket.on('match-start', ({ fairdice }) => socket.emit('seed', me.join(fairdice)));
socket.on('rolled', (dice) => me.saw(dice));               // optional
socket.on('match-end', ({ proof }) => {
  const check = me.check(proof, { complete: true });       // offline
  showBadge(check.ok ? 'Fair dice, verified' : 'Could not verify', check.url);
});
```

`check()` confirms the revealed seed matches the fingerprint received before the match, that this
player's seed was mixed in, and that the game showed exactly the results in the proof. The player only
sees the badge; `check.url` opens the full report.

## No player apps?

For tournaments and scheduled events, `await fd.useBeacon()` timestamps the commitment on fairdice.ir and
mixes in the first [public beacon](https://fairdice.ir/beacon) round published after it (waits up to a
minute). Other helpers: `register()` (notary timestamp), `shortUrl()` (stores the proof, returns a short
link). The core SDK never touches the network.

## More

- Methods: `roll`, `dice`, `d('3d8')`, `coin`, `coins`, `int`, `ints`, `float`, `shuffle`, `deal`,
  `shuffleArray`, `sample`, `lotto`, `pick`, `pickMany`, `weighted`, `weightedMany`, `roulette`,
  `bytes`, `draw(op, params)`.
- Persist a running match with `fd.state()` and continue with `FairDice.restore(state)`.
- `verify(urlOrToken, { expectedCommitment })` recomputes any proof for custom checks.
- Also served as browser builds: `https://fairdice.ir/sdk/fairdice.mjs`, `fairdice.global.js`.

Documentation: <https://fairdice.ir/docs> · Source: <https://github.com/Ahmadrezadl/fair-dice-ir>
