# fairdice

Provably fair, seed-based dice, cards and lottery draws for Python game servers and player apps.
Standard library only, works offline, and every match can be verified by anyone at
[fairdice.ir](https://fairdice.ir). Results are identical to the JavaScript (`npm install fairdice-ir`)
and .NET (`dotnet add package FairDice`) SDKs.

```sh
pip install fairdice
```

## Game server

```python
from fairdice import FairDice

fd = FairDice(dice="2d6", game="Backgammon")   # or FairDice(preset="yatzy"), ...
send_to_apps(fd.commitment)                    # match start: the apps keep it, players never see it
fd.add_player_seed(seed_from_alice)            # each app answers with FairDicePlayer.join()
fd.add_player_seed(seed_from_bob)

fd.roll()                  # [3, 5]  - computed locally, no network
fd.shuffle("std52")        # ['7H', 'KS', ...]
fd.lotto(6, 49)            # [4, 11, 23, 30, 38, 45]

send_to_apps(fd.url())     # after the match: https://fairdice.ir/v/<token>
```

The server seed is locked before any player seed arrives, so the server cannot search for a lucky seed,
and the player seeds are listed in the proof, so it cannot drop one.

## Player app

```python
from fairdice import FairDicePlayer

me = FairDicePlayer()
send_to_server(me.join(commitment_from_server))   # at match start
me.saw(roll)                                      # optional: every result the game showed
check = me.check(proof_url, complete=True)        # after the match, offline
show_badge("Fair dice, verified" if check["ok"] else "Could not verify", check["url"])
```

## No player apps?

`fd.use_beacon()` timestamps the commitment on fairdice.ir and mixes in the first
[public beacon](https://fairdice.ir/beacon) round published after it (waits up to a minute).

Persist a running match with `fd.state()` and continue with `FairDice.restore(state)`.
`verify(url_or_token)` recomputes any proof.

Docs: <https://fairdice.ir/docs> · Source: <https://github.com/Ahmadrezadl/fair-dice-ir>
