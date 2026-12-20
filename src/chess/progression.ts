import type { AvatarFrame, DailyQuest, UserProfile } from '../types/chess';
import { STARTING_ELO } from './ranking';

export interface AvatarPreset {
  id: string;
  label: string;
  url?: string;
  glyph: string;
  bgFrom: string;
  bgTo: string;
  accent: string;
}

// Starter cosmetics granted immediately so every new player can play both 2D & 3D right away.
// All other piece sets & environments must be earned & purchased with in-game Gold Coins!
export const STARTER_OWNED_IDS = [
  'royal-classic',
  'obsidian-collection',
  'royal-medieval-kingdom',
  'dark-academia-library',
];

export function getItemShopPrice(id: string, rawPrice: number, index: number): number {
  if (STARTER_OWNED_IDS.includes(id)) return 0;
  if (rawPrice > 0) return Math.max(120, Math.round(rawPrice / 10) * 10);
  // Deterministic fair coin pricing for previously free catalog items
  return 150 + ((index * 45) % 450);
}

// Client-only preset portraits using generated artwork + handcrafted crest fallbacks
export const AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: 'royal-knight',
    label: 'Royal Champion',
    url: '/src/assets/images/avatar_player_valkyrie_1797749128995.jpg',
    glyph: '♞',
    bgFrom: '#1f2a44',
    bgTo: '#0e1320',
    accent: '#c8a256',
  },
  {
    id: 'astral-oracle',
    label: 'Astral Oracle',
    url: '/src/assets/images/avatar_player_oracle_1797749128963.jpg',
    glyph: '♛',
    bgFrom: '#231f3a',
    bgTo: '#0f0e1c',
    accent: '#d6b267',
  },
  {
    id: 'sovereign-king',
    label: 'Sovereign Monarch',
    url: '/src/assets/images/avatar_sovereign_bot_1797749126770.jpg',
    glyph: '♚',
    bgFrom: '#2a2216',
    bgTo: '#0e0c0a',
    accent: '#e0b965',
  },
  {
    id: 'solar-pharaoh',
    label: 'Solar Strategist',
    url: '/src/assets/images/avatar_pharaoh_bot_1797749125003.jpg',
    glyph: '♝',
    bgFrom: '#312614',
    bgTo: '#13100b',
    accent: '#d4a942',
  },
  {
    id: 'frost-queen',
    label: 'Frost Tactician',
    url: '/src/assets/images/avatar_frostholm_bot_1797749126884.jpg',
    glyph: '♛',
    bgFrom: '#142638',
    bgTo: '#0a121c',
    accent: '#7cb5d9',
  },
  {
    id: 'sakura-shogun',
    label: 'Sakura Shogun',
    url: '/src/assets/images/avatar_samurai_bot_1797749126917.jpg',
    glyph: '♜',
    bgFrom: '#2b1c22',
    bgTo: '#110d0f',
    accent: '#d998a7',
  },
  {
    id: 'crest-obsidian',
    label: 'Obsidian Crown',
    glyph: '♔',
    bgFrom: '#272a36',
    bgTo: '#0d0f14',
    accent: '#c8a256',
  },
  {
    id: 'crest-crimson',
    label: 'Crimson Rook',
    glyph: '♜',
    bgFrom: '#451c1d',
    bgTo: '#170c0d',
    accent: '#e8786d',
  },
  {
    id: 'crest-emerald',
    label: 'Jade Bishop',
    glyph: '♝',
    bgFrom: '#18372c',
    bgTo: '#0b1814',
    accent: '#6ed4a2',
  },
];

export const AVATAR_FRAMES: Array<{ id: AvatarFrame; label: string; ringClass: string }> = [
  { id: 'none', label: 'Clean', ringClass: 'ring-1 ring-[#ede9df]/20' },
  { id: 'gold', label: 'Royal Gold', ringClass: 'ring-2 ring-[#c8a256] shadow-[0_0_14px_rgba(200,162,86,0.35)]' },
  { id: 'emerald', label: 'Emerald', ringClass: 'ring-2 ring-[#57b887] shadow-[0_0_14px_rgba(87,184,135,0.35)]' },
  { id: 'crimson', label: 'Crimson', ringClass: 'ring-2 ring-[#dc5850] shadow-[0_0_14px_rgba(220,88,80,0.35)]' },
  { id: 'astral', label: 'Astral', ringClass: 'ring-2 ring-[#79b8e0] shadow-[0_0_14px_rgba(121,184,224,0.38)]' },
];

export const QUICK_EMOJIS = ['🔥', '👏', '😮', '😄', '👑', '🤔', '🤝', '💥'];

