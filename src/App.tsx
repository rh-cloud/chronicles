import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Swords,
  Puzzle,
  GraduationCap,
  ShoppingBag,
  User,
  Volume2,
  VolumeX,
  Flame,
  Coins,
  Map,
  Users,
  Box,
  LayoutGrid,
} from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  type AvatarFrame,
  type CampaignLevel,
  type GameSummary,
  type NavSection,
  type UserProfile,
  type UserSettings,
} from './types/chess';
import { getBotById } from './chess/bots';
import { getCampaignLevel } from './chess/campaign';
import {
  calculateEloDelta,
  computeStarterCoinReward,
  getRankTier,
  STARTING_ELO,
} from './chess/ranking';
import {
  applyProgressionEvent,
  computeLevelState,
  ensureProfileProgression,
  STARTER_OWNED_IDS,
} from './chess/progression';
import { chessAudio } from './audio/chessAudio';
import { AvatarBadge } from './components/AvatarBadge';
import { ChessBoard3D } from './components/ChessBoard3D';
import { ChessBoard2D } from './components/ChessBoard2D';
import { PlayView, type PlayLaunchContext } from './components/PlayView';
import { CampaignView } from './components/CampaignView';
import { PuzzlesView } from './components/PuzzlesView';
import { LearnView } from './components/LearnView';
import { StoreView } from './components/StoreView';
import { ProfileView } from './components/EcosystemViews';
import { PostGameAnalysis } from './components/PostGameAnalysis';

const SETTINGS_KEY = 'chronicle_settings_v2';
const PROFILE_KEY = 'chronicle_player_profile_v2';
const GAMES_KEY = 'chronicle_games_v2';

interface ToastState {
  id: number;
  title: string;
  subtitle?: string;
  accent: 'gold' | 'emerald' | 'crimson';
}

