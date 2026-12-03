import type { Metadata } from 'next';
import Link from 'next/link';
import { getDict } from '@/lib/locale';
import { CodeTabs, Code } from '@/components/CodeTabs';
import { PageHero } from '@/components/Seal';
import { quickStart } from '@/lib/snippets';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.docs.title, description: t.docs.subtitle };
}

const NAV: [string, [string, string][]][] = [
  ['Start', [['install', 'Install'], ['quickstart', 'Quick start'], ['concepts', 'How a session works']]],
  ['SDK', [['options', 'Options'], ['methods', 'Methods'], ['player', 'Player apps'], ['ops', 'Draw types'], ['decks', 'Decks & cards'], ['persist', 'Persistence'], ['online', 'Optional online helpers']]],
  ['Recipes', [['backgammon', 'Backgammon'], ['yatzy', 'Yatzy & dice games'], ['cards', 'Hokm, poker & cards'], ['lottery', 'Lotteries & giveaways'], ['scratch', 'Scratch cards'], ['loot', 'Loot boxes'], ['mapseed', 'Map seeds'], ['client', 'Verifying in the game client']]],
  ['Reference', [['trust', 'Trust model'], ['api', 'HTTP API'], ['protocol', 'Protocol spec'], ['embed', 'Embeds']]],
];

