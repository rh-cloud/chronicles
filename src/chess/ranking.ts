import type { BotDefinition, RankTierInfo, UserProfile } from '../types/chess';

// Research-backed chess ranking system combining FIDE Elo expected-score formula,
// variable K-factor bands (high K for newcomers calibrating from 250 Elo, low K for Masters/GMs),
// and 10 distinct competitive tiers leading from Bronze Pawn to Grandmaster.

export const STARTING_ELO = 250;

export const RANK_TIERS: RankTierInfo[] = [
  {
    id: 'bronze',
    name: 'Bronze Pawn',
    shortTitle: 'BRZ',
    minRating: 0,
    maxRating: 499,
    color: '#b67d52',
    glyph: '♙',
    kFactor: 48,
    coinBonus: 0,
    description: 'Every grandmaster begins here. Focus on protecting pieces and spotting free captures.',
  },
  {
    id: 'iron',
    name: 'Iron Knight',
    shortTitle: 'IRN',
    minRating: 500,
    maxRating: 799,
    color: '#9aa4b2',
    glyph: '♘',
    kFactor: 44,
    coinBonus: 80,
    description: 'Control the center, develop knights and bishops early, and castle to safety.',
  },
  {
    id: 'silver',
    name: 'Silver Bishop',
    shortTitle: 'SLV',
    minRating: 800,
    maxRating: 1099,
    color: '#cbd5e1',
    glyph: '♗',
    kFactor: 40,
    coinBonus: 140,
    description: 'Punish undefended pieces with simple forks, pins, and back-rank mates.',
  },
  {
    id: 'emerald',
    name: 'Emerald Rook',
    shortTitle: 'EMR',
    minRating: 1100,
    maxRating: 1399,
    color: '#56c28c',
    glyph: '♖',
    kFactor: 36,
    coinBonus: 220,
    description: 'Connect your rooks on open files and start converting pawn majorities.',
  },
  {
    id: 'gold',
    name: 'Gold Tactician',
    shortTitle: 'GLD',
    minRating: 1400,
    maxRating: 1599,
    color: '#e0b85a',
    glyph: '♕',
    kFactor: 32,
    coinBonus: 320,
    description: 'Class C territory. Master tactical calculation and avoid one-move blunders.',
  },
  {
    id: 'platinum',
    name: 'Platinum Strategist',
    shortTitle: 'PLT',
    minRating: 1600,
    maxRating: 1799,
    color: '#7dd3fc',
    glyph: '♕',
    kFactor: 28,
    coinBonus: 450,
    description: 'Class B intermediate. Study opening structures, outposts, and piece harmony.',
  },
  {
    id: 'sapphire',
    name: 'Sapphire Expert',
    shortTitle: 'SPH',
    minRating: 1800,
    maxRating: 1999,
    color: '#60a5fa',
    glyph: '♔',
    kFactor: 24,
    coinBonus: 620,
    description: 'Class A club expert. Prophylaxis, weak-square exploitation, and rook endgames.',
  },
  {
    id: 'candidate',
    name: 'Candidate Master',
    shortTitle: 'CM',
    minRating: 2000,
    maxRating: 2199,
    color: '#c084fc',
    glyph: '♔',
    kFactor: 20,
    coinBonus: 850,
    description: 'Regional master strength. Deep tactical precision and disciplined time control.',
  },
  {
    id: 'master',
    name: 'Intl. Master',
    shortTitle: 'IM',
    minRating: 2200,
    maxRating: 2499,
    color: '#fb7185',
    glyph: '♔',
    kFactor: 14,
    coinBonus: 1200,
    description: 'International Master caliber. Razor-sharp openings and relentless endgame conversion.',
  },
  {
    id: 'grandmaster',
    name: 'Grandmaster',
    shortTitle: 'GM',
    minRating: 2500,
    maxRating: 3500,
    color: '#f5d061',
    glyph: '👑',
    kFactor: 10,
    coinBonus: 2000,
    description: 'Apex chess mastery. Minimal error tolerance and deep multi-ply strategy.',
  },
];

export function getRankTier(rating: number): RankTierInfo {
  const clamped = Math.max(STARTING_ELO, Math.round(rating));
  for (let i = RANK_TIERS.length - 1; i >= 0; i--) {
    if (clamped >= RANK_TIERS[i].minRating) return RANK_TIERS[i];
  }
  return RANK_TIERS[0];
}

export function getNextRankTier(rating: number): RankTierInfo | null {
  const curr = getRankTier(rating);
  const idx = RANK_TIERS.findIndex((t) => t.id === curr.id);
  return idx >= 0 && idx < RANK_TIERS.length - 1 ? RANK_TIERS[idx + 1] : null;
}

export function getRankProgressPercent(rating: number): number {
  const curr = getRankTier(rating);
  const next = getNextRankTier(rating);
  if (!next) return 100;
  const span = Math.max(1, next.minRating - curr.minRating);
  return Math.max(2, Math.min(100, Math.round(((rating - curr.minRating) / span) * 100)));
}

/**
 * FIDE Elo expected score + dynamic K-factor with win-streak bonus
 * Ensures players climbing from Bronze Pawn feel rewarding momentum when beating equal/stronger bots.
 */
export function calculateEloDelta(
  playerRating: number,
  opponentRating: number,
  score: 1 | 0.5 | 0,
  winStreak = 0
): number {
  const tier = getRankTier(playerRating);
  const expected = 1 / (1 + Math.pow(10, (opponentRating - playerRating) / 400));
  let delta = Math.round(tier.kFactor * (score - expected));

  if (score === 1) {
    // Always guarantee meaningful upward progress for beating a bot
    const upsetBonus = opponentRating > playerRating ? Math.min(18, Math.round((opponentRating - playerRating) / 45)) : 0;
    const streakBonus = winStreak >= 2 ? Math.min(14, (winStreak - 1) * 4) : 0;
    delta = Math.max(10, delta + upsetBonus + streakBonus);
  } else if (score === 0.5) {
    delta = opponentRating >= playerRating ? Math.max(2, delta) : delta;
  } else {
    // Softer loss floor at starter Bronze tier so new players stay motivated
    delta = Math.min(-4, delta);
    if (playerRating < 500) delta = Math.max(-10, delta);
  }

  return delta;
}

export function isBotUnlocked(bot: BotDefinition, profile: UserProfile): boolean {
  if (bot.rankNumber <= 3) return true; // Everyone starts at basic tier with 3 starter bots open
  const maxUnlocked = Math.max(3, profile.highestUnlockedBot || 3);
  return bot.rankNumber <= maxUnlocked;
}

export function computeStarterCoinReward(botRating: number, isFirstWin: boolean, winStreak: number): number {
  const base = Math.round(22 + botRating * 0.11);
  const firstBonus = isFirstWin ? Math.round(base * 0.85) : 0;
  const streakMult = 1 + Math.min(1.0, Math.max(0, winStreak - 1) * 0.15);
  return Math.round((base + firstBonus) * streakMult);
}