function makeStarterProfile(): UserProfile {
  return ensureProfileProgression({
    id: 'local-player',
    username: 'Challenger',
    bio: 'Climbing from Bronze Pawn to Grandmaster.',
    country: '',
    joinedAt: Date.now(),
    membership: 'Free',
    ratings: {
      rapid: STARTING_ELO,
      blitz: STARTING_ELO,
      bullet: STARTING_ELO,
      daily: STARTING_ELO,
      puzzle: 600,
      chess960: STARTING_ELO,
    },
    peakRating: STARTING_ELO,
    wins: 0,
    losses: 0,
    draws: 0,
    puzzleSolved: 0,
    puzzleAttempted: 0,
    puzzleStreak: 0,
    bestPuzzleRush: 0,
    completedLessons: [],
    ownedCosmetics: [...STARTER_OWNED_IDS],
    wishlist: [],
    chronicleCoins: 120,
    isGuest: true,
    highestUnlockedBot: 3,
    campaignLevelReached: 1,
    campaignStars: {},
    endlessFloor: 1,
    bestEndlessFloor: 0,
    endlessStreak: 0,
  });
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeNav, setActiveNav] = useState<NavSection>('home');
  const [launchContext, setLaunchContext] = useState<PlayLaunchContext>({ mode: 'bot' });
  const [profileInitialTab, setProfileInitialTab] = useState<'overview' | 'quests' | 'avatar' | 'archive' | 'settings'>('overview');
  const [analyzingGame, setAnalyzingGame] = useState<GameSummary | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [settings, setSettings] = useState<UserSettings>(() => loadJson(SETTINGS_KEY, DEFAULT_SETTINGS));
  const [profile, setProfile] = useState<UserProfile>(() =>
    ensureProfileProgression(loadJson(PROFILE_KEY, makeStarterProfile()))
  );
  const profileRef = useRef<UserProfile>(profile);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const [games, setGames] = useState<GameSummary[]>(() => {
    try {
      const raw = localStorage.getItem(GAMES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((title: string, subtitle?: string, accent: ToastState['accent'] = 'gold') => {
    setToast({ id: Date.now() + Math.random(), title, subtitle, accent });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3600);
  }, []);

  // Persist settings & audio preferences
  useEffect(() => {
    chessAudio.enabled = settings.soundEnabled;
    chessAudio.masterVolume = settings.masterVolume;
    chessAudio.moveVolume = settings.moveSoundVolume;
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
    document.documentElement.classList.toggle('high-contrast', settings.highContrast);
  }, [settings]);

  // Persist profile locally
  useEffect(() => {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
  }, [profile]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const updateSettings = useCallback((partial: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const handleSaveGame = useCallback(
    (game: GameSummary): { eloDelta?: number; coinsEarned?: number; xpEarned?: number } => {
      setGames((prev) => {
        const next = [game, ...prev.filter((g) => g.id !== game.id)].slice(0, 120);
        try {
          localStorage.setItem(GAMES_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });

      if (game.opponentType === 'local' || game.result === '*') {
        return {};
      }

      const prev = ensureProfileProgression(profileRef.current);
      const won =
        (game.playerColor === 'w' && game.result === '1-0') ||
        (game.playerColor === 'b' && game.result === '0-1');
      const drew = game.result === '1/2-1/2';
      const bot = getBotById(game.botId);

      const score: 1 | 0.5 | 0 = won ? 1 : drew ? 0.5 : 0;
      const oldTier = getRankTier(prev.ratings.rapid);
      const eloDelta = calculateEloDelta(prev.ratings.rapid, bot.rating, score, prev.winStreak + (won ? 1 : 0));
      const newRating = Math.max(STARTING_ELO, prev.ratings.rapid + eloDelta);
      const newTier = getRankTier(newRating);
      const rankedUp = newTier.minRating > oldTier.minRating;

      const isFirstBotWin = won && !(prev.defeatedBots[bot.id] > 0);
      let coinsEarned = won
        ? computeStarterCoinReward(bot.rating, isFirstBotWin, prev.winStreak + 1)
        : drew
          ? Math.round(bot.coinReward * 0.35)
          : 15;
      let xpEarned = won ? 115 + Math.round(bot.rankNumber * 4) : drew ? 55 : 30;

      // Campaign & Endless progression bonuses
      let campaignLevelReached = prev.campaignLevelReached;
      const campaignStars = { ...prev.campaignStars };
      let endlessFloor = prev.endlessFloor;
      let bestEndlessFloor = prev.bestEndlessFloor;
      let endlessStreak = prev.endlessStreak;

      if (game.campaignLevel && won) {
        const lvlObj = getCampaignLevel(game.campaignLevel);
        coinsEarned += lvlObj.coinReward;
        xpEarned += lvlObj.xpReward;
        const stars = game.moves.length <= 28 ? 3 : game.moves.length <= 44 ? 2 : 1;
        campaignStars[game.campaignLevel] = Math.max(campaignStars[game.campaignLevel] || 0, stars);
        if (game.campaignLevel < 100) {
          campaignLevelReached = Math.max(campaignLevelReached, game.campaignLevel + 1);
        }
      }

      if (game.endlessFloor) {
        if (won) {
          endlessStreak += 1;
          const mult = 1 + Math.min(2, (endlessStreak - 1) * 0.25);
          coinsEarned = Math.round(coinsEarned * mult);
          xpEarned = Math.round(xpEarned * mult);
          endlessFloor = game.endlessFloor + 1;
          bestEndlessFloor = Math.max(bestEndlessFloor, game.endlessFloor);
        } else if (!drew) {
          endlessStreak = 0;
        }
      }

      if (rankedUp) coinsEarned += newTier.coinBonus;

      const base: UserProfile = {
        ...prev,
        wins: prev.wins + (won ? 1 : 0),
        draws: prev.draws + (drew ? 1 : 0),
        losses: prev.losses + (!won && !drew ? 1 : 0),
        peakRating: Math.max(prev.peakRating, newRating),
        ratings: { ...prev.ratings, rapid: newRating },
        campaignLevelReached,
        campaignStars,
        endlessFloor,
        bestEndlessFloor,
        endlessStreak,
      };

      const questKinds: Array<'play_game' | 'win_game' | 'defeat_bot'> = ['play_game'];
      if (won) questKinds.push('win_game', 'defeat_bot');

      const result = applyProgressionEvent(base, {
        xpGain: xpEarned,
        coinGain: coinsEarned,
        questKinds,
        won,
        defeatedBotId: won ? bot.id : undefined,
        botRankNumber: won ? bot.rankNumber : undefined,
        touchDailyStreak: true,
      });

      profileRef.current = result.nextProfile;
      setProfile(result.nextProfile);

      if (rankedUp) {
        chessAudio.playLevelUp();
        showToast(
          `Rank Up! ${newTier.name}`,
          `+${newTier.coinBonus} bonus Gold · Now ${newRating} Elo`,
          'gold'
        );
      } else if (result.leveledUp) {
        chessAudio.playLevelUp();
        showToast(`Level Up! Lv.${result.newLevel}`, `+${coinsEarned} Gold · ${eloDelta >= 0 ? `+${eloDelta}` : eloDelta} Elo`, 'gold');
      } else if (result.newlyCompletedQuests.length > 0) {
        chessAudio.playQuestClaim();
        showToast('Daily Quest Ready!', result.newlyCompletedQuests[0].title, 'emerald');
      } else if (won) {
        chessAudio.playXpGain();
        showToast(
          `Victory! +${coinsEarned} Gold`,
          `${eloDelta >= 0 ? `+${eloDelta}` : eloDelta} Elo · +${xpEarned} XP`,
          'emerald'
        );
      }

      return { eloDelta, coinsEarned, xpEarned };
    },
    [showToast]
  );

  const handlePuzzleResult = useCallback(
    (solved: boolean, ratingDelta: number, bestRush?: number) => {
      const prev = profileRef.current;
      const base: UserProfile = {
        ...prev,
        puzzleAttempted: prev.puzzleAttempted + 1,
        puzzleSolved: prev.puzzleSolved + (solved ? 1 : 0),
        puzzleStreak: solved ? prev.puzzleStreak + 1 : 0,
        bestPuzzleRush: bestRush !== undefined ? Math.max(prev.bestPuzzleRush, bestRush) : prev.bestPuzzleRush,
        ratings: {
          ...prev.ratings,
          puzzle: Math.max(400, Math.min(3200, Math.round(prev.ratings.puzzle + ratingDelta))),
        },
      };
      if (solved) {
        const res = applyProgressionEvent(base, {
          xpGain: 30,
          coinGain: 25,
          questKinds: ['solve_puzzle'],
          touchDailyStreak: true,
        });
        profileRef.current = res.nextProfile;
        setProfile(res.nextProfile);
        chessAudio.playXpGain();
        showToast('+25 Gold · +30 XP', 'Puzzle solved!', 'emerald');
      } else {
        profileRef.current = base;
        setProfile(base);
      }
    },
    [showToast]
  );

  const handleCompleteLesson = useCallback(
    (lessonId: string) => {
      const prev = profileRef.current;
      if (prev.completedLessons.includes(lessonId)) return;
      const base: UserProfile = {
        ...prev,
        completedLessons: [...prev.completedLessons, lessonId],
      };
      const res = applyProgressionEvent(base, {
        xpGain: 45,
        coinGain: 40,
        questKinds: ['complete_lesson'],
        touchDailyStreak: true,
      });
      profileRef.current = res.nextProfile;
      setProfile(res.nextProfile);
      chessAudio.playXpGain();
      showToast('+40 Gold · +45 XP', 'Lesson completed!', 'emerald');
    },
    [showToast]
  );

  const handleClaimQuest = useCallback(
    (questId: string) => {
      const prev = ensureProfileProgression(profileRef.current);
      const target = prev.dailyQuests.find((q) => q.id === questId);
      if (!target || target.claimed || target.progress < target.target) return;
      const dailyQuests = prev.dailyQuests.map((q) => (q.id === questId ? { ...q, claimed: true } : q));
      const res = applyProgressionEvent(
        { ...prev, dailyQuests },
        { xpGain: target.xpReward, coinGain: target.coinReward }
      );
      profileRef.current = res.nextProfile;
      setProfile(res.nextProfile);
      chessAudio.playQuestClaim();
      showToast(`+${target.coinReward} Gold · +${target.xpReward} XP`, target.title, 'emerald');
    },
    [showToast]
  );

  const handleBuyCosmetic = useCallback(
    (id: string, price: number, name: string) => {
      const prev = ensureProfileProgression(profileRef.current);
      if (prev.ownedCosmetics.includes(id) || prev.chronicleCoins < price) return;
      const next: UserProfile = {
        ...prev,
        chronicleCoins: prev.chronicleCoins - price,
        ownedCosmetics: [...prev.ownedCosmetics, id],
      };
      profileRef.current = next;
      setProfile(next);
      chessAudio.playQuestClaim();
      showToast(`Purchased ${name}!`, `-${price} Gold · Ready to equip`, 'gold');
    },
    [showToast]
  );

  const handleToggleWishlist = useCallback((id: string) => {
    const prev = profileRef.current;
    const wishlist = prev.wishlist.includes(id) ? prev.wishlist.filter((x) => x !== id) : [...prev.wishlist, id];
    const next = { ...prev, wishlist };
    profileRef.current = next;
    setProfile(next);
  }, []);

  const handleUpdateAvatar = useCallback(
    (patch: { avatarUrl: string; avatarPresetId: string; avatarFrame: AvatarFrame }) => {
      const next: UserProfile = { ...profileRef.current, ...patch };
      profileRef.current = next;
      setProfile(next);
      showToast('Profile Photo Updated', undefined, 'emerald');
    },
    [showToast]
  );

  const handleStartCampaignLevel = useCallback((level: CampaignLevel, isEndless: boolean) => {
    setLaunchContext({ mode: isEndless ? 'endless' : 'campaign', level, botId: level.botId });
    setActiveNav('play');
  }, []);

  const handleAdvanceLevel = useCallback((nextLevelNum: number, isEndless: boolean) => {
    const lvl = isEndless ? getCampaignLevel(nextLevelNum) : getCampaignLevel(Math.min(100, nextLevelNum));
    setLaunchContext({ mode: isEndless ? 'endless' : 'campaign', level: lvl, botId: lvl.botId });
    setActiveNav('play');
  }, []);

  const levelInfo = computeLevelState(profile.xp || 0);
  const rankTier = getRankTier(profile.ratings.rapid);
  const completedQuestsCount = (profile.dailyQuests || []).filter((q) => q.progress >= q.target).length;
  const totalQuestsCount = Math.max(1, (profile.dailyQuests || []).length);

  const navItems: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'play', label: 'Play', icon: Swords },
    { id: 'campaign', label: 'Levels', icon: Map },
    { id: 'puzzles', label: 'Puzzles', icon: Puzzle },
    { id: 'learn', label: 'Learn', icon: GraduationCap },
    { id: 'store', label: 'Shop', icon: ShoppingBag },
  ];

  return (
    <div className="h-[100dvh] w-full flex flex-col overflow-hidden bg-[#0d0f14] text-[#ede9df]">
      {/* TOP NAVIGATION BAR */}
      <header className="min-h-14 shrink-0 px-2.5 sm:px-4 lg:px-6 pt-[env(safe-area-inset-top)] bg-[#10131a] border-b border-[#ede9df]/10 flex items-center justify-between gap-2 z-30">
        <button
          type="button"
          onClick={() => setActiveNav('home')}
          className="font-display text-base sm:text-lg tracking-wider text-[#ede9df] hover:text-[#c8a256] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Chronicle
        </button>

        <nav className="hidden md:flex items-center gap-1">
          {navItems.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveNav(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-[#c8a256] bg-[#c8a256]/12' : 'text-[#a5abb8] hover:text-[#ede9df]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Compact Global 3D / 2D Switch — Visible on ALL devices */}
          <div className="flex p-0.5 rounded-lg bg-[#171c28] border border-[#ede9df]/12">
            <button
              type="button"
              onClick={() => updateSettings({ renderMode: '3d' })}
              className={`px-1.5 sm:px-2 py-1 rounded text-[10px] sm:text-[11px] font-bold cursor-pointer transition-colors ${
                settings.renderMode === '3d' ? 'bg-[#c8a256] text-[#111318]' : 'text-[#989eab] hover:text-[#ede9df]'
              }`}
            >
              3D
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ renderMode: '2d' })}
              className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                settings.renderMode === '2d' ? 'bg-[#c8a256] text-[#111318]' : 'text-[#989eab] hover:text-[#ede9df]'
              }`}
            >
              2D
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveNav('store')}
            className="px-2.5 py-1 rounded-lg bg-[#1d1912] border border-[#c8a256]/35 text-xs font-mono-num font-bold text-[#f0cf7d] inline-flex items-center gap-1 cursor-pointer"
            title="Gold Coin Shop"
          >
            <Coins className="w-3.5 h-3.5" />
            <span>{profile.chronicleCoins}</span>
          </button>

          <button
            type="button"
            onClick={() => updateSettings({ soundEnabled: !settings.soundEnabled })}
            title={settings.soundEnabled ? 'Mute audio' : 'Unmute audio'}
            className="p-2 rounded-lg text-[#989eab] hover:text-[#ede9df] cursor-pointer"
          >
            {settings.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setProfileInitialTab('overview');
              setActiveNav('profile');
            }}
            className="pl-1 pr-2.5 py-1 rounded-lg bg-[#1c202c] hover:bg-[#272c3d] text-xs font-semibold text-[#ede9df] flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <AvatarBadge src={profile.avatarUrl} name={profile.username} frame={profile.avatarFrame} size="xs" />
            <span className="hidden lg:inline">{profile.username}</span>
          </button>
        </div>
      </header>

      {/* FLOATING REWARD / RANK / PURCHASE TOAST */}
      {toast && (
        <div
          key={toast.id}
          className={`fixed top-16 right-4 z-50 pointer-events-none px-4 py-2.5 rounded-xl border bg-[#121621]/95 shadow-2xl anim-toast-pop ${
            toast.accent === 'emerald'
              ? 'border-[#57b887]/50'
              : toast.accent === 'crimson'
                ? 'border-[#dc5850]/50'
                : 'border-[#c8a256]/55'
          }`}
        >
          <div
            className={`text-xs font-bold tracking-wide ${
              toast.accent === 'emerald'
                ? 'text-[#73dba7]'
                : toast.accent === 'crimson'
                  ? 'text-[#f08178]'
                  : 'text-[#e8c670]'
            }`}
          >
            {toast.title}
          </div>
          {toast.subtitle && <div className="text-[11px] text-[#cfd3dc] mt-0.5">{toast.subtitle}</div>}
        </div>
      )}

      {/* MAIN VIEWPORT */}
      <main className="flex-1 min-h-0 overflow-hidden relative">
        {activeNav === 'home' && (
          <div className="relative h-full w-full overflow-hidden">
            {/* Full-bleed live board behind Home hero — SWITCHES GLOBALLY BETWEEN 3D & 2D! */}
            {settings.renderMode === '3d' ? (
              <div className="absolute inset-0">
                <ChessBoard3D
                  fen="r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4"
                  orientation="w"
                  selectedSquare={null}
                  legalTargets={[]}
                  lastMove={{ from: 'f1', to: 'c4' }}
                  onSquareClick={() => {}}
                  whitePieceSetId={settings.whitePieceSetId}
                  blackPieceSetId={settings.blackPieceSetId}
                  environmentId={settings.environmentId}
                  cameraPreset="cinematic"
                  animationIntensity="cinematic"
                  graphicsQuality={settings.graphicsQuality}
                  showLegalMoves={false}
                  showLastMove
                  showCoordinates={false}
                  ambientEffects={settings.ambientEffects}
                  brightness={settings.brightness}
                  pieceScale={1}
                  reducedMotion={settings.reducedMotion}
                  autoOrbitPreview
                  interactive={false}
                  className="w-full h-full"
                />
              </div>
            ) : (
              <div className="absolute inset-0 bg-[#0b0e15] flex items-center justify-center lg:justify-end p-4 lg:pr-16 pointer-events-none">
                <div className="w-full max-w-[420px] lg:max-w-[520px] opacity-35 lg:opacity-90">
                  <ChessBoard2D
                    fen="r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4"
                    orientation="w"
                    selectedSquare={null}
                    legalTargets={[]}
                    lastMove={{ from: 'f1', to: 'c4' }}
                    onSquareClick={() => {}}
                    showLegalMoves={false}
                    showLastMove
                    showCoordinates
                    theme={settings.boardColorTheme2D}
                    reducedMotion={settings.reducedMotion}
                  />
                </div>
              </div>
            )}

            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: 'linear-gradient(90deg, rgba(10,12,18,0.94) 0%, rgba(10,12,18,0.68) 48%, rgba(10,12,18,0.18) 100%)',
              }}
            />

            <div className="relative z-10 h-full overflow-y-auto flex flex-col justify-center px-5 sm:px-10 lg:px-16 py-6 max-w-2xl">
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold tracking-wide text-[#f2eee4] leading-tight">
                Chronicle
              </h1>
              <p className="font-display text-lg sm:text-xl text-[#c8a256] tracking-widest mt-1">
                Rise from Bronze Pawn to Grandmaster
              </p>
              <p className="text-sm sm:text-base text-[#cfd3dc] mt-4 max-w-lg leading-relaxed">
                Battle 50 strategic ranked bots, conquer 100 campaign levels plus Endless Ascent, challenge friends in Local 2P, earn Gold Coins for the shop, and analyze every match in full detail.
              </p>

              {/* Prominent Home Global 3D / 2D Mode Switch */}
              <div className="mt-6 flex items-center gap-3">
                <div className="inline-flex p-1 rounded-xl bg-[#121622]/92 border border-[#c8a256]/35">
                  <button
                    type="button"
                    onClick={() => updateSettings({ renderMode: '3d' })}
                    className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                      settings.renderMode === '3d'
                        ? 'bg-[#c8a256] text-[#111318] shadow-lg'
                        : 'text-[#b8bcc7] hover:text-[#ede9df]'
                    }`}
                  >
                    <Box className="w-3.5 h-3.5" />
                    <span>3D Mode</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSettings({ renderMode: '2d' })}
                    className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                      settings.renderMode === '2d'
                        ? 'bg-[#c8a256] text-[#111318] shadow-lg'
                        : 'text-[#b8bcc7] hover:text-[#ede9df]'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>2D Mode</span>
                  </button>
                </div>
                <span className="text-[11px] text-[#989eab]">Applies across the entire game</span>
              </div>

              <div className="flex flex-wrap items-center gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setLaunchContext({ mode: 'bot' });
                    setActiveNav('play');
                  }}
                  className="px-7 py-3 rounded-xl bg-[#c8a256] hover:bg-[#e3be6c] text-[#111318] font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  Play 50 Bots
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav('campaign')}
                  className="px-5 py-3 rounded-xl bg-[#161a24]/92 hover:bg-[#222838] border border-[#c8a256]/40 text-[#f0cf7d] font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-2"
                >
                  <Map className="w-4 h-4" />
                  <span>100 Levels & Endless</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLaunchContext({ mode: 'local' });
                    setActiveNav('play');
                  }}
                  className="px-5 py-3 rounded-xl bg-[#161a24]/92 hover:bg-[#222838] border border-[#ede9df]/20 text-[#ede9df] font-medium text-sm transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-2"
                >
                  <Users className="w-4 h-4 text-[#c8a256]" />
                  <span>Local 2P</span>
                </button>
              </div>

              {/* Compact Rank & Progression Card */}
              <button
                type="button"
                onClick={() => {
                  setProfileInitialTab('quests');
                  setActiveNav('profile');
                }}
                className="mt-7 w-full max-w-md text-left py-3 px-4 rounded-xl bg-[#10131a]/88 hover:bg-[#171c28] border border-[#ede9df]/12 transition-colors cursor-pointer space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num">
                  <span style={{ color: rankTier.color }} className="font-bold">
                    {rankTier.glyph} {rankTier.name} ({profile.ratings.rapid} Elo)
                  </span>
                  <span className="flex items-center gap-2.5 text-[#cfd3dc]">
                    <span className="inline-flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5 text-[#e87846]" />
                      {profile.currentStreak}d
                    </span>
                    <span aria-hidden="true" className="text-[#565d70]">·</span>
                    <span>{completedQuestsCount}/{totalQuestsCount} quests</span>
                    <span aria-hidden="true" className="text-[#565d70]">·</span>
                    <span>Lv.{levelInfo.level}</span>
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#1e2331] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#c8a256] to-[#f0cf7d] transition-transform duration-300 origin-left"
                    style={{ transform: `scaleX(${Math.max(0.03, levelInfo.percent / 100)})` }}
                  />
                </div>
              </button>
            </div>
          </div>
        )}

        {activeNav === 'play' && (
          <PlayView
            settings={settings}
            onUpdateSettings={updateSettings}
            profile={profile}
            onSaveGame={handleSaveGame}
            onAnalyzeGame={(g) => setAnalyzingGame(g)}
            onAdvanceLevel={handleAdvanceLevel}
            launchContext={launchContext}
          />
        )}

        {activeNav === 'campaign' && (
          <CampaignView profile={profile} onStartLevel={handleStartCampaignLevel} />
        )}

        {activeNav === 'puzzles' && (
          <div className={`h-full ${settings.reducedMotion ? '' : 'anim-view-enter'}`}>
            <PuzzlesView settings={settings} profile={profile} onPuzzleResult={handlePuzzleResult} />
          </div>
        )}

        {activeNav === 'learn' && (
          <div className={`h-full ${settings.reducedMotion ? '' : 'anim-view-enter'}`}>
            <LearnView settings={settings} profile={profile} onCompleteLesson={handleCompleteLesson} />
          </div>
        )}

        {activeNav === 'store' && (
          <StoreView
            settings={settings}
            onUpdateSettings={updateSettings}
            profile={profile}
            onBuyCosmetic={handleBuyCosmetic}
            onToggleWishlist={handleToggleWishlist}
          />
        )}

        {activeNav === 'profile' && (
          <ProfileView
            key={profileInitialTab}
            profile={profile}
            settings={settings}
            games={games}
            initialSubTab={profileInitialTab}
            onUpdateSettings={updateSettings}
            onAnalyzeGame={(g) => setAnalyzingGame(g)}
            onClaimQuest={handleClaimQuest}
            onUpdateAvatar={handleUpdateAvatar}
            onChallengeBot={(botId) => {
              setLaunchContext({ mode: 'bot', botId });
              setActiveNav('play');
            }}
          />
        )}
      </main>

      {/* POST-GAME ENGINE ANALYSIS OVERLAY (Replaces dedicated Analysis page) */}
      {analyzingGame && (
        <PostGameAnalysis
          game={analyzingGame}
          settings={settings}
          onClose={() => setAnalyzingGame(null)}
        />
      )}

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav className="md:hidden shrink-0 min-h-14 pb-[env(safe-area-inset-bottom)] bg-[#10131a] border-t border-[#ede9df]/10 grid grid-cols-6 items-center z-30">
        {([
          { id: 'play', label: 'Play', icon: Swords },
          { id: 'campaign', label: 'Levels', icon: Map },
          { id: 'puzzles', label: 'Puzzle', icon: Puzzle },
          { id: 'learn', label: 'Learn', icon: GraduationCap },
          { id: 'store', label: 'Shop', icon: ShoppingBag },
          { id: 'profile', label: 'Me', icon: User },
        ] as const).map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'profile') setProfileInitialTab('overview');
                setActiveNav(item.id);
              }}
              className={`min-w-0 py-1.5 flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer touch-manipulation ${
                active ? 'text-[#c8a256]' : 'text-[#8f96a6]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
