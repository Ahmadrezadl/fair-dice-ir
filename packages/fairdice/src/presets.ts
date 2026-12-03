import type { Op } from './ops.js';

export interface Preset {
  id: string;
  label: string;
  /** the op that FairDice#roll() performs */
  op: Op;
  group: 'dice' | 'cards' | 'lottery' | 'casino' | 'other';
}

const P = (id: string, label: string, op: Op, group: Preset['group']): Preset => ({ id, label, op, group });

/** Ready-made configurations for common games. `new FairDice({ preset: 'backgammon' }).roll()` */
export const PRESETS = {
  backgammon: P('backgammon', 'Backgammon', ['d', [6, 2]], 'dice'),
  yatzy: P('yatzy', 'Yatzy', ['d', [6, 5]], 'dice'),
  ludo: P('ludo', 'Ludo', ['d', [6, 1]], 'dice'),
  boardgame: P('boardgame', 'Board game (2d6)', ['d', [6, 2]], 'dice'),
  d4: P('d4', 'd4', ['d', [4, 1]], 'dice'),
  d6: P('d6', 'd6', ['d', [6, 1]], 'dice'),
  d8: P('d8', 'd8', ['d', [8, 1]], 'dice'),
  d10: P('d10', 'd10', ['d', [10, 1]], 'dice'),
  d12: P('d12', 'd12', ['d', [12, 1]], 'dice'),
  d20: P('d20', 'd20', ['d', [20, 1]], 'dice'),
  d100: P('d100', 'd100', ['d', [100, 1]], 'dice'),
  coin: P('coin', 'Coin flip', ['c', [1]], 'other'),
  hokm: P('hokm', 'Hokm (4 x 13)', ['dl', ['std52', 4, 13]], 'cards'),
  poker: P('poker', 'Poker deck', ['s', ['std52']], 'cards'),
  holdem: P('holdem', "Texas hold'em (6 players)", ['dl', ['std52', 6, 2]], 'cards'),
  blackjack: P('blackjack', 'Blackjack shoe (6 decks)', ['s', ['shoe:6']], 'cards'),
  durak: P('durak', 'Durak (36)', ['dl', ['std36', 2, 6]], 'cards'),
  dominoes: P('dominoes', 'Dominoes (4 x 7)', ['dl', ['dom6', 4, 7]], 'cards'),
  roulette: P('roulette', 'Roulette (EU)', ['r', ['eu', 1]], 'casino'),
  lotto649: P('lotto649', 'Lotto 6/49', ['p', [49, 6, 1]], 'lottery'),
  bingo75: P('bingo75', 'Bingo 75-ball call order', ['p', [75, 75, 1]], 'lottery'),
  bingo90: P('bingo90', 'Bingo 90-ball call order', ['p', [90, 90, 1]], 'lottery'),
  lootbox: P('lootbox', 'Loot box (60/30/9/1 %)', ['w', [[600, 300, 90, 10], 1]], 'other'),
  mapseed: P('mapseed', 'Procedural map seed', ['b', [32]], 'other'),
} satisfies Record<string, Preset>;

export type PresetId = keyof typeof PRESETS;
