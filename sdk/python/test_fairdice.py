"""Checks the Python SDK against the shared cross-language vectors (spec/test-vectors.json)."""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fairdice as F  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
vec = json.load(open(os.path.join(HERE, "..", "..", "spec", "test-vectors.json"), encoding="utf-8"))


def same(a, b):
    if isinstance(a, float) or isinstance(b, float):
        return math.isclose(a, b, rel_tol=0, abs_tol=0)
    if isinstance(a, list):
        return len(a) == len(b) and all(same(x, y) for x, y in zip(a, b))
    if isinstance(a, dict):
        return a.keys() == b.keys() and all(same(a[k], b[k]) for k in a)
    return a == b


s = F.ByteStream(vec["stream"]["serverSeed"], vec["stream"]["clientSeed"], vec["stream"]["nonce"])
assert "".join(f"{s.byte():02x}" for _ in range(96)) == vec["stream"]["bytes"], "stream bytes"
for c in vec["commitments"]:
    assert F.commitment_of(c["serverSeed"]) == c["commitment"]
for i, c in enumerate(vec["draws"]):
    got = F.compute_draw(c["serverSeed"], c["clientSeed"], c["nonce"], c["code"], c["params"])
    assert same(got, c["result"]), f"draw {i} {c['code']} {c['params']}: {got} != {c['result']}"
for t in vec["tokens"]:
    v = F.verify(t["token"])
    assert same([d["result"] for d in v["draws"]], t["results"])
    assert F.encode_token(t["proof"]) == t["token"], "token encoding is byte-identical to JS"

fd = F.FairDice(dice="2d6", game="Backgammon")
rolls = [fd.roll() for _ in range(20)]
url = fd.url()
assert [d["result"] for d in F.verify(url, fd.commitment)["draws"]] == rolls
print(f"python: OK ({len(vec['draws'])} vectors)")

# mixed client seeds (player seeds + beacon), shared with JS/C#
for m in vec["mix"]:
    assert F.mix_client_seed(m["playerSeeds"], m["beacon"]) == m["clientSeed"], m
assert F.mix_client_seed(["0" * 256, "honest"]) != F.mix_client_seed(["0" * 256]), "long seed must not erase others"

# silent handshake: server + two player apps
server = F.FairDice(dice="2d6", game="Backgammon")
alice, bob = F.FairDicePlayer(), F.FairDicePlayer()
server.add_player_seed(alice.join(server.commitment)).add_player_seed(bob.join(server.commitment))
for _ in range(12):
    r = server.roll()
    alice.saw(r)
    bob.saw(r)
state = json.loads(json.dumps(server.state()))
resumed = F.FairDice.restore(state, dice="2d6")
assert resumed.player_seeds == server.player_seeds and resumed.roll() == server.roll()
alice.saw(server.history[-1]["result"])
bob.saw(server.history[-1]["result"])
proof_url = server.url()
assert alice.check(proof_url, complete=True)["ok"], alice.check(proof_url)["problems"]
assert F.FairDicePlayer.restore(json.loads(json.dumps(bob.to_dict()))).check(proof_url, complete=True)["ok"]

# the checks catch a swapped seed, a dropped seed and a hidden draw
shown, real, p1 = F.FairDice(dice="2d6"), F.FairDice(dice="2d6"), F.FairDicePlayer()
real.add_player_seed(p1.join(shown.commitment)); real.roll()
assert not p1.check(real.url())["commitment_ok"]
s2, p2 = F.FairDice(dice="2d6"), F.FairDicePlayer()
p2.join(s2.commitment); s2.add_player_seed("server-made"); s2.roll()
assert not p2.check(s2.url())["seed_included"]
s3, p3 = F.FairDice(dice="2d6"), F.FairDicePlayer()
s3.add_player_seed(p3.join(s3.commitment)); p3.saw(s3.roll()); s3.coin(); p3.saw(s3.roll())
assert p3.check(s3.url(), complete=True)["draws_ok"] is False

# tampered seed list is rejected
bad = dict(state, p=["someone-else"])
try:
    F.validate_proof(bad)
    raise AssertionError("tampered p accepted")
except ValueError:
    pass
print("python: OK (mix + player checks)")