export function todayKey(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function yesterdayKey(): string {
  const d = new Date(Date.now() - 86_400_000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function createDailyQuests(dateStr = todayKey()): DailyQuest[] {
  const seed = dateStr.split('-').reduce((acc, part) => acc + parseInt(part, 10), 0);
  const pool: Array<Omit<DailyQuest, 'progress' | 'claimed'>> = [
    { id: `q-play-${dateStr}`, title: 'Play 2 full matches', kind: 'play_game', target: 2, xpReward: 120, coinReward: 90 },
    { id: `q-win-${dateStr}`, title: 'Win a ranked match', kind: 'win_game', target: 1, xpReward: 150, coinReward: 120 },
    { id: `q-puzzle-${dateStr}`, title: 'Solve 3 tactical puzzles', kind: 'solve_puzzle', target: 3, xpReward: 140, coinReward: 110 },
    { id: `q-bot-${dateStr}`, title: 'Defeat a ranked bot', kind: 'defeat_bot', target: 1, xpReward: 160, coinReward: 140 },
    { id: `q-lesson-${dateStr}`, title: 'Complete an academy step', kind: 'complete_lesson', target: 1, xpReward: 100, coinReward: 85 },
  ];
  const picks = [pool[seed % 2 === 0 ? 1 : 0], pool[2], pool[3 + (seed % 2)]];
  return picks.map((q) => ({ ...q, progress: 0, claimed: false }));
}

export function xpThresholdForLevel(level: number): number {
  return Math.round(180 + (level - 1) * 90 + Math.pow(Math.max(0, level - 1), 1.35) * 45);
}

export function computeLevelState(totalXp: number): {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  percent: number;
} {
  let lvl = 1;
  let rem = Math.max(0, Math.floor(totalXp));
  while (rem >= xpThresholdForLevel(lvl) && lvl < 99) {
    rem -= xpThresholdForLevel(lvl);
    lvl++;
  }
  const needed = xpThresholdForLevel(lvl);
  const title =
    lvl >= 40
      ? 'Chronicle Sovereign'
      : lvl >= 25
        ? 'Grandmaster'
        : lvl >= 16
          ? 'Tactician'
          : lvl >= 10
            ? 'Vanguard Knight'
            : lvl >= 5
              ? 'Strategist'
              : 'Apprentice';
  return {
    level: lvl,
    title,
    currentLevelXp: rem,
    nextLevelXp: needed,
    percent: Math.min(100, Math.round((rem / needed) * 100)),
  };
}

export function ensureProfileProgression(p: Partial<UserProfile> & { id: string; username: string }): UserProfile {
  const today = todayKey();
  const hasFreshQuests =
    p.dailyQuestDate === today &&
    Array.isArray(p.dailyQuests) &&
    p.dailyQuests.length > 0 &&
    typeof p.dailyQuests[0]?.coinReward === 'number';
  const xp = typeof p.xp === 'number' ? p.xp : 0;
  const levelInfo = computeLevelState(xp);
  const preset = AVATAR_PRESETS[0];

  const baseOwned = Array.isArray(p.ownedCosmetics) ? p.ownedCosmetics : [];
  const mergedOwned = Array.from(new Set([...STARTER_OWNED_IDS, ...baseOwned]));

  const ratings = {
    rapid: typeof p.ratings?.rapid === 'number' ? p.ratings.rapid : STARTING_ELO,
    blitz: typeof p.ratings?.blitz === 'number' ? p.ratings.blitz : STARTING_ELO,
    bullet: typeof p.ratings?.bullet === 'number' ? p.ratings.bullet : STARTING_ELO,
    daily: typeof p.ratings?.daily === 'number' ? p.ratings.daily : STARTING_ELO,
    puzzle: typeof p.ratings?.puzzle === 'number' ? p.ratings.puzzle : 600,
    chess960: typeof p.ratings?.chess960 === 'number' ? p.ratings.chess960 : STARTING_ELO,
  };

  return {
    ...(p as UserProfile),
    ratings,
    peakRating: typeof p.peakRating === 'number' ? Math.max(STARTING_ELO, p.peakRating) : ratings.rapid,
    ownedCosmetics: mergedOwned,
    wishlist: Array.isArray(p.wishlist) ? p.wishlist : [],
    chronicleCoins: typeof p.chronicleCoins === 'number' ? Math.max(0, Math.round(p.chronicleCoins)) : 120,
    xp,
    level: levelInfo.level,
    currentStreak: typeof p.currentStreak === 'number' ? p.currentStreak : 0,
    bestStreak: typeof p.bestStreak === 'number' ? p.bestStreak : 0,
    winStreak: typeof p.winStreak === 'number' ? p.winStreak : 0,
    bestWinStreak: typeof p.bestWinStreak === 'number' ? p.bestWinStreak : 0,
    lastPlayedDate: p.lastPlayedDate || '',
    dailyQuestDate: today,
    dailyQuests: hasFreshQuests ? p.dailyQuests! : createDailyQuests(today),
    defeatedBots: p.defeatedBots && typeof p.defeatedBots === 'object' ? p.defeatedBots : {},
    highestUnlockedBot: typeof p.highestUnlockedBot === 'number' ? Math.max(3, p.highestUnlockedBot) : 3,
    campaignLevelReached: typeof p.campaignLevelReached === 'number' ? Math.max(1, p.campaignLevelReached) : 1,
    campaignStars: p.campaignStars && typeof p.campaignStars === 'object' ? p.campaignStars : {},
    endlessFloor: typeof p.endlessFloor === 'number' ? Math.max(1, p.endlessFloor) : 1,
    bestEndlessFloor: typeof p.bestEndlessFloor === 'number' ? Math.max(0, p.bestEndlessFloor) : 0,
    endlessStreak: typeof p.endlessStreak === 'number' ? Math.max(0, p.endlessStreak) : 0,
    avatarUrl: p.avatarUrl !== undefined ? p.avatarUrl : preset.url || '',
    avatarPresetId: p.avatarPresetId || preset.id,
    avatarFrame: p.avatarFrame || 'gold',
  };
}

export function applyProgressionEvent(
  profile: UserProfile,
  event: {
    xpGain: number;
    coinGain?: number;
    questKinds?: DailyQuest['kind'][];
    won?: boolean;
    defeatedBotId?: string;
    botRankNumber?: number;
    touchDailyStreak?: boolean;
  }
): {
  nextProfile: UserProfile;
  leveledUp: boolean;
  newLevel: number;
  newlyCompletedQuests: DailyQuest[];
} {
  const normalized = ensureProfileProgression(profile);
  const prevLevel = computeLevelState(normalized.xp).level;
  const xp = normalized.xp + Math.max(0, Math.round(event.xpGain));
  const nextLevelInfo = computeLevelState(xp);
  const levelUpCoinBonus = nextLevelInfo.level > prevLevel ? (nextLevelInfo.level - prevLevel) * 75 : 0;
  const chronicleCoins = normalized.chronicleCoins + Math.max(0, Math.round(event.coinGain || 0)) + levelUpCoinBonus;

  let currentStreak = normalized.currentStreak;
  let bestStreak = normalized.bestStreak;
  let lastPlayedDate = normalized.lastPlayedDate;

  if (event.touchDailyStreak) {
    const today = todayKey();
    if (lastPlayedDate !== today) {
      currentStreak = lastPlayedDate === yesterdayKey() ? currentStreak + 1 : 1;
      lastPlayedDate = today;
      bestStreak = Math.max(bestStreak, currentStreak);
    }
  }

  let winStreak = normalized.winStreak;
  let bestWinStreak = normalized.bestWinStreak;
  if (event.won === true) {
    winStreak += 1;
    bestWinStreak = Math.max(bestWinStreak, winStreak);
  } else if (event.won === false) {
    winStreak = 0;
  }

  const defeatedBots = { ...normalized.defeatedBots };
  let highestUnlockedBot = Math.max(3, normalized.highestUnlockedBot || 3);
  if (event.defeatedBotId && event.won) {
    defeatedBots[event.defeatedBotId] = (defeatedBots[event.defeatedBotId] || 0) + 1;
    if (event.botRankNumber) {
      // Defeating a bot unlocks the next 2 challengers in the ladder!
      highestUnlockedBot = Math.min(50, Math.max(highestUnlockedBot, event.botRankNumber + 2));
    }
  }

  const newlyCompletedQuests: DailyQuest[] = [];
  const kinds = new Set(event.questKinds || []);
  const dailyQuests = normalized.dailyQuests.map((q) => {
    if (q.progress >= q.target || !kinds.has(q.kind)) return q;
    const nextProg = Math.min(q.target, q.progress + 1);
    const updated = { ...q, progress: nextProg };
    if (nextProg >= q.target && q.progress < q.target) {
      newlyCompletedQuests.push(updated);
    }
    return updated;
  });

  return {
    nextProfile: {
      ...normalized,
      xp,
      level: nextLevelInfo.level,
      chronicleCoins,
      currentStreak,
      bestStreak,
      winStreak,
      bestWinStreak,
      lastPlayedDate,
      defeatedBots,
      highestUnlockedBot,
      dailyQuests,
    },
    leveledUp: nextLevelInfo.level > prevLevel,
    newLevel: nextLevelInfo.level,
    newlyCompletedQuests,
  };
}
