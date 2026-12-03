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
