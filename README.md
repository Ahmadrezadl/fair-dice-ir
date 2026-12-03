# fairdice.ir

Provably fair, seed-based randomness for online games and lotteries. Free for every service.

Your game server rolls dice, shuffles cards and draws winners **locally** with the FairDice SDK: no API
calls, no latency, works offline. At match start it sends the players' apps a commitment (a SHA-256 of a
secret seed) and each app answers with a seed of its own, so neither side can steer the dice. After the
match it hands out one link, `https://fairdice.ir/v/<token>`; the apps check it automatically and show a
"verified" badge, and anyone can open it to replay every draw in their browser.

```sh
npm install fairdice-ir        # pip install fairdice · dotnet add package FairDice
```

```js
// game server
import { FairDice } from 'fairdice-ir';

const fd = FairDice.backgammon();          // two six-sided dice per roll
broadcast({ fairdice: fd.commitment });    // 1. lock the seed; the apps keep the fingerprint
fd.addPlayerSeed(seedFromAlice);           // 2. each app answers with FairDicePlayer.join()
fd.addPlayerSeed(seedFromBob);

fd.roll(); // [3, 5]                         3. roll as often as the game needs
fd.roll(); // [6, 6]

broadcast({ proof: fd.url() });            // 4. after the match: https://fairdice.ir/v/eyJ2Ijox...
```

```js
// player app
import { FairDicePlayer } from 'fairdice-ir';

const me = new FairDicePlayer();
on('match-start', ({ fairdice }) => send('seed', me.join(fairdice)));
on('match-end', ({ proof }) => showBadge(me.check(proof).ok));
```

The token only stores the seed, the client seed, the starting nonce and a run-length log of what was
drawn (`[["d",[6,2],57]]` = "57 rolls of 2d6"), so a whole match fits in a short link and the verifier
recomputes every value itself.

## What's in the box

| Service | What it does |
|---|---|
| **SDK** (JavaScript/TypeScript, Python, C#) | Dice in any notation, coins, ranged ints, floats, card shuffles and deals (52/54/36/32 decks, multi-deck shoes, dominoes), lottery picks, weighted loot tables, roulette, raw bytes. Zero dependencies, identical output in all three languages (checked against [`spec/test-vectors.json`](spec/test-vectors.json)). |
| **Proof pages** `/v/<token>` | Verifies the commitment, replays every draw, shows statistics. Fully client-side; also embeddable (`/embed/v/<token>`) and available as JSON (`POST /api/verify`). |
| **Commitment notary** `/c/<hash>` | Register a commitment before the game; fairdice.ir signs a timestamp so the operator can't claim a different seed later. |
| **Public beacon** `/beacon` | One signed random value per minute from a hash chain announced a week ahead, mixed with [drand](https://drand.love) (League of Entropy); never published without drand. `fd.useBeacon()` mixes the next round into a match when there are no player apps. |
| **Lottery draws** `/draws` | Publish a list of entries (or a ticket range) and a future draw time; winners come from the beacon round at that time and do not depend on the draw id or list order. Anyone can recompute the result from the published entries hash. |
| **Live rooms** `/rooms` | Shared dice tables for in-person or streamed games: each seed is timestamped, then sealed with the next beacon round, every roll is logged, anyone can reveal and start a new seed. |
| **Web roller** `/roll` | Roll, shuffle or draw in the browser and share a proof link. No account needed. |

Full documentation: <https://fairdice.ir/docs> · How it works: <https://fairdice.ir/how-it-works>

## How a draw is computed

```
bytes   = HMAC-SHA256(key = serverSeed, msg = clientSeed + ":" + nonce + ":" + block), block = 0, 1, 2 ...
int(n)  = rejection sampling on big-endian uint32 (unbiased)
shuffle = forward Fisher-Yates
nonce   = increments by one per draw
commit  = SHA-256(serverSeed as lowercase hex text)
token   = base64url(JSON { v: 1, s: serverSeed, c: clientSeed, n: firstNonce, o: [[op, params, times], ...],
                       p?: playerSeeds, b?: [beaconRound, beaconOutput] })
mixed   = with p or b: c = "mix:" + SHA-256("fairdice-mix-v1|" + sorted SHA-256(p[i]) joined by "," + "|" + (b ? round + ":" + output : ""))
```

The complete protocol, op codes and deck formats are in the [docs](https://fairdice.ir/docs#protocol).

## Other languages

```python
from fairdice import FairDice        # pip install fairdice (sdk/python, standard library only)
fd = FairDice(dice="5d6", game="Yatzy")
fd.add_player_seed(seed_from_app)
fd.roll()      # [2, 2, 5, 6, 1]
fd.url()
```

```csharp
using FairDiceIR;                    // dotnet add package FairDice (.NET Standard 2.0 / Unity, .NET 8)
var fd = FairDice.Backgammon();
fd.AddPlayerSeed(seedFromApp);
int[] roll = fd.Roll();
string link = fd.Url();
```

Single-file downloads are also served from the site: `https://fairdice.ir/sdk/fairdice.py`,
`/sdk/FairDice.cs`, `/sdk/fairdice.mjs`, `/sdk/fairdice.global.js` (browser global `FairDiceSDK`),
`/sdk/fairdice-latest.tgz`.

## Repository layout

```
packages/fairdice/   TypeScript SDK (npm package "fairdice-ir"), tests
sdk/python/          Python SDK (PyPI "fairdice") + vector tests
sdk/csharp/          C# SDK (NuGet "FairDice") + vector tests
spec/                Shared test vectors (generated by `npm run vectors`)
apps/web/            Next.js site + API, beacon worker, Postgres schema
tools/               Art pipeline (Codex-generated art -> optimized WebP)
deploy/              Server deploy script, nginx config, setup notes
```

## Development

Requires Node 22.9+ and, for the beacon, draws, rooms and notary, PostgreSQL.

```sh
npm install
npm run test:sdk                # SDK unit tests + vectors
npm run test:python             # Python SDK against the same vectors
cp apps/web/.env.example apps/web/.env.local   # set DATABASE_URL
npm run migrate -w @fairdice/web
npm run dev                     # http://localhost:3700
npm run worker -w @fairdice/web # beacon worker (one round per minute)
```

The dice, cards, proof pages, verifier and web roller work without a database.

## Deployment

Production runs under pm2 (`fairdice-web` on 127.0.0.1:3700 and `fairdice-beacon`) behind nginx.
After the first-time setup in [`deploy/README.md`](deploy/README.md), every update is:

```sh
bash /opt/fair-dice-ir/deploy/deploy.sh
```

## Publishing the SDKs

```sh
npm publish -w fairdice-ir                                              # npm: fairdice-ir (builds + tests first)
cd sdk/python && python -m build && python -m twine upload dist/*       # PyPI: fairdice
cd sdk/csharp/FairDice && dotnet pack -c Release -o out                 # NuGet: FairDice
dotnet nuget push out/FairDice.*.nupkg -k $NUGET_API_KEY -s https://api.nuget.org/v3/index.json
```

Bump the version in `packages/fairdice/package.json`, `sdk/python/pyproject.toml` and
`sdk/csharp/FairDice/FairDice.csproj` together; all three must pass `spec/test-vectors.json`.

## License

MIT
