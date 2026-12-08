// Profile banners (T37). Code decides every number: which banners exist, the level each one unlocks at,
// and the XP still needed. Claude never reads or writes this file.
// Level comes from lib/store.ts (level = floor(xp / 100) + 1). xpAtLevel is the inverse of that formula,
// kept here so the reward maths sits in one place; tests/rewards.test.ts checks the two agree.

export type Motif = 'leaf' | 'stem' | 'bloom' | 'trees' | 'canopy' | 'pine';

export interface Banner {
  id: string;
  name: string;
  level: number;   // unlocked from this level (1 = from the start)
  from: string;    // gradient start colour
  to: string;      // gradient end colour
  ink: string;     // text and motif colour that reads on the gradient
  motif: Motif;    // small original drawing in the corner, see app/_profile/BannerArt.tsx
}

export const XP_PER_LEVEL = 100;
export const DEFAULT_BANNER_ID = 'seedling';

// Sorted by level, lowest first. One banner every 10 levels, plus the Seedling everyone starts with.
export const BANNERS: readonly Banner[] = [
  { id: 'seedling', name: 'Seedling', level: 1,  from: '#E4EEDC', to: '#B5D3A6', ink: '#1F2B22', motif: 'leaf' },
  { id: 'sprout',   name: 'Sprout',   level: 10, from: '#CFE6BE', to: '#6B9E5C', ink: '#17301B', motif: 'stem' },
  { id: 'bloom',    name: 'Bloom',    level: 20, from: '#F8E3D6', to: '#E0907A', ink: '#3A1D10', motif: 'bloom' },
  { id: 'grove',    name: 'Grove',    level: 30, from: '#BFDCC9', to: '#3F7A59', ink: '#FFFFFF', motif: 'trees' },
  { id: 'canopy',   name: 'Canopy',   level: 40, from: '#A9D18F', to: '#2F6B3F', ink: '#FFFFFF', motif: 'canopy' },
  { id: 'evergreen', name: 'Evergreen', level: 50, from: '#5E8E79', to: '#1B3A2C', ink: '#FFFFFF', motif: 'pine' },
];

/** The lowest XP at which a level is reached. Inverse of level = floor(xp / 100) + 1 in lib/store.ts. */
export function xpAtLevel(level: number): number {
  return (Math.max(1, level) - 1) * XP_PER_LEVEL;
}

/** Banners unlocked at this level, in list order. Seedling is always there. */
export function unlockedBanners(level: number): Banner[] {
  return BANNERS.filter((b) => b.level <= Math.max(1, level));
}

/**
 * The banner to show: the saved choice if it is still unlocked, otherwise Seedling.
 * Covers old saved data (no choice stored) and a saved choice that is no longer valid.
 */
export function equippedBanner(level: number, storedId?: string | null): Banner {
  const saved = unlockedBanners(level).find((b) => b.id === storedId);
  return saved ?? BANNERS[0];
}

export interface NextBanner {
  banner: Banner;
  level: number;   // the level it unlocks at (same as banner.level, for the card text)
  xpToGo: number;  // XP still needed from xp to reach that level
}

/** The next banner not yet unlocked, or null when all are unlocked. */
export function nextBanner(level: number, xp: number): NextBanner | null {
  const next = BANNERS.find((b) => b.level > Math.max(1, level));
  if (!next) return null;
  return { banner: next, level: next.level, xpToGo: Math.max(0, xpAtLevel(next.level) - xp) };
}
