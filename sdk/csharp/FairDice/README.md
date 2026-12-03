# FairDice

Provably fair, seed-based dice, cards and lottery draws for .NET game servers and Unity clients.
Works offline, needs no API calls during a game, and every match can be verified by anyone at
[fairdice.ir](https://fairdice.ir). Results are identical to the JavaScript and Python SDKs.

Targets .NET Standard 2.0 (Unity, .NET Framework 4.6.1+) and .NET 8.

```sh
dotnet add package FairDice
```

## Server

```csharp
using FairDiceIR;

var fd = FairDice.Backgammon();                // two six-sided dice per roll
SendToApps(new { fairdice = fd.Commitment });  // at match start; the app does not display it
fd.AddPlayerSeed(seedFromAlicesApp);           // each app answers with FairDicePlayer.Join()
fd.AddPlayerSeed(seedFromBobsApp);

int[] roll = fd.Roll();                        // [3, 5] - computed locally
// ... play the match ...

string proof = fd.Url();                       // https://fairdice.ir/v/<token> - send to the apps
```

Other draws: `Dice(sides, count)`, `Coin()`, `Int(min, max)`, `Float()`, `Shuffle("std52")`,
`Deal("std52", 4, 13)`, `Lotto(6, 49)`, `Sample(n, k)`, `Pick(list)`, `Weighted(weights)`, `Bytes(32)`.
Persist a running match with `StateJson()` and continue with `FairDice.Restore(json)`.

## Player app (e.g. Unity)

```csharp
var me = new FairDicePlayer();
SendToServer(me.Join(commitmentFromServer));  // answer the match-start message with your seed
me.Saw(roll);                                 // optional: every result the game showed

var check = me.Check(proofUrl, complete: true); // after the match, fully offline
ShowBadge(check.Ok ? "Fair dice, verified" : "Could not verify", check.Url);
```

`Check` confirms the server kept the seed it locked before the match, that this player's seed was
mixed into the dice, and (with `Saw`) that the game showed exactly the results in the proof. The
player never has to look at a hash.

## No player apps?

For scheduled events and tournaments, `await fd.UseBeaconAsync()` mixes in the first
[fairdice.ir beacon](https://fairdice.ir/beacon) round published after the seed was timestamped
(waits up to a minute).

Docs: <https://fairdice.ir/docs> · Source: <https://github.com/Ahmadrezadl/fair-dice-ir>
