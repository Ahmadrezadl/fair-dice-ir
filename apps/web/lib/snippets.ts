import type { Snippet } from '@/components/CodeTabs';

export const quickStart: Snippet[] = [
  {
    label: 'JavaScript / TS',
    lang: 'js',
    code: `// npm install fairdice-ir
import { FairDice } from 'fairdice-ir';

// 1. Match start: lock the seed, send its fingerprint to the apps (players never see it)
const dice = new FairDice({ dice: '2d6', game: 'Backgammon', meta: { match: 'm-1842' } });
broadcast({ fairdice: dice.commitment });

// each app answers with FairDicePlayer.join(commitment)
dice.addPlayerSeed(seedFromWhite);
dice.addPlayerSeed(seedFromBlack);

// 2. During the match: roll offline, as often as you like
const [a, b] = dice.roll();          // e.g. [6, 6]

// 3. After the match: one link proves every roll; the apps check it and show a badge
broadcast({ proof: dice.url() });    // https://fairdice.ir/v/eyJ2Ijox...`,
  },
  {
    label: 'Player app',
    lang: 'js',
    code: `import { FairDicePlayer } from 'fairdice-ir';

const me = new FairDicePlayer();
on('match-start', ({ fairdice }) => send('seed', me.join(fairdice)));
on('rolled', (dice) => me.saw(dice));          // optional

on('match-end', ({ proof }) => {
  const check = me.check(proof, { complete: true });
  showBadge(check.ok ? 'Fair dice, verified' : 'Could not verify', check.url);
});`,
  },
  {
    label: 'C# / .NET',
    lang: 'csharp',
    code: `// dotnet add package FairDice   (.NET Standard 2.0 / Unity, .NET 8)
using FairDiceIR;

var dice = FairDice.Backgammon();
Broadcast(new { fairdice = dice.Commitment });  // apps answer with FairDicePlayer.Join()

dice.AddPlayerSeed(seedFromWhite);
dice.AddPlayerSeed(seedFromBlack);

int[] roll = dice.Roll();                       // e.g. [6, 6]

Broadcast(new { proof = dice.Url() });          // https://fairdice.ir/v/...`,
  },
  {
    label: 'Python',
    lang: 'python',
    code: `# pip install fairdice
from fairdice import FairDice

dice = FairDice(dice="2d6", game="Backgammon")
broadcast(fairdice=dice.commitment)   # apps answer with FairDicePlayer.join()

dice.add_player_seed(seed_from_white)
dice.add_player_seed(seed_from_black)

a, b = dice.roll()                    # e.g. [6, 6]

broadcast(proof=dice.url())           # https://fairdice.ir/v/...`,
  },
];
