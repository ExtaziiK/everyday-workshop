export type TierKey = 'novice' | 'intermediate' | 'veteran' | 'expert' | 'lord' | 'god';

export interface Tier {
  key: TierKey;
  name: string;
  /** First level of the tier. */
  min: number;
  /** Badge colour. */
  color: string;
}

/** Level is 1-99; a median person who fills in everything lands around 50 (Intermediate). */
export const TIERS: Tier[] = [
  { key: 'novice', name: 'Novice', min: 1, color: '#b9c0cc' },
  { key: 'intermediate', name: 'Intermediate', min: 45, color: '#8fd3a8' },
  { key: 'veteran', name: 'Veteran', min: 58, color: '#7cc4ff' },
  { key: 'expert', name: 'Expert', min: 67, color: '#ffb35c' },
  { key: 'lord', name: 'Lord', min: 75, color: '#ff7a6b' },
  { key: 'god', name: 'God', min: 84, color: '#ffe27a' },
];

export const TIER_BY_KEY = Object.fromEntries(TIERS.map((t) => [t.key, t])) as Record<TierKey, Tier>;

export const tierIndexForLevel = (level: number) => {
  let i = 0;
  TIERS.forEach((t, j) => {
    if (level >= t.min) i = j;
  });
  return i;
};
