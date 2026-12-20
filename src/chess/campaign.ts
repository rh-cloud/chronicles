import type { CampaignLevel } from '../types/chess';
import { BOTS } from './bots';
import { ENVIRONMENTS } from '../three/environments';
import { PIECE_COLLECTIONS } from '../three/catalog';

const REALMS = [
  { name: 'Courtyard of Pawns', env: 'royal-medieval-kingdom', set: 'royal-classic' },
  { name: 'Iron Garrison', env: 'dark-academia-library', set: 'wooden-heritage' },
  { name: 'Silver Cloister', env: 'marble-royal-hall', set: 'marble-sculptures' },
  { name: 'Emerald Citadel', env: 'cherry-blossom-garden', set: 'japanese-samurai' },
  { name: 'Gilded Solar Hall', env: 'pharaohs-golden-palace', set: 'egyptian-pharaohs' },
  { name: 'Platinum Bastion', env: 'frozen-northern-citadel', set: 'ice-kingdom' },
  { name: 'Sapphire Spire', env: 'celestial-star-temple', set: 'obsidian-collection' },
  { name: 'Obsidian Court', env: 'marble-royal-hall', set: 'obsidian-collection' },
  { name: 'Crimson Sanctuary', env: 'pharaohs-golden-palace', set: 'egyptian-pharaohs' },
  { name: 'Chronicle Throne', env: 'celestial-star-temple', set: 'eternal-champions' },
];

const CLOCK_ROTATION = [
  'rapid-10-0',
  'rapid-10-0',
  'blitz-5-0',
  'blitz-5-0',
  'blitz-3-2',
  'rapid-10-0',
  'blitz-3-0',
  'blitz-5-0',
  'blitz-3-2',
  'blitz-3-0',
];

const STAGE_TITLES = [
  'Opening Skirmish',
  'Center Duel',
  'Vanguard Trial',
  'Knight’s Gambit',
  'Fortress Gate',
  'Diagonal Siege',
  'Tactical Crossroad',
  'Time Crunch',
  'Inner Sanctum',
  'Realm Sovereign',
];

export const CAMPAIGN_REALMS = REALMS.map((r, i) => ({
  index: i,
  name: r.name,
  startLevel: i * 10 + 1,
  endLevel: i * 10 + 10,
}));

function safeEnvId(preferred: string, fallbackIdx: number): string {
  return ENVIRONMENTS.find((e) => e.id === preferred)?.id || ENVIRONMENTS[fallbackIdx % ENVIRONMENTS.length].id;
}

function safeSetId(preferred: string, fallbackIdx: number): string {
  return PIECE_COLLECTIONS.find((p) => p.id === preferred)?.id || PIECE_COLLECTIONS[fallbackIdx % PIECE_COLLECTIONS.length].id;
}

// 100 handcrafted progressive Campaign Levels across 10 themed Realms (10 levels per realm)
export const CAMPAIGN_LEVELS: CampaignLevel[] = Array.from({ length: 100 }, (_, i) => {
  const level = i + 1;
  const realmIndex = Math.floor(i / 10);
  const stageIndex = i % 10;
  const realm = REALMS[realmIndex];
  const isBoss = stageIndex === 9;
  const botIdx = Math.min(BOTS.length - 1, Math.floor(i / 2));
  const bot = BOTS[botIdx];

  // Time controls tighten on later realms and boss stages
  const timeControlId = isBoss
    ? realmIndex >= 6
      ? 'bullet-2-1'
      : realmIndex >= 3
        ? 'blitz-3-0'
        : 'blitz-5-0'
    : CLOCK_ROTATION[(stageIndex + realmIndex) % CLOCK_ROTATION.length];

  const coinReward = Math.round(30 + level * 4.5 + (isBoss ? 120 : 0));
  const xpReward = Math.round(45 + level * 3.5 + (isBoss ? 90 : 0));
  const objective = isBoss
    ? `Defeat Realm Boss ${bot.name} before time expires`
    : stageIndex % 3 === 0
      ? `Win cleanly against ${bot.name} as White`
      : stageIndex % 3 === 1
        ? `Break ${bot.name}’s opening with Black`
        : `Outplay ${bot.name} under time control`;

  return {
    level,
    realmIndex,
    realmName: realm.name,
    title: `${STAGE_TITLES[stageIndex]}${isBoss ? ' (Boss)' : ''}`,
    botId: bot.id,
    timeControlId,
    playerColor: stageIndex % 3 === 1 ? 'b' : stageIndex % 3 === 2 ? 'random' : 'w',
    environmentId: safeEnvId(realm.env, realmIndex * 5 + stageIndex),
    pieceSetId: safeSetId(realm.set, realmIndex * 4 + stageIndex),
    isBoss,
    coinReward,
    xpReward,
    objective,
  };
});

export function getCampaignLevel(level: number): CampaignLevel {
  if (level > 100) return buildEndlessLevel(level - 100);
  return CAMPAIGN_LEVELS[Math.max(0, Math.min(CAMPAIGN_LEVELS.length - 1, level - 1))];
}

// Endless Ascent (Floor 1+ -> infinitely scaling challenge beyond Level 100!)
export function buildEndlessLevel(floor: number): CampaignLevel {
  const safeFloor = Math.max(1, Math.floor(floor));
  const botIdx = Math.min(BOTS.length - 1, 12 + Math.floor((safeFloor - 1) * 1.6));
  const bot = BOTS[botIdx];
  const env = ENVIRONMENTS[(safeFloor * 3) % ENVIRONMENTS.length];
  const set = PIECE_COLLECTIONS[(safeFloor * 5) % PIECE_COLLECTIONS.length];
  const timeControlId =
    safeFloor >= 20 ? 'bullet-1-0' : safeFloor >= 10 ? 'bullet-2-1' : safeFloor >= 5 ? 'blitz-3-0' : 'blitz-3-2';
  const coinReward = Math.round(140 + safeFloor * 28);
  const xpReward = Math.round(120 + safeFloor * 22);

  return {
    level: 100 + safeFloor,
    realmIndex: 9,
    realmName: 'Endless Ascent',
    title: `Endless Floor ${safeFloor}`,
    botId: bot.id,
    timeControlId,
    playerColor: safeFloor % 2 === 0 ? 'b' : 'w',
    environmentId: env.id,
    pieceSetId: set.id,
    isBoss: safeFloor % 5 === 0,
    coinReward,
    xpReward,
    objective: `Survive Floor ${safeFloor} against ${bot.name} (${bot.rating}) — streak bonus active!`,
  };
}