export default async function DocsPage() {
  const { t, locale } = await getDict();
  return (
    <>
      <PageHero eyebrow="SDK · API · Protocol" title={t.docs.title} lead={t.docs.subtitle} art="/art/page-docs.webp" />
      <section className="section-tight" style={{ paddingTop: 8 }}>
        <div className="container docs-layout">
          <nav className="docs-nav" aria-label="Docs">
            {NAV.map(([grp, items]) => (
              <div key={grp} style={{ display: 'contents' }}>
                <div className="grp">{grp}</div>
                {items.map(([id, label]) => (
                  <a key={id} href={`#${id}`}>
                    {label}
                  </a>
                ))}
              </div>
            ))}
          </nav>

          <article className="doc" dir="ltr" lang="en" style={{ textAlign: 'left' }}>
            {locale === 'fa' && (
              <div className="callout turq" dir="rtl" lang="fa" style={{ textAlign: 'right', marginTop: 0 }}>
                مستندات فنی به زبان انگلیسی است تا با کد و نام توابع یکسان باشد. خلاصه: SDK را نصب کنید، پیش از بازی <code className="inline">commitment</code> را
                بی‌صدا به اپ بازیکن‌ها بفرستید (<code className="inline">FairDicePlayer</code> سید بازیکن را برمی‌گرداند)، مثل همیشه تاس بریزید و پایان بازی لینک{' '}
                <code className="inline">fd.url()</code> را بفرستید؛ اپ خودش آن را بررسی می‌کند و فقط نشان «تأیید شد» را نشان می‌دهد. برای قرعه‌کشی از صفحه{' '}
                <Link href="/draws">قرعه‌کشی</Link> یا API استفاده کنید.
              </div>
            )}

            <h2 id="install" style={{ marginTop: 0 }}>
              Install
            </h2>
            <p>
              FairDice is a tiny library you run <b>inside your own game server</b>. It never calls fairdice.ir while a game is running. Three SDKs produce
              bit-for-bit identical results, checked against the shared <a href="/sdk/test-vectors.json">test vectors</a>.
            </p>
            <CodeTabs
              snippets={[
                {
                  label: 'npm',
                  lang: 'bash',
                  code: 'npm install fairdice-ir\n# or straight from fairdice.ir: npm install https://fairdice.ir/sdk/fairdice-latest.tgz\n# or in a browser: <script type="module"> import { FairDice } from "https://fairdice.ir/sdk/fairdice.mjs" </script>',
                },
                {
                  label: '.NET / Unity',
                  lang: 'bash',
                  code: 'dotnet add package FairDice\n# .NET Standard 2.0 (Unity, .NET Framework 4.6.1+) and .NET 8, namespace FairDiceIR\n# or a single file: curl -O https://fairdice.ir/sdk/FairDice.cs',
                },
                { label: 'Python', lang: 'bash', code: 'pip install fairdice\n# or a single file, standard library only, Python 3.8+: curl -O https://fairdice.ir/sdk/fairdice.py' },
              ]}
            />
            <p className="small">
              Files: <a href="/sdk/fairdice.mjs">fairdice.mjs</a> (ESM) · <a href="/sdk/fairdice.cjs">fairdice.cjs</a> (CommonJS) ·{' '}
              <a href="/sdk/fairdice.global.js">fairdice.global.js</a> (browser global <code className="inline">FairDiceSDK</code>) · <a href="/sdk/fairdice.d.ts">fairdice.d.ts</a> ·{' '}
              <a href="/sdk/FairDice.cs">FairDice.cs</a> · <a href="/sdk/fairdice.py">fairdice.py</a>
            </p>

            <h2 id="quickstart">Quick start</h2>
            <p>
              The whole integration is three moments. At match start the server sends the commitment to the players&apos; apps, which answer with a seed of their own (players
              never see either). During the match the server rolls offline. At the end it sends the proof link, the apps check it and show a &quot;verified&quot; badge.
            </p>
            <CodeTabs snippets={quickStart} />

            <h2 id="concepts">How a session works</h2>
            <ol>
              <li>
                <b>Server seed.</b> <code className="inline">new FairDice()</code> generates 32 secure random bytes (64 hex characters). It stays secret until the end.
              </li>
              <li>
                <b>Commitment.</b> <code className="inline">fd.commitment = SHA-256(serverSeed)</code>. Send it to the players&apos; apps at match start, in the background. It locks
                the seed: a different seed would have a different hash. Players do not need to see it; <code className="inline">FairDicePlayer</code> keeps it for them.
              </li>
              <li>
                <b>Player seeds.</b> Each app answers the commitment with a random seed (<code className="inline">player.join(commitment)</code>) and the server adds it with{' '}
                <code className="inline">fd.addPlayerSeed(seed)</code>. Because the seeds arrive after the server seed is locked, the server cannot search for a lucky seed. Without
                player apps (tournaments, scheduled events) <code className="inline">await fd.useBeacon()</code> mixes in the first public beacon round after the commitment&apos;s
                timestamp instead. All of this must happen before the first draw; the SDK enforces it.
              </li>
              <li>
                <b>Draws.</b> Draw number <i>k</i> uses nonce <code className="inline">firstNonce + k</code>. Its bytes are{' '}
                <code className="inline">HMAC-SHA256(serverSeed, clientSeed:nonce:block)</code>. The SDK counts every draw and records its type in a compact log, e.g.{' '}
                <code className="inline">[[&quot;d&quot;,[6,2],57]]</code> = &quot;57 rolls of 2d6&quot;.
              </li>
              <li>
                <b>Reveal.</b> <code className="inline">fd.url()</code> packs seeds, first nonce and the log into one token:{' '}
                <code className="inline">https://fairdice.ir/v/&lt;token&gt;</code>. Anyone opening it recomputes every draw in their browser and checks the commitment. No database is
                involved: the link is the proof.
              </li>
            </ol>
            <div className="callout">
              Use a <b>new FairDice per match</b> (or per table round). Revealing a seed makes every future draw of that seed predictable, so the SDK refuses to draw after{' '}
              <code className="inline">reveal()</code>.
            </div>

            <h2 id="options">Options</h2>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Option</th>
                    <th>Type</th>
                    <th>Meaning</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['serverSeed', 'string', '64 lowercase hex chars. Omit to generate one (recommended).'],
                    ['clientSeed', 'string', '1-256 chars. Defaults to random; override with player seeds or a beacon value.'],
                    ['nonce', 'number', 'First nonce (default 0). Useful when one seed pair spans several sessions.'],
                    ['dice', 'string', 'Default op for roll() in dice notation: "2d6" backgammon, "5d6" Yatzy, "d20".'],
                    ['preset', 'string', 'Default op from a preset: backgammon, yatzy, ludo, hokm, holdem, blackjack, lotto649, bingo75, roulette, lootbox, mapseed...'],
                    ['op', '[code, params]', 'Default op given explicitly, e.g. ["dl", ["std52", 4, 13]].'],
                    ['game', 'string', 'Label shown on the verification page (max 80 chars).'],
                    ['meta', 'object', 'Up to 20 short key/values (match id, table...). Displayed but not verified.'],
                    ['keepHistory', 'boolean', 'Keep every draw in fd.history (default true).'],
                    ['baseUrl', 'string', 'Link base (default https://fairdice.ir).'],
                  ].map(([a, b, c]) => (
                    <tr key={a}>
                      <td>
                        <code className="inline">{a}</code>
                      </td>
                      <td className="mono small">{b}</td>
                      <td>{c}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h2 id="methods">Methods</h2>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>JS</th>
                    <th>C#</th>
                    <th>Python</th>
                    <th>Returns</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['roll()', 'Roll()', 'roll()', 'the default op result (e.g. [3, 5])'],
                    ['dice(sides, count)', 'Dice(sides, count)', 'dice(sides, count)', 'numbers 1..sides'],
                    ['d("3d8")', '-', '-', 'dice by notation'],
                    ['coin() / coins(n)', 'Coin()', 'coin()', '"H" or "T"'],
                    ['int(min, max) / ints(min, max, n)', 'Int(min, max)', 'int(min, max)', 'inclusive integer'],
                    ['float()', 'Float()', 'float()', '[0, 1) with 53 bits'],
                    ['shuffle(deck)', 'Shuffle(deck)', 'shuffle(deck)', 'whole deck in random order'],
                    ['deal(deck, hands, perHand)', 'Deal(deck, hands, perHand)', 'deal(deck, hands, per_hand)', '{ hands, rest }'],
                    ['sample(n, k, offset=1)', 'Sample(n, k, offset)', 'sample(n, k, offset)', 'k distinct numbers, in draw order'],
                    ['lotto(k, n)', 'Lotto(k, n)', 'lotto(k, n)', 'k distinct of 1..n'],
                    ['pick(items) / pickMany(items, k)', 'Pick(items)', 'pick(items)', 'element(s) of your array'],
                    ['shuffleArray(items)', '-', '-', 'your array, shuffled'],
                    ['weighted(weights) / weightedMany', 'Weighted(weights)', 'weighted(weights)', 'index chosen by integer weights'],
                    ['roulette("eu" | "us")', '-', 'roulette(variant)', '0-36 or "00"'],
                    ['bytes(length)', 'Bytes(length)', 'bytes(length)', 'hex string'],
                    ['draw(code, params)', 'Draw(code, params)', 'draw(code, params)', 'any op (see Draw types)'],
                    ['addPlayerSeed(s) / setPlayerSeeds([...])', 'AddPlayerSeed / SetPlayerSeeds', 'add_player_seed / set_player_seeds', 'mix in player seeds (before the first draw)'],
                    ['await useBeacon()', 'await UseBeaconAsync()', 'use_beacon()', 'mix in the next beacon round (before the first draw)'],
                    ['setClientSeed(s)', 'SetClientSeed(s)', 'set_client_seed(s)', 'plain client seed (not listed in the proof)'],
                    ['commitment, count, nonce, history', 'Commitment, Count, Nonce, History', 'commitment, count, nonce, history', 'session state'],
                    ['state() / FairDice.restore(state)', 'StateJson() / Restore(json)', 'state()', 'persist & resume (contains the secret!)'],
                    ['url() / token() / reveal()', 'Url() / Token() / Reveal()', 'url() / token() / reveal()', 'proof link; ends the session'],
                    ['commitUrl()', 'CommitUrl()', 'commit_url()', 'pre-game link that shows only the hash'],
                    ['verify(tokenOrUrl, { expectedCommitment })', 'FairDiceProtocol.Verify(token, expected)', 'verify(token, expected)', 'recomputed draws'],
                  ].map((r) => (
                    <tr key={r[0]}>
                      {r.map((c, i) => (
                        <td key={i} className={i < 3 ? 'mono small' : ''}>
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h2 id="player">Player apps (FairDicePlayer)</h2>
            <p>
              <code className="inline">FairDicePlayer</code> is the player&apos;s side of a match. It runs in the game app (browser, React Native, Unity, a desktop client), never
              on the server, and does the cryptography so the player does not have to:
            </p>
            <CodeTabs
              snippets={[
                {
                  label: 'JavaScript',
                  lang: 'js',
                  code: `import { FairDicePlayer } from 'fairdice-ir';

const me = new FairDicePlayer();
socket.on('match-start', ({ fairdice }) => socket.emit('seed', me.join(fairdice)));  // silent
socket.on('rolled', ({ dice }) => me.saw(dice));                                      // optional
socket.on('match-end', ({ proof }) => {
  const check = me.check(proof, { complete: true });   // offline, a few milliseconds
  showBadge(check.ok ? 'Fair dice, verified' : 'Could not verify', check.url);
});`,
                },
                {
                  label: 'C# / Unity',
                  lang: 'csharp',
                  code: `var me = new FairDicePlayer();
SendToServer(me.Join(commitmentFromServer));   // at match start, silent
me.Saw(roll);                                  // optional, every result the game showed
var check = me.Check(proofUrl, complete: true);
ShowBadge(check.Ok ? "Fair dice, verified" : "Could not verify", check.Url);`,
                },
                {
                  label: 'Python',
                  lang: 'python',
                  code: `me = FairDicePlayer()
send_to_server(me.join(commitment_from_server))
me.saw(roll)
check = me.check(proof_url, complete=True)
show_badge("Fair dice, verified" if check["ok"] else "Could not verify", check["url"])`,
                },
              ]}
            />
            <p>
              <code className="inline">check()</code> confirms that the revealed server seed matches the commitment received before the match, that this player&apos;s seed was
              mixed into the dice, and (with <code className="inline">saw()</code>) that the game showed exactly the results in the proof. With{' '}
              <code className="inline">complete: true</code> it also fails if the proof contains draws the game never showed. Problems come back as readable strings in{' '}
              <code className="inline">check.problems</code>. Persist a player across app restarts with <code className="inline">toJSON()</code> /{' '}
              <code className="inline">FairDicePlayer.restore()</code>; use a new one per match.
            </p>
            <div className="callout">
              The badge is the whole player experience. Link it to <code className="inline">check.url</code> so curious players (and streamers, and regulators) can open the
              full report.
            </div>

            <h2 id="ops">Draw types</h2>
            <p>Every draw is one op. The proof stores ops as run-length encoded entries <code className="inline">[code, params, times]</code>.</p>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Params</th>
                    <th>Result</th>
                    <th>Algorithm</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['d', '[sides, count]', 'number[]', 'count x (1 + int(sides))'],
                    ['c', '[count]', '("H"|"T")[]', 'int(2): 0 = H'],
                    ['i', '[min, max, count]', 'number[]', 'min + int(max - min + 1)'],
                    ['f', '[count]', 'number[]', '(uint32>>>5) * 2^26 + (uint32>>>6), / 2^53'],
                    ['s', '[deck]', 'item[]', 'forward Fisher-Yates over the deck'],
                    ['dl', '[deck, hands, perHand]', '{hands, rest}', 'shuffle, then consecutive slices'],
                    ['p', '[n, k, offset]', 'number[]', 'first k steps of forward Fisher-Yates over 0..n-1, + offset'],
                    ['w', '[weights[], count]', 'number[]', 'r = int(sum); first index whose cumulative weight > r'],
                    ['r', '["eu"|"us", count]', '(number|"00")[]', 'int(37) or int(38); 37 = "00"'],
                    ['b', '[length]', 'hex string', 'raw stream bytes'],
                  ].map((r) => (
                    <tr key={r[0]}>
                      <td>
                        <code className="inline">{r[0]}</code>
                      </td>
                      <td className="mono small">{r[1]}</td>
                      <td className="mono small">{r[2]}</td>
                      <td className="small">{r[3]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h2 id="decks">Decks & cards</h2>
            <p>The unshuffled order is part of the protocol. Cards are rank + suit: ranks A 2-9 T J Q K, suits S H D C (spades, hearts, diamonds, clubs).</p>
            <div className="table-wrap">
              <table className="table">
                <tbody>
                  {[
                    ['std52', 'A..K of S, then H, then D, then C (AS, 2S, ... KC)'],
                    ['std54', 'std52 + XR (red joker) + XB (black joker)'],
                    ['std36', 'A, 6..K of each suit (Durak)'],
                    ['std32', 'A, 7..K of each suit (Piquet, Belote, Skat)'],
                    ['shoe:N', 'N x std52 (N = 1..16), e.g. shoe:6 for blackjack'],
                    ['dom6 / dom9 / dom12', 'domino sets "a-b" with a <= b (28 / 55 / 91 tiles)'],
                    ['n:N', 'the numbers 1..N (turn order, tiles, seats, bingo)'],
                  ].map(([a, b]) => (
                    <tr key={a}>
                      <td>
                        <code className="inline">{a}</code>
                      </td>
                      <td>{b}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h2 id="persist">Persistence</h2>
            <p>
              Game servers restart. <code className="inline">fd.state()</code> returns a JSON object you can store next to the match (it contains the secret seed, keep it
              server-side). <code className="inline">FairDice.restore(state)</code> replays the log and continues with the exact same next nonce.
            </p>
            <Code
              lang="js"
              code={`await redis.set(\`match:\${id}:dice\`, JSON.stringify(fd.state()));
// ...after a restart
const fd = FairDice.restore(JSON.parse(await redis.get(\`match:\${id}:dice\`)), { dice: '2d6' });`}
            />

            <h2 id="online">Optional online helpers</h2>
            <p>Nothing here is required. They make a proof stronger or shorter.</p>
            <Code
              lang="js"
              code={`const fd = new FairDice({ dice: '2d6', game: 'Backgammon' });
await fd.register();      // timestamp the commitment on fairdice.ir (notary)
await fd.useBeacon();     // mix in the first beacon round after that timestamp (waits up to ~1 min)
// ... play ...
const link = await fd.shortUrl();   // reveal + https://fairdice.ir/p/Ab3xY9k2`}
            />
            <p>
              <code className="inline">useBeacon()</code> registers the commitment first, then waits for the next beacon round, so the verification page can prove that the
              server seed was fixed before the beacon value existed. It combines with player seeds: call it after adding them.
            </p>

            <h2 id="backgammon">Recipe: backgammon</h2>
            <Code
              lang="js"
              code={`// one FairDice per match: two dice per roll
const dice = FairDice.backgammon({ meta: { match: match.id } });
match.send('fairdice', dice.commitment);             // the apps keep it, players do not see it

// each app answers with FairDicePlayer.join(commitment)
for (const seed of await match.collect('seed')) dice.addPlayerSeed(seed);

on('roll', (player) => {
  const [a, b] = dice.roll();                         // [6, 6] = doubles, move four times
  match.broadcast('rolled', { player, a, b, n: dice.count });
});

on('gameOver', () => match.broadcast('proof', dice.url()));`}
            />
            <p>
              The opening roll (one die each) can be <code className="inline">dice.dice(6, 2)</code> too: the verify page labels every draw, so mixing ops is fine.
            </p>

            <h2 id="yatzy">Recipe: Yatzy & dice games</h2>
            <Code
              lang="js"
              code={`const fd = FairDice.yatzy();                     // roll() = five dice
let hand = fd.roll();                              // [2, 5, 5, 1, 6]
// keep the 5s, re-roll three dice
const fresh = fd.dice(6, 3);
hand = [5, 5, ...fresh];
// Ludo: FairDice.ludo().roll() -> [4]      D&D: fd.d('d20'), fd.d('3d8')`}
            />

            <h2 id="cards">Recipe: Hokm, poker & card games</h2>
            <Code
              lang="js"
              code={`const fd = new FairDice({ game: 'Hokm', preset: 'hokm' });
const { hands } = fd.roll();          // 4 hands x 13 cards: [['AS','TH',...], ...]
hands.forEach((h, seat) => send(seat, h));   // each player only sees their own hand

// next deal in the same match: just call roll() again (next nonce)
// Texas hold'em for 6 seats: fd.deal('std52', 6, 2) -> rest[0..4] are the board cards
// Blackjack: const shoe = fd.shuffle('shoe:6')`}
            />
            <div className="callout">
              The proof reveals every card, including other players&apos; hands. Publish it after the hand / match is over, never during play.
            </div>

            <h2 id="lottery">Recipe: lotteries & giveaways</h2>
            <p>
              For public draws use <Link href="/draws">Draws</Link> (UI) or <code className="inline">POST /api/draws</code>. The entry list is frozen and hashed first, and the
              winners are derived from a <Link href="/beacon">beacon</Link> round in the future:
            </p>
            <Code
              lang="bash"
              code={`curl -X POST https://fairdice.ir/api/draws -H 'content-type: application/json' -d '{
  "title": "Instagram giveaway - 3 winners",
  "organizer": "@mypage",
  "mode": "winners", "pick": 3,
  "entries": "@sara\\n@reza\\n@mina\\n@ali\\n@neda",
  "drawAt": "2026-12-24T18:00:00Z"
}'
# -> { "id": "k3Hq9xWb", "url": "https://fairdice.ir/d/k3Hq9xWb", "beaconRound": ..., "status": "scheduled" }`}
            />
            <p>
              Modes: <code className="inline">winners</code> (pick k), <code className="inline">order</code> (random order of everybody, e.g. turn order or seeding),{' '}
              <code className="inline">groups</code> (split into k groups, e.g. tournament brackets). Instead of <code className="inline">entries</code> you can send a ticket range:{' '}
              <code className="inline">&quot;rangeStart&quot;: 1, &quot;rangeEnd&quot;: 250000</code>.
            </p>
            <p>
              How a draw is computed (anyone can redo it): the entries are sorted by Unicode code point,{' '}
              <code className="inline">entriesHash = SHA-256(sorted entries joined by &quot;\n&quot;)</code>, then a FairDice draw with serverSeed = beacon output of the round,
              clientSeed = <code className="inline">draw:&lt;entriesHash&gt;</code>, nonce 0, op <code className="inline">p [n, k, offset]</code>. Neither the draw id nor the
              order of the list affects the winners, so creating the same draw twice cannot produce a second result. (Draws created before v1.1 used{' '}
              <code className="inline">draw:&lt;id&gt;:&lt;entriesHash&gt;</code> and the list as entered; their pages say so.)
            </p>

            <h2 id="scratch">Recipe: scratch cards & instant wins</h2>
            <p>Commit to the whole prize table before selling a single ticket, so nobody can move the winning tickets after the sale:</p>
            <Code
              lang="js"
              code={`const fd = new FairDice({ game: 'Scratch series #12' });
await fd.register('Scratch series #12');      // timestamped before the sale
const prizes = [...Array(10).fill('1,000,000'), ...Array(200).fill('50,000'), ...Array(9790).fill('-')];
const tickets = fd.shuffleArray(prizes);      // ticket i has prize tickets[i]
// sell tickets... when the series ends, publish fd.url(): every buyer can check their ticket`}
            />

            <h2 id="loot">Recipe: loot boxes & gacha</h2>
            <Code
              lang="js"
              code={`// publish the odds; weights are integers (60% / 30% / 9% / 1%)
const ODDS = [600, 300, 90, 10];
const RARITY = ['Common', 'Rare', 'Epic', 'Legendary'];
const item = RARITY[fd.weighted(ODDS)];
// a player's proof link shows every box they opened`}
            />

            <h2 id="mapseed">Recipe: procedural map seeds</h2>
            <Code
              lang="js"
              code={`const fd = new FairDice({ game: 'Ranked map' });
fd.setPlayerSeeds(playerSeeds);
const mapSeed = fd.bytes(32);        // feed it to your terrain generator
// competitive players can verify nobody picked a favourable map`}
            />

            <h2 id="client">Verifying in the game client</h2>
            <p>
              Use <a href="#player">FairDicePlayer</a> in the app. For anything custom, the lower-level <code className="inline">verify()</code> returns every recomputed draw:
            </p>
            <Code
              lang="js"
              code={`import { verify } from 'https://fairdice.ir/sdk/fairdice.mjs';
const v = verify(proofUrl, { expectedCommitment: commitmentReceivedAtStart });
if (!v.commitmentMatches) throw new Error('This proof does not belong to your match');
v.playerSeeds;                                 // seeds mixed into the dice
v.beacon;                                      // { round, output } or null
const rolls = v.draws.map((d) => d.result);`}
            />

            <h2 id="trust">Trust model</h2>
            <ul>
              <li>
                <b>Proven:</b> every result follows from the seeds; the server seed is the one committed to; draws were not reordered, skipped or re-rolled (nonces are
                consecutive and the count is in the proof).
              </li>
              <li>
                <b>Proven with player seeds or a beacon round:</b> the operator could not choose the results, because they depend on input that did not exist when the server
                seed was locked. Each FairDicePlayer checks that its own seed is in the proof, so the server cannot drop or swap it. A proof without either is marked on the
                verification page.
              </li>
              <li>
                <b>Not proven:</b> that the game applied the results correctly (e.g. moved the right checker). Log your game moves next to the draw count if you need that.
              </li>
              <li>
                <b>Not prevented:</b> once the seeds are mixed, the server can compute upcoming results. Players cannot (they never see the server seed until the end), but an
                operator could leak them to a favoured player. Keep the server seed out of logs and client builds; the proof shows every draw, so hidden extra draws are
                caught by <code className="inline">check(proof, {'{'} complete: true {'}'})</code>.
              </li>
              <li>
                <b>Rooms:</b> fairdice.ir creates each seed, timestamps its commitment and then mixes in the next beacon round (rolls wait a few seconds for it), so nobody
                at the table, and not fairdice.ir, could pick the dice. Anyone can reveal the seed at any time.
              </li>
              <li>
                <b>Beacon:</b> every value is fixed by a hash chain announced a week ahead and mixed with drand (League of Entropy) at publication time; rounds are never
                published without drand. Neither fairdice.ir nor an operator can predict or choose them.
              </li>
            </ul>

            <h2 id="api">HTTP API</h2>
            <p>JSON over HTTPS, CORS enabled, no key needed. Please keep it under ~1 request/second per client; heavier use is rate-limited.</p>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Endpoint</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['GET /api/verify?token=...&commitment=...', 'Recompute a proof server-side (bots, backends without an SDK).'],
                    ['POST /api/proofs {token}', 'Store a proof; returns a short link /p/<id>.'],
                    ['POST /api/commitments {hash, label?}', 'Notary: timestamp a commitment (first registration wins, Ed25519-signed).'],
                    ['GET /api/commitments/<hash>', 'Notary receipt.'],
                    ['GET /api/beacon/latest', 'Latest beacon round.'],
                    ['GET /api/beacon/<round>', 'A specific round (round r is due at unix time r*60).'],
                    ['GET /api/beacon?before=&limit=', 'Recent rounds.'],
                    ['GET /api/beacon/info', 'Public key, formulas, and every hash chain with its anchor, round range and announcedAt.'],
                    ['POST /api/draws', 'Create a public draw (see Lotteries).'],
                    ['GET /api/draws/<id>', 'Draw state, entries and winners.'],
                    ['POST /api/rooms {name, preset}', 'Create a dice room.'],
                    ['GET /api/rooms/<id>?after=<eventId>', 'Room state and new events (poll ~1/s).'],
                    ['POST /api/rooms/<id>/roll {actor, preset | dice | range | pick}', 'Roll in a room. 409 {sealing, readyAt} while a new seed waits for its beacon round (a few seconds).'],
                    ['POST /api/rooms/<id>/reveal {actor}', 'Reveal the room seed and start a new one.'],
                  ].map(([a, b]) => (
                    <tr key={a}>
                      <td className="mono small">{a}</td>
                      <td>{b}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Code lang="bash" code={`curl https://fairdice.ir/api/beacon/latest\ncurl "https://fairdice.ir/api/verify?token=eyJ2IjoxLC..."`} />

            <h2 id="protocol">Protocol spec (v1)</h2>
            <p>Everything needed to write an independent verifier in any language. Implementations must match <a href="/sdk/test-vectors.json">test-vectors.json</a>.</p>
            <h3>Seeds and commitment</h3>
            <ul>
              <li>serverSeed: 32 random bytes encoded as 64 lowercase hex characters.</li>
              <li>commitment = hex(SHA-256(UTF-8 bytes of the serverSeed hex text)). You can check it with any online SHA-256 tool.</li>
              <li>clientSeed: any UTF-8 string, 1-256 characters.</li>
            </ul>
            <h3>Byte stream</h3>
            <Code
              lang="js"
              code={`block_i = HMAC-SHA256(key = UTF8(serverSeed), message = UTF8(clientSeed + ":" + nonce + ":" + i))   // i = 0, 1, 2, ...
stream(nonce) = block_0 || block_1 || block_2 || ...       // each draw reads its own stream from the start`}
            />
            <h3>Unbiased integers and floats</h3>
            <Code
              lang="js"
              code={`uint32()  = next 4 stream bytes, big-endian
int(n)    = n == 1 ? 0 (no bytes read)
          : loop { x = uint32(); if (x < 2^32 - (2^32 mod n)) return x mod n }    // 1 <= n <= 2^32
float()   = ((uint32() >>> 5) * 2^26 + (uint32() >>> 6)) / 2^53`}
            />
            <h3>Shuffles and picks</h3>
            <Code
              lang="js"
              code={`// forward Fisher-Yates, stopped after k steps (k = n for a full shuffle)
a = [0, 1, ..., n-1]
for i in 0 .. k-1:
    j = i + int(n - i)
    swap(a[i], a[j])
result = a[0 .. k-1]        // shuffle(deck) = deck[a[0]], deck[a[1]], ...`}
            />
            <h3>Proof token</h3>
            <Code
              lang="js"
              code={`token = base64url( UTF8( JSON.stringify({
  v: 1,                 // protocol version
  s: serverSeed,        // revealed
  c: clientSeed,
  n: firstNonce,
  o: [[code, params, times], ...],   // run-length encoded op log, in order
  g: "Backgammon",      // optional label
  m: { match: "m-1842" },  // optional metadata (not verified)
  t: 1764720000,        // optional unix seconds
  p: ["seed-alice", "seed-bob"],   // optional player seeds (1-64, each 1-256 chars)
  b: [29937700, "5e5e..."]         // optional beacon round [round, 64-hex output]
})))
draw k (0-based, in log order) uses nonce = n + k`}
            />
            <h3>Mixed client seed</h3>
            <Code
              lang="js"
              code={`// required when the proof has p or b: c must equal
c = "mix:" + hex(SHA-256("fairdice-mix-v1|"
      + sort(p.map((seed) => hex(SHA-256(UTF8(seed))))).join(",")   // sorted, so the order players joined does not matter
      + "|" + (b ? b[0] + ":" + b[1] : "")))
// a verifier rejects the proof if it does not; the beacon round must also be due after the commitment's notary timestamp`}
            />
            <h3>Beacon</h3>
            <Code
              lang="js"
              code={`round r is due at unix time r * 60
chainValue[r] = H^(L - (r - startRound + 1))(secret),  H(x) = hex(SHA-256(UTF8(x)))
SHA-256(chainValue[r]) == chainValue[r - 1]   and   SHA-256(chainValue[startRound]) == anchor
drandRound    = floor((r*60 - 1595431050) / 30) + 1      // drand mainnet, 30 s period
output        = hex(SHA-256("fairdice-beacon-v1|" + r + "|" + chainValue + "|" + drandRandomness))
signature     = Ed25519("fairdice-beacon-v1|" + r + "|" + output)     // key: /api/beacon/info
// chains are announced (anchor + announcedAt in /api/beacon/info) about a week ahead and never overlap;
// a round is fixed in advance only if its chain was announced before r * 60.
// Rounds before v1.1 may use "none" when drand was unreachable; do not rely on them.
// Games mix a round in with b: [r, output] (see Mixed client seed). Legacy proofs used c = "fdb:" + r + ":" + output.`}
            />

            <h2 id="embed">Embeds</h2>
            <p>Show a live &quot;verified&quot; card for a proof on your site, in a match history or in a launcher:</p>
            <Code lang="html" code={`<iframe src="https://fairdice.ir/embed/v/<token>" width="380" height="150" style="border:0;border-radius:16px" loading="lazy"></iframe>`} />
            <p>
              Or just link the proof. Every proof page has a QR code, a short link and a JSON download.
            </p>
          </article>
        </div>
      </section>
    </>
  );
}
