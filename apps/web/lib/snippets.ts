import type { Snippet } from '@/components/CodeTabs';

export const quickStart: Snippet[] = [
  {
    label: 'JavaScript / TS',
    lang: 'js',
    code: `// npm i https://fairdice.ir/sdk/fairdice-latest.tgz
import { FairDice } from 'fairdice';

// 1. Before the match: create the dice, show players the commitment
const dice = new FairDice({ dice: '2d6', game: 'Backgammon', meta: { match: 'm-1842' } });
broadcast({ commitment: dice.commitment });

// optional: players send their own seeds before the first roll
dice.setPlayerSeeds([whiteSeed, blackSeed]);

// 2. During the match: roll offline, as often as you like
const [a, b] = dice.roll();          // e.g. [6, 6]

// 3. After the match: one link proves every roll
broadcast({ proof: dice.url() });    // https://fairdice.ir/v/eyJ2Ijox...`,
  },
  {
    label: 'C# / .NET',
    lang: 'csharp',
    code: `// curl -O https://fairdice.ir/sdk/FairDice.cs   (no NuGet dependencies)
using FairDiceIR;

var dice = new FairDice(new FairDiceOptions { Dice = "2d6", Game = "Backgammon" });
Broadcast(new { commitment = dice.Commitment });

dice.SetPlayerSeeds(new[] { whiteSeed, blackSeed });

int[] roll = dice.Roll();                // e.g. [6, 6]

Broadcast(new { proof = dice.Url() });   // https://fairdice.ir/v/...`,
  },
  {
    label: 'Python',
    lang: 'python',
    code: `# curl -O https://fairdice.ir/sdk/fairdice.py   (standard library only)
from fairdice import FairDice

dice = FairDice(dice="2d6", game="Backgammon")
broadcast(commitment=dice.commitment)

dice.set_player_seeds([white_seed, black_seed])

a, b = dice.roll()                  # e.g. [6, 6]

broadcast(proof=dice.url())         # https://fairdice.ir/v/...`,
  },
];
