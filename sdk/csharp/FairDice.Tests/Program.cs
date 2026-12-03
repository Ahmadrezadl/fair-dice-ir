// Verifies the C# SDK against spec/test-vectors.json (shared with the JS and Python SDKs).
using System.Text;
using System.Text.Json;
using FairDiceIR;

static void Write(Utf8JsonWriter w, object? v)
{
    switch (v)
    {
        case DealResult d:
            w.WriteStartObject();
            w.WritePropertyName("hands"); w.WriteStartArray(); foreach (var h in d.Hands) Write(w, h); w.WriteEndArray();
            w.WritePropertyName("rest"); Write(w, d.Rest);
            w.WriteEndObject(); break;
        case string s: w.WriteStringValue(s); break;
        case int i: w.WriteNumberValue(i); break;
        case long l: w.WriteNumberValue(l); break;
        case double x: w.WriteNumberValue(x); break;
        case System.Collections.IEnumerable e:
            w.WriteStartArray(); foreach (var item in e) Write(w, item); w.WriteEndArray(); break;
        default: throw new Exception("type " + v?.GetType());
    }
}

static bool Same(JsonElement a, JsonElement b)
{
    if (a.ValueKind != b.ValueKind) return false;
    switch (a.ValueKind)
    {
        case JsonValueKind.Number: return a.GetDouble() == b.GetDouble();
        case JsonValueKind.String: return a.GetString() == b.GetString();
        case JsonValueKind.Array:
            var x = a.EnumerateArray().ToList(); var y = b.EnumerateArray().ToList();
            return x.Count == y.Count && x.Zip(y).All(t => Same(t.First, t.Second));
        case JsonValueKind.Object:
            var ka = a.EnumerateObject().ToList();
            return ka.Count == b.EnumerateObject().Count() && ka.All(p => b.TryGetProperty(p.Name, out var q) && Same(p.Value, q));
        default: return true;
    }
}

static JsonElement ToElement(object result)
{
    using var ms = new MemoryStream();
    using (var w = new Utf8JsonWriter(ms)) Write(w, result);
    return JsonDocument.Parse(ms.ToArray()).RootElement.Clone();
}

var path = args.Length > 0 ? args[0] : "../../../spec/test-vectors.json";
var vec = JsonDocument.Parse(File.ReadAllText(path)).RootElement;
int ok = 0, fail = 0;

var st = vec.GetProperty("stream");
using (var mac = new System.Security.Cryptography.HMACSHA256(Encoding.UTF8.GetBytes(st.GetProperty("serverSeed").GetString()!)))
{
    var bs = new ByteStream(mac, st.GetProperty("clientSeed").GetString()!, st.GetProperty("nonce").GetInt64());
    var sb = new StringBuilder();
    for (int i = 0; i < 96; i++) sb.Append(bs.Byte().ToString("x2"));
    if (sb.ToString() == st.GetProperty("bytes").GetString()) ok++; else { fail++; Console.WriteLine("stream bytes mismatch"); }
}
foreach (var c in vec.GetProperty("commitments").EnumerateArray())
    if (FairDiceProtocol.CommitmentOf(c.GetProperty("serverSeed").GetString()!) == c.GetProperty("commitment").GetString()) ok++; else { fail++; Console.WriteLine("commitment mismatch"); }

foreach (var c in vec.GetProperty("draws").EnumerateArray())
{
    var p = c.GetProperty("params").EnumerateArray().Select(x => (object)x.Clone()).ToArray();
    var code = c.GetProperty("code").GetString()!;
    var got = FairDiceProtocol.ComputeDraw(c.GetProperty("serverSeed").GetString()!, c.GetProperty("clientSeed").GetString()!, c.GetProperty("nonce").GetInt64(), code, p);
    if (Same(ToElement(got), c.GetProperty("result"))) ok++;
    else { fail++; Console.WriteLine($"MISMATCH {code} {c.GetProperty("params")} nonce {c.GetProperty("nonce")}"); }
}

foreach (var t in vec.GetProperty("tokens").EnumerateArray())
{
    var v = FairDiceProtocol.Verify(t.GetProperty("token").GetString()!);
    var results = t.GetProperty("results").EnumerateArray().ToList();
    bool same = v.Draws.Count == results.Count && v.Draws.Zip(results).All(z => Same(ToElement(z.First.Result), z.Second));
    if (same) ok++; else { fail++; Console.WriteLine("token replay mismatch"); }
}

// session round-trip
var fd = FairDice.Backgammon();
var rolls = Enumerable.Range(0, 30).Select(_ => fd.Roll()).ToList();
fd.Shuffle();
var saved = fd.StateJson();
var restored = FairDice.Restore(saved, "2d6");
if (restored.Count == 31 && fd.Roll().SequenceEqual(restored.Roll())) ok++; else { fail++; Console.WriteLine("restore mismatch"); }
var url = restored.Url();
var ver = FairDiceProtocol.Verify(url, restored.Commitment);
if (ver.CommitmentMatches == true && ver.Draws.Count == 32 && rolls.Select((r, i) => ((int[])ver.Draws[i].Result).SequenceEqual(r)).All(b => b)) ok++;
else { fail++; Console.WriteLine("url verify mismatch"); }

Console.WriteLine($"csharp: {ok} ok, {fail} failed");
return fail == 0 ? 0 : 1;
