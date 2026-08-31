// マイハンドトナメ ハンド設定

export const RANKS = ['A', 'K', 'Q', 'J', 'T', '9', '8', '7', '6', '5', '4', '3', '2'] as const;
export type Rank = (typeof RANKS)[number];

export const TIER_CONFIG = {
  4: { bgClass: 'bg-blue-500',    borderClass: 'border-blue-300',    label: '1bb',    chipLabel: '1bb',          nhp: 1000 },
  3: { bgClass: 'bg-emerald-500', borderClass: 'border-emerald-300', label: '1sb',    chipLabel: '1sb',          nhp: 500  },
  2: { bgClass: 'bg-orange-500',  borderClass: 'border-orange-300',  label: '最小×2', chipLabel: '最小デノミ×2',  nhp: 200  },
  1: { bgClass: 'bg-purple-700',  borderClass: 'border-purple-400',  label: '最小×1', chipLabel: '最小デノミ×1',  nhp: 100  },
} as const;

export type Tier = keyof typeof TIER_CONFIG;

// ────────────────────────────────────────────────────────────────
// Tier 4 (青 / 1bb / 1000NHP)
// ────────────────────────────────────────────────────────────────
const TIER4 = new Set<string>([
  // J suited 低
  'J2s', 'J3s', 'J4s',
  // T suited 低
  'T2s', 'T3s', 'T4s', 'T5s', 'T6s',
  // 9x suited (98sは緑)
  '92s', '93s', '94s', '95s', '96s', '97s',
  // 8x suited
  '82s', '83s', '84s', '85s', '86s', '87s',
  // 7x suited
  '72s', '73s', '74s', '75s', '76s',
  // 6x suited
  '62s', '63s', '64s', '65s',
  // 5x suited
  '52s', '53s', '54s',
  // 4x suited
  '42s', '43s',
  // 3x suited
  '32s',

  // offsuit
  '98o',
  'J7o', 'T7o', '97o', '87o',
  'J6o', 'T6o', '96o', '86o', '76o',
  'J5o', 'T5o', '95o', '85o', '75o', '65o',
  'Q4o', 'J4o', 'T4o', '94o', '84o', '74o', '64o', '54o',
  'Q3o', 'J3o', 'T3o', '93o', '83o', '73o', '63o', '53o', '43o',
  'Q2o', 'J2o', 'T2o', '92o', '82o', '72o', '62o', '52o', '42o', '32o',
]);

// ────────────────────────────────────────────────────────────────
// Tier 3 (緑 / 1sb / 500NHP)
// ────────────────────────────────────────────────────────────────
const TIER3 = new Set<string>([
  // ペア
  '22',
  // suited
  '98s',
  'Q2s', 'Q3s', 'Q4s', 'Q5s',
  'J5s', 'J6s', 'J7s',
  'T7s', 'T8s',
  // offsuit
  'K2o', 'K3o', 'K4o',
  'Q5o', 'Q6o', 'Q7o',
  'J8o',
  'T8o', 'T9o',
]);

// ────────────────────────────────────────────────────────────────
// Tier 2 (オレンジ / 最小×2 / 200NHP)
// ────────────────────────────────────────────────────────────────
const TIER2 = new Set<string>([
  // ペア
  '33', '44',
  // A suited 低
  'A2s', 'A3s', 'A4s',
  // K suited (K2s-K8s)
  'K2s', 'K3s', 'K4s', 'K5s', 'K6s', 'K7s', 'K8s',
  // Q suited 中低
  'Q6s', 'Q7s', 'Q8s', 'Q9s',
  // J suited 中
  'JTs', 'J8s', 'J9s',
  // T suited
  'T9s',
  // offsuit
  'A2o', 'A3o', 'A4o', 'A5o', 'A6o',
  'K5o', 'K6o', 'K7o', 'K8o', 'K9o',
  'QTo', 'QJo',
  'Q8o', 'Q9o',
  'JTo', 'J9o',
]);

// Tier 1 (紫) = 上記以外すべて
// AA-55/66(ペア), AKs-A5s, KQs-K9s, QJs-QTs, JJ, TT, 99, 88, 77, 66, 55,
// AKo-A7o, KQo-KTo, etc.

export function getHandTier(hand: string): Tier {
  if (TIER4.has(hand)) return 4;
  if (TIER3.has(hand)) return 3;
  if (TIER2.has(hand)) return 2;
  return 1;
}

export function getHandLabel(rowIdx: number, colIdx: number): string {
  const r = RANKS[rowIdx];
  const c = RANKS[colIdx];
  if (rowIdx === colIdx) return `${r}${r}`;
  if (rowIdx < colIdx) return `${r}${c}s`;
  return `${c}${r}o`;
}

export function getSuitedOffsuitCounterpart(hand: string): string | null {
  if (/^(.)\1$/.test(hand)) return null;
  if (hand.endsWith('s')) return hand.slice(0, -1) + 'o';
  if (hand.endsWith('o')) return hand.slice(0, -1) + 's';
  return null;
}

export function cellMatchesHand(cellHand: string, registeredHand: string): boolean {
  if (cellHand === registeredHand) return true;
  if (/^(.)\1$/.test(cellHand)) return false;
  if (!/[so]$/.test(registeredHand)) {
    return cellHand.slice(0, -1) === registeredHand;
  }
  return false;
}
