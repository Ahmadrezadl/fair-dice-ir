import type { OpCode, OpParams } from 'fairdice-ir';

export type RollerKind = 'op' | 'customDice' | 'number' | 'pick';
export interface RollerPreset {
  id: string;
  icon: string;
  kind: RollerKind;
  op?: [OpCode, OpParams];
  labels?: string[];
}

/** Presets offered by the in-browser roller. `id` doubles as the i18n key in t.presets. */
export const ROLLER_PRESETS: RollerPreset[] = [
  { id: 'backgammon', icon: 'game-backgammon', kind: 'op', op: ['d', [6, 2]] },
  { id: 'yatzy', icon: 'game-yatzy', kind: 'op', op: ['d', [6, 5]] },
  { id: 'ludo', icon: 'game-ludo', kind: 'op', op: ['d', [6, 1]] },
  { id: 'd20', icon: 'game-d20', kind: 'op', op: ['d', [20, 1]] },
  { id: 'custom', icon: 'icon-roller', kind: 'customDice' },
  { id: 'coin', icon: 'game-coin', kind: 'op', op: ['c', [1]] },
  { id: 'hokm', icon: 'game-hokm', kind: 'op', op: ['dl', ['std52', 4, 13]] },
  { id: 'holdem', icon: 'game-poker', kind: 'op', op: ['dl', ['std52', 6, 2]] },
  { id: 'poker', icon: 'icon-cards', kind: 'op', op: ['s', ['std52']] },
  { id: 'blackjack', icon: 'icon-cards', kind: 'op', op: ['s', ['shoe:6']] },
  { id: 'durak', icon: 'icon-cards', kind: 'op', op: ['dl', ['std36', 2, 6]] },
  { id: 'dominoes', icon: 'game-dominoes', kind: 'op', op: ['dl', ['dom6', 4, 7]] },
  { id: 'roulette', icon: 'game-roulette', kind: 'op', op: ['r', ['eu', 1]] },
  { id: 'lotto649', icon: 'game-lotto', kind: 'op', op: ['p', [49, 6, 1]] },
  { id: 'bingo75', icon: 'game-bingo', kind: 'op', op: ['p', [75, 75, 1]] },
  { id: 'lootbox', icon: 'game-loot', kind: 'op', op: ['w', [[600, 300, 90, 10], 1]], labels: ['Common 60%', 'Rare 30%', 'Epic 9%', 'Legendary 1%'] },
  { id: 'mapseed', icon: 'game-mapseed', kind: 'op', op: ['b', [32]] },
  { id: 'number', icon: 'game-number', kind: 'number' },
  { id: 'pick', icon: 'game-pick', kind: 'pick' },
];
