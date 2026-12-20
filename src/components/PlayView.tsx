import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  RotateCcw,
  Flag,
  Undo2,
  FlipVertical2,
  Cpu,
  Users,
  Sparkles,
  Lock,
  Crown,
  Coins,
  Swords,
  ChevronRight,
  Infinity as InfinityIcon,
  Search,
} from 'lucide-react';
import {
  TIME_CONTROLS,
  type BotDefinition,
  type CameraPreset,
  type CampaignLevel,
  type ChessVariant,
  type GameSummary,
  type MoveRecord,
  type PieceColor,
  type PieceType,
  type UserProfile,
  type UserSettings,
} from '../types/chess';
import {
  CHESS_VARIANTS,
  computeMaterialAndCaptured,
  createInitialFenForVariant,
  evaluateGameOutcome,
  getLegalDestinations,
  isPromotionMove,
} from '../chess/rules';
import { detectOpening } from '../chess/openings';
import { BOTS, getBotById } from '../chess/bots';
import { getRankTier, isBotUnlocked, RANK_TIERS } from '../chess/ranking';
import { pickBotMove } from '../chess/engine';
import { QUICK_EMOJIS } from '../chess/progression';
import { ChessBoard3D } from './ChessBoard3D';
import { ChessBoard2D } from './ChessBoard2D';
import { AvatarBadge } from './AvatarBadge';
import { chessAudio } from '../audio/chessAudio';

interface FloatingEmoji {
  id: number;
  emoji: string;
  side: 'top' | 'bottom';
  drift: number;
}

export interface PlayLaunchContext {
  mode: 'bot' | 'local' | 'campaign' | 'endless';
  botId?: string;
  level?: CampaignLevel;
}

interface PlayViewProps {
  settings: UserSettings;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  profile: UserProfile;
  onSaveGame: (game: GameSummary) => { eloDelta?: number; coinsEarned?: number; xpEarned?: number };
  onAnalyzeGame: (game: GameSummary) => void;
  onAdvanceLevel?: (nextLevel: number, isEndless: boolean) => void;
  launchContext: PlayLaunchContext;
}

const CAMERA_PRESETS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'classic', label: 'Classic' },
  { id: 'isometric', label: 'Isometric' },
  { id: 'top', label: 'Top' },
];

const PIECE_MINI: Record<PieceType, string> = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };

function formatClock(ms: number): string {
  if (ms <= 0 && ms !== 0) return '0:00';
  const clamped = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const PlayView: React.FC<PlayViewProps> = ({
  settings,
  onUpdateSettings,
  profile,
  onSaveGame,
  onAnalyzeGame,
  onAdvanceLevel,
  launchContext,
}) => {
  const [playMode, setPlayMode] = useState<'bot' | 'local' | 'campaign' | 'endless'>(launchContext.mode);
  const [selectedBot, setSelectedBot] = useState<BotDefinition>(() =>
    launchContext.level ? getBotById(launchContext.level.botId) : getBotById(launchContext.botId)
  );
  const [activeLevel, setActiveLevel] = useState<CampaignLevel | null>(launchContext.level || null);
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [botSearch, setBotSearch] = useState('');
  const [variant, setVariant] = useState<ChessVariant>('standard');
  const [timeControlId, setTimeControlId] = useState<string>(launchContext.level?.timeControlId || 'blitz-5-0');
  const [playerColor, setPlayerColor] = useState<PieceColor>('w');
  const [orientation, setOrientation] = useState<PieceColor>('w');
  const [autoFlipLocal, setAutoFlipLocal] = useState(true);
  const [localWhiteName, setLocalWhiteName] = useState(profile.username || 'Player 1');
  const [localBlackName, setLocalBlackName] = useState('Player 2');

  const [inGame, setInGame] = useState(Boolean(launchContext.level));
  const chessRef = useRef<Chess>(new Chess());
  const initialFenRef = useRef<string>(chessRef.current.fen());
  const [fen, setFen] = useState(chessRef.current.fen());
  const [moves, setMoves] = useState<MoveRecord[]>([]);
  const [selectedSq, setSelectedSq] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: string; to: string; color: PieceColor } | null>(null);
  const [botThinking, setBotThinking] = useState(false);

  const [whiteMs, setWhiteMs] = useState(300_000);
  const [blackMs, setBlackMs] = useState(300_000);
  const whiteMsRef = useRef(whiteMs);
  const blackMsRef = useRef(blackMs);
  whiteMsRef.current = whiteMs;
  blackMsRef.current = blackMs;

  const [gameOver, setGameOver] = useState<{
    result: '1-0' | '0-1' | '1/2-1/2';
    reason: string;
    summary: GameSummary;
    eloDelta?: number;
    coinsEarned?: number;
    xpEarned?: number;
  } | null>(null);
  const [whiteChecks, setWhiteChecks] = useState(0);
  const [blackChecks, setBlackChecks] = useState(0);
  const [botSpeech, setBotSpeech] = useState<string>('');
  const [floatingEmojis, setFloatingEmojis] = useState<FloatingEmoji[]>([]);
  const emojiSeqRef = useRef(1);
  const savedForMatchRef = useRef(false);

  const tcObj = useMemo(
    () => TIME_CONTROLS.find((t) => t.id === timeControlId) || TIME_CONTROLS[4],
    [timeControlId]
  );
  const isUntimed = tcObj.initialMs === 0;
  const isLocal = playMode === 'local';
  const playerTier = getRankTier(profile.ratings.rapid);

  const spawnEmoji = useCallback((emoji: string, side: 'top' | 'bottom') => {
    const id = emojiSeqRef.current++;
    const drift = (Math.random() - 0.5) * 44;
    setFloatingEmojis((prev) => [...prev.slice(-6), { id, emoji, side, drift }]);
    chessAudio.playEmojiPop();
    window.setTimeout(() => {
      setFloatingEmojis((prev) => prev.filter((e) => e.id !== id));
    }, 1900);
  }, []);

  const flashBotLine = useCallback((line?: string) => {
    if (!line) return;
    setBotSpeech(line);
    window.setTimeout(() => {
      setBotSpeech((curr) => (curr === line ? '' : curr));
    }, 3400);
  }, []);

  const finishGame = useCallback(
    (result: '1-0' | '0-1' | '1/2-1/2', reason: string, finalMoves: MoveRecord[], finalFen: string) => {
      if (savedForMatchRef.current) return;
      savedForMatchRef.current = true;
      const opening = detectOpening(finalMoves.map((m) => m.san));
      const summary: GameSummary = {
        id: `g-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        whiteName: isLocal ? localWhiteName : playerColor === 'w' ? profile.username : selectedBot.name,
        blackName: isLocal ? localBlackName : playerColor === 'b' ? profile.username : selectedBot.name,
        whiteRating: isLocal ? 1200 : playerColor === 'w' ? profile.ratings.rapid : selectedBot.rating,
        blackRating: isLocal ? 1200 : playerColor === 'b' ? profile.ratings.rapid : selectedBot.rating,
        playerColor,
        opponentType: isLocal ? 'local' : 'bot',
        result,
        reason,
        variant,
        timeControl: tcObj.label,
        opening: opening.name,
        eco: opening.eco,
        pgn: chessRef.current.pgn(),
        fen: finalFen,
        initialFen: initialFenRef.current,
        moves: finalMoves,
        createdAt: Date.now(),
        botId: isLocal ? undefined : selectedBot.id,
        campaignLevel: playMode === 'campaign' ? activeLevel?.level : undefined,
        endlessFloor: playMode === 'endless' ? (activeLevel ? activeLevel.level - 100 : profile.endlessFloor) : undefined,
      };
      const reward = onSaveGame(summary);
      summary.eloDelta = reward.eloDelta;
      summary.coinsEarned = reward.coinsEarned;

      const won =
        !isLocal &&
        ((playerColor === 'w' && result === '1-0') || (playerColor === 'b' && result === '0-1'));
      chessAudio.playGameEnd(won || isLocal);
      if (!isLocal) {
        const lines = won ? selectedBot.reactionLines.defeat : selectedBot.reactionLines.victory;
        flashBotLine(lines[Math.floor(Math.random() * lines.length)]);
      }
      setGameOver({ result, reason, summary, ...reward });
    },
    [activeLevel, flashBotLine, isLocal, localBlackName, localWhiteName, onSaveGame, playMode, playerColor, profile, selectedBot, tcObj.label, variant]
  );

  const startNewMatch = useCallback(
    (opts?: { bot?: BotDefinition; level?: CampaignLevel | null; mode?: 'bot' | 'local' | 'campaign' | 'endless'; color?: PieceColor }) => {
      const nextMode = opts?.mode ?? playMode;
      const nextLevel = opts?.level !== undefined ? opts.level : activeLevel;
      const nextBot = opts?.bot ?? (nextLevel ? getBotById(nextLevel.botId) : selectedBot);
      const nextTcId = nextLevel?.timeControlId || timeControlId;
      const nextTc = TIME_CONTROLS.find((t) => t.id === nextTcId) || tcObj;
      const nextColor: PieceColor =
        opts?.color ??
        (nextMode === 'local'
          ? 'w'
          : nextLevel?.playerColor === 'random'
            ? Math.random() < 0.5
              ? 'w'
              : 'b'
            : nextLevel?.playerColor || playerColor);

      const startFen = createInitialFenForVariant(nextMode === 'local' || nextMode === 'bot' ? variant : 'standard');
      initialFenRef.current = startFen;
      chessRef.current = new Chess(startFen);
      savedForMatchRef.current = false;
      setPlayMode(nextMode);
      setActiveLevel(nextLevel);
      setSelectedBot(nextBot);
      setTimeControlId(nextTc.id);
      setPlayerColor(nextColor);
      setOrientation(nextColor);
      setFen(startFen);
      setMoves([]);
      setSelectedSq(null);
      setLastMove(null);
      setPendingPromo(null);
      setBotThinking(false);
      setWhiteChecks(0);
      setBlackChecks(0);
      setWhiteMs(nextTc.initialMs);
      setBlackMs(nextTc.initialMs);
      setGameOver(null);
      setInGame(true);

      if (nextMode !== 'local') {
        const greet = nextBot.reactionLines.greeting;
        flashBotLine(greet[Math.floor(Math.random() * greet.length)]);
      }
      chessAudio.playMove();
    },
    [activeLevel, flashBotLine, playMode, playerColor, selectedBot, tcObj, timeControlId, variant]
  );

  // Sync external launch context (e.g., clicking a bot card, Campaign level, Endless floor, or Local 2P)
  const lastLaunchKeyRef = useRef('');
  useEffect(() => {
    const key = `${launchContext.mode}|${launchContext.botId || ''}|${launchContext.level?.level || ''}`;
    if (key === lastLaunchKeyRef.current) return;
    lastLaunchKeyRef.current = key;
    if (launchContext.level) {
      startNewMatch({
        mode: launchContext.mode,
        level: launchContext.level,
        bot: getBotById(launchContext.level.botId),
      });
    } else {
      setPlayMode(launchContext.mode);
      if (launchContext.botId) {
        const b = getBotById(launchContext.botId);
        setSelectedBot(b);
        setInGame(false);
      } else {
        setInGame(false);
      }
    }
  }, [launchContext, startNewMatch]);

  // Live chess clock timer
  useEffect(() => {
    if (!inGame || gameOver || isUntimed) return;
    const t = window.setInterval(() => {
      const turn = chessRef.current.turn();
      if (turn === 'w') {
        const next = Math.max(0, whiteMsRef.current - 200);
        whiteMsRef.current = next;
        setWhiteMs(next);
        if (next === 0) {
          finishGame('0-1', 'Timeout', moves, chessRef.current.fen());
        }
      } else {
        const next = Math.max(0, blackMsRef.current - 200);
        blackMsRef.current = next;
        setBlackMs(next);
        if (next === 0) {
          finishGame('1-0', 'Timeout', moves, chessRef.current.fen());
        }
      }
    }, 200);
    return () => clearInterval(t);
  }, [finishGame, gameOver, inGame, isUntimed, moves]);

  const applyMove = useCallback(
    (from: string, to: string, promotion?: PieceType) => {
      if (gameOver) return false;
      const chess = chessRef.current;
      let resultMove;
      try {
        resultMove = chess.move({ from: from as Square, to: to as Square, promotion });
      } catch {
        return false;
      }
      if (!resultMove) return false;

      if (!isUntimed && tcObj.incrementMs > 0) {
        if (resultMove.color === 'w') setWhiteMs((v) => v + tcObj.incrementMs);
        else setBlackMs((v) => v + tcObj.incrementMs);
      }

      const nextChecksW = resultMove.color === 'w' && chess.inCheck() ? whiteChecks + 1 : whiteChecks;
      const nextChecksB = resultMove.color === 'b' && chess.inCheck() ? blackChecks + 1 : blackChecks;
      if (chess.inCheck()) {
        if (resultMove.color === 'w') setWhiteChecks(nextChecksW);
        else setBlackChecks(nextChecksB);
      }

      const newRec: MoveRecord = {
        san: resultMove.san,
        from: resultMove.from,
        to: resultMove.to,
        color: resultMove.color,
        piece: resultMove.piece,
        captured: resultMove.captured,
        promotion: resultMove.promotion,
        flags: resultMove.flags,
        fenAfter: chess.fen(),
        timestamp: Date.now(),
        clockMs: resultMove.color === 'w' ? whiteMsRef.current : blackMsRef.current,
      };

      const nextMoves = [...moves, newRec];
      setMoves(nextMoves);
      setFen(chess.fen());
      setLastMove({ from: resultMove.from, to: resultMove.to });
      setSelectedSq(null);
      setPendingPromo(null);

      if (chess.isCheckmate()) chessAudio.playCheck();
      else if (chess.inCheck()) chessAudio.playCheck();
      else if (resultMove.flags.includes('k') || resultMove.flags.includes('q')) chessAudio.playCastle();
      else if (resultMove.captured) chessAudio.playCapture();
      else chessAudio.playMove();

      // Dynamic bot speech reactions
      if (!isLocal) {
        const isBotMove = resultMove.color !== playerColor;
        if (chess.inCheck()) {
          const pool = isBotMove ? selectedBot.reactionLines.check : selectedBot.reactionLines.playerCheck;
          flashBotLine(pool[Math.floor(Math.random() * pool.length)]);
          if (isBotMove && Math.random() < 0.6) spawnEmoji('🔥', 'top');
        } else if (resultMove.captured) {
          const pool = isBotMove ? selectedBot.reactionLines.capture : selectedBot.reactionLines.playerCapture;
          if (Math.random() < 0.55) flashBotLine(pool[Math.floor(Math.random() * pool.length)]);
        }
      } else if (autoFlipLocal && !chess.isGameOver()) {
        setOrientation(chess.turn());
      }

      const outcome = evaluateGameOutcome(chess, variant, { w: nextChecksW, b: nextChecksB });
      if (outcome.result) {
        finishGame(outcome.result, outcome.reason || 'Game Over', nextMoves, chess.fen());
      }
      return true;
    },
    [autoFlipLocal, blackChecks, finishGame, flashBotLine, gameOver, isLocal, isUntimed, moves, playerColor, selectedBot, spawnEmoji, tcObj.incrementMs, variant, whiteChecks]
  );

  const applyMoveRef = useRef(applyMove);
  applyMoveRef.current = applyMove;

  // Bot move effect (using opening book + strategic evalBias!)
  useEffect(() => {
    if (!inGame || isLocal || gameOver) return;
    if (chessRef.current.turn() === playerColor) return;

    let cancelled = false;
    setBotThinking(true);
    const delay = selectedBot.rating < 600 ? 480 : selectedBot.rating < 1600 ? 600 : 720;

    const t = window.setTimeout(() => {
      if (cancelled) return;
      const move = pickBotMove(chessRef.current.fen(), selectedBot.searchDepth, selectedBot.randomness, {
        openingBook: selectedBot.openingBook,
        evalBias: selectedBot.evalBias,
      });
      setBotThinking(false);
      if (move && !cancelled) {
        applyMoveRef.current(move.from, move.to, move.promotion as PieceType | undefined);
      }
    }, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [fen, gameOver, inGame, isLocal, playerColor, selectedBot]);

  const legalTargets = useMemo(() => {
    if (!selectedSq) return [];
    return getLegalDestinations(chessRef.current, selectedSq).map((m) => ({
      to: m.to,
      isCapture: Boolean(m.captured),
    }));
  }, [fen, selectedSq]);

  const handleSquareClick = useCallback(
    (sq: string) => {
      if (!inGame || gameOver || pendingPromo || botThinking) return;
      const chess = chessRef.current;
      const turn = chess.turn();
      if (!isLocal && turn !== playerColor) return;

      const clickedPiece = chess.get(sq as Square);
      if (selectedSq) {
        if (selectedSq === sq) {
          setSelectedSq(null);
          return;
        }
        const targets = getLegalDestinations(chess, selectedSq);
        if (targets.some((t) => t.to === sq)) {
          if (isPromotionMove(chess, selectedSq, sq)) {
            if (settings.autoQueen) {
              applyMove(selectedSq, sq, 'q');
            } else {
              setPendingPromo({ from: selectedSq, to: sq, color: turn });
            }
          } else {
            applyMove(selectedSq, sq);
          }
          return;
        }
      }

      if (clickedPiece && clickedPiece.color === turn) {
        setSelectedSq(sq);
      } else {
        setSelectedSq(null);
      }
    },
    [applyMove, botThinking, gameOver, inGame, isLocal, pendingPromo, playerColor, selectedSq, settings.autoQueen]
  );

  const handleUndo = () => {
    if (!inGame || gameOver || moves.length === 0) return;
    const chess = chessRef.current;
    chess.undo();
    if (!isLocal && moves.length >= 2 && chess.turn() !== playerColor) {
      chess.undo();
    }
    const hist = chess.history({ verbose: true });
    setMoves((prev) => prev.slice(0, hist.length));
    setFen(chess.fen());
    const last = hist[hist.length - 1];
    setLastMove(last ? { from: last.from, to: last.to } : null);
    setSelectedSq(null);
  };

  const material = useMemo(() => computeMaterialAndCaptured(chessRef.current), [fen]);
  const openingInfo = useMemo(() => detectOpening(moves.map((m) => m.san)), [moves]);

  const filteredBots = useMemo(() => {
    const q = botSearch.toLowerCase();
    return BOTS.filter((b) => {
      if (tierFilter !== 'all' && b.tier !== tierFilter) return false;
      return !q || b.name.toLowerCase().includes(q) || b.openingName.toLowerCase().includes(q) || b.personality.toLowerCase().includes(q);
    });
  }, [botSearch, tierFilter]);

  const isPlayerWinner =
    gameOver &&
    !isLocal &&
    ((playerColor === 'w' && gameOver.result === '1-0') || (playerColor === 'b' && gameOver.result === '0-1'));

  const topIsBlack = orientation === 'w';
  const topName = isLocal
    ? topIsBlack ? localBlackName : localWhiteName
    : playerColor === (topIsBlack ? 'b' : 'w')
      ? profile.username
      : selectedBot.name;
  const bottomName = isLocal
    ? topIsBlack ? localWhiteName : localBlackName
    : playerColor === (topIsBlack ? 'w' : 'b')
      ? profile.username
      : selectedBot.name;
  const topClock = topIsBlack ? blackMs : whiteMs;
  const bottomClock = topIsBlack ? whiteMs : blackMs;
  const topCaptured = topIsBlack ? material.capturedByBlack : material.capturedByWhite;
  const bottomCaptured = topIsBlack ? material.capturedByWhite : material.capturedByBlack;

  // =========================================================================
  // PRE-GAME LOBBY (50 Ranked Bots + Local 2P)
  // =========================================================================
  if (!inGame) {
    return (
      <div className="h-full overflow-y-auto p-5 lg:p-8 anim-view-enter">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#ede9df]/10 pb-4">
            <div>
              <h2 className="font-display text-3xl text-[#ede9df]">Play Arena</h2>
              <div className="text-xs font-mono-num text-[#989eab] mt-1 flex flex-wrap items-center gap-2">
                <span style={{ color: playerTier.color }} className="font-semibold">
                  {playerTier.glyph} {playerTier.name} ({profile.ratings.rapid} Elo)
                </span>
                <span aria-hidden="true">·</span>
                <span>{Math.min(50, profile.highestUnlockedBot || 3)} / 50 Bots Unlocked</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#f0cf7d]">
                  <Coins className="w-3.5 h-3.5" />
                  {profile.chronicleCoins} Gold
                </span>
              </div>
            </div>

            <div className="flex p-1 rounded-xl bg-[#161a24] border border-[#ede9df]/10">
              <button
                type="button"
                onClick={() => setPlayMode('bot')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  playMode !== 'local' ? 'bg-[#c8a256] text-[#111318]' : 'text-[#a5abb8] hover:text-[#ede9df]'
                }`}
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>50 Ranked Bots</span>
              </button>
              <button
                type="button"
                onClick={() => setPlayMode('local')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  playMode === 'local' ? 'bg-[#c8a256] text-[#111318]' : 'text-[#a5abb8] hover:text-[#ede9df]'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Local 2P</span>
              </button>
            </div>
          </div>

          {playMode === 'local' ? (
            <div className="max-w-xl mx-auto p-6 rounded-2xl bg-[#141822] border border-[#ede9df]/12 space-y-5">
              <div>
                <h3 className="font-display text-2xl text-[#ede9df]">Local 2-Player Pass & Play</h3>
                <p className="text-xs text-[#989eab] mt-1">
                  Share one device with a friend. Play timed blitz duels or relaxed untimed matches in {settings.renderMode.toUpperCase()} mode.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs text-[#a5abb8]">
                  <span>White Player</span>
                  <input
                    value={localWhiteName}
                    onChange={(e) => setLocalWhiteName(e.target.value)}
                    className="w-full bg-[#1a1f2d] border border-[#ede9df]/12 rounded-lg px-3 py-2 text-sm text-[#ede9df]"
                  />
                </label>
                <label className="space-y-1 text-xs text-[#a5abb8]">
                  <span>Black Player</span>
                  <input
                    value={localBlackName}
                    onChange={(e) => setLocalBlackName(e.target.value)}
                    className="w-full bg-[#1a1f2d] border border-[#ede9df]/12 rounded-lg px-3 py-2 text-sm text-[#ede9df]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs text-[#a5abb8]">
                  <span>Time Control</span>
                  <select
                    value={timeControlId}
                    onChange={(e) => setTimeControlId(e.target.value)}
                    className="w-full bg-[#1a1f2d] border border-[#ede9df]/12 rounded-lg px-3 py-2 text-sm text-[#ede9df]"
                  >
                    {TIME_CONTROLS.map((tc) => (
                      <option key={tc.id} value={tc.id}>{tc.label}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs text-[#a5abb8]">
                  <span>Chess Variant</span>
                  <select
                    value={variant}
                    onChange={(e) => setVariant(e.target.value as ChessVariant)}
                    className="w-full bg-[#1a1f2d] border border-[#ede9df]/12 rounded-lg px-3 py-2 text-sm text-[#ede9df]"
                  >
                    {CHESS_VARIANTS.map((v) => (
                      <option key={v.id} value={v.id}>{v.name}</option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="flex items-center justify-between text-xs text-[#c7cbd6] cursor-pointer">
                <span>Auto-flip board after each turn</span>
                <input
                  type="checkbox"
                  checked={autoFlipLocal}
                  onChange={(e) => setAutoFlipLocal(e.target.checked)}
                  className="accent-[#c8a256]"
                />
              </label>

              <button
                type="button"
                onClick={() => startNewMatch({ mode: 'local', level: null })}
                className="w-full py-3 rounded-xl bg-[#c8a256] hover:bg-[#e3be6c] text-[#111318] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Swords className="w-4 h-4" />
                <span>Start Local 2P Match</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
              {/* 50 Bots Ladder Grid */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-[#787f8f] absolute left-3 top-2.5" />
                    <input
                      value={botSearch}
                      onChange={(e) => setBotSearch(e.target.value)}
                      placeholder="Search 50 bots, openings, or styles…"
                      className="w-full bg-[#161a24] border border-[#ede9df]/12 rounded-lg pl-8 pr-3 py-2 text-xs text-[#ede9df] focus:outline-none focus:border-[#c8a256]"
                    />
                  </div>
                  <select
                    value={tierFilter}
                    onChange={(e) => setTierFilter(e.target.value)}
                    className="bg-[#161a24] border border-[#ede9df]/12 rounded-lg px-3 py-2 text-xs text-[#ede9df]"
                  >
                    <option value="all">All 10 Ranks (50 Bots)</option>
                    {RANK_TIERS.map((t) => (
                      <option key={t.id} value={t.id}>{t.name} ({t.minRating}+)</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[62vh] overflow-y-auto pr-1">
                  {filteredBots.map((bot) => {
                    const unlocked = isBotUnlocked(bot, profile);
                    const wins = profile.defeatedBots?.[bot.id] || 0;
                    const selected = selectedBot.id === bot.id;
                    return (
                      <button
                        key={bot.id}
                        type="button"
                        onClick={() => setSelectedBot(bot)}
                        className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col gap-2 ${
                          selected
                            ? 'bg-[#1f2433] border-[#c8a256]'
                            : !unlocked
                              ? 'bg-[#0f1219] border-[#ede9df]/6 opacity-65 hover:opacity-90'
                              : wins > 0
                                ? 'bg-[#161d26] border-[#57b887]/40 hover:border-[#6ed4a2]'
                                : 'bg-[#141822] border-[#ede9df]/10 hover:border-[#c8a256]/45'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <AvatarBadge
                            src={bot.avatarUrl}
                            name={bot.name}
                            glyph={bot.emblemGlyph}
                            accentColor={bot.accentColor}
                            frame={wins > 0 ? 'gold' : 'none'}
                            size="md"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold text-[#ede9df] truncate flex items-center gap-1">
                              {!unlocked && <Lock className="w-3 h-3 text-[#788092] shrink-0" />}
                              {wins > 0 && <Crown className="w-3 h-3 text-[#f0cf7d] shrink-0" />}
                              <span className="truncate">#{bot.rankNumber} {bot.name}</span>
                            </div>
                            <div className="text-[11px] font-mono-num flex items-center gap-1.5" style={{ color: bot.tierColor }}>
                              <span>{bot.rating}</span>
                              <span>·</span>
                              <span className="truncate">{bot.personality}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-[#989eab] font-mono-num">
                          <span className="truncate">{bot.openingName}</span>
                          <span className="text-[#f0cf7d] shrink-0">+{bot.coinReward}g</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Bot Match Setup Panel */}
              <div className="p-5 rounded-2xl bg-[#141822] border border-[#ede9df]/12 space-y-4 sticky top-4">
                <div className="flex items-center gap-3">
                  <AvatarBadge
                    src={selectedBot.avatarUrl}
                    name={selectedBot.name}
                    glyph={selectedBot.emblemGlyph}
                    accentColor={selectedBot.accentColor}
                    frame="gold"
                    size="lg"
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono-num" style={{ color: selectedBot.tierColor }}>
                      Rank #{selectedBot.rankNumber} · {selectedBot.tierLabel}
                    </div>
                    <h3 className="font-display text-xl text-[#ede9df] truncate">{selectedBot.name}</h3>
                    <div className="text-xs font-mono-num text-[#c8a256]">{selectedBot.rating} Elo · {selectedBot.personality}</div>
                  </div>
                </div>

                <p className="text-xs text-[#c7cbd6] leading-relaxed">{selectedBot.strategyNote}</p>
                <div className="text-[11px] font-mono-num text-[#989eab] bg-[#0e1118] px-3 py-2 rounded-lg border border-[#ede9df]/8">
                  Opening Repertoire: <span className="text-[#ede9df]">{selectedBot.openingName}</span>
                </div>

                <div className="space-y-2.5 pt-1">
                  <label className="block space-y-1 text-xs text-[#a5abb8]">
                    <span>Time Control</span>
                    <select
                      value={timeControlId}
                      onChange={(e) => setTimeControlId(e.target.value)}
                      className="w-full bg-[#1a1f2d] border border-[#ede9df]/12 rounded-lg px-3 py-2 text-xs text-[#ede9df]"
                    >
                      {TIME_CONTROLS.map((tc) => (
                        <option key={tc.id} value={tc.id}>{tc.label}</option>
                      ))}
                    </select>
                  </label>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#1a1f2d]">
                    {(['w', 'b', 'r'] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setPlayerColor(c === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : c)}
                        className={`py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                          (c === 'w' && playerColor === 'w') || (c === 'b' && playerColor === 'b')
                            ? 'bg-[#c8a256] text-[#111318]'
                            : 'text-[#989eab] hover:text-[#ede9df]'
                        }`}
                      >
                        {c === 'w' ? 'White' : c === 'b' ? 'Black' : 'Random'}
                      </button>
                    ))}
                  </div>
                </div>

                {isBotUnlocked(selectedBot, profile) ? (
                  <button
                    type="button"
                    onClick={() => startNewMatch({ mode: 'bot', bot: selectedBot, level: null })}
                    className="w-full py-3 rounded-xl bg-[#c8a256] hover:bg-[#e3be6c] text-[#111318] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Swords className="w-4 h-4" />
                    <span>Challenge {selectedBot.name.split(' ')[0]}</span>
                  </button>
                ) : (
                  <div className="p-3 rounded-xl bg-[#10131c] border border-[#ede9df]/10 text-xs text-[#989eab] flex items-start gap-2">
                    <Lock className="w-4 h-4 text-[#c8a256] shrink-0 mt-0.5" />
                    <span>
                      Locked. Defeat Bot #{Math.max(1, selectedBot.rankNumber - 2)} to prove your rank and unlock {selectedBot.name}.
                    </span>
                  </div>
                )}

                <div className="text-[11px] text-[#f0cf7d] font-mono-num text-center">
                  Victory Reward: +{selectedBot.coinReward} Gold (first win bonus!)
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // ACTIVE MATCH ARENA (Global 3D / 2D + Live Reactions + Post-Game Analysis!)
  // =========================================================================
  return (
    <div className="h-full flex flex-col lg:flex-row overflow-hidden bg-[#0a0c10] relative">
      {/* LEFT / CENTER: BOARD STAGE */}
      <div className="flex-1 min-h-0 flex flex-col items-center justify-between p-2 sm:p-4 relative overflow-hidden">
        {/* Floating Emojis */}
        <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          {floatingEmojis.map((fe) => (
            <span
              key={fe.id}
              className="absolute left-1/2 text-3xl anim-emoji-float"
              style={{
                top: fe.side === 'top' ? '14%' : '76%',
                transform: `translateX(calc(-50% + ${fe.drift}px))`,
              }}
            >
              {fe.emoji}
            </span>
          ))}
        </div>

        {/* Top Opponent Banner */}
        <div className="w-full max-w-[680px] flex items-center justify-between gap-3 px-3 py-1.5 rounded-xl bg-[#121621]/90 border border-[#ede9df]/10 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <AvatarBadge
              src={isLocal ? undefined : topIsBlack === (playerColor === 'w') ? selectedBot.avatarUrl : profile.avatarUrl}
              name={topName}
              glyph={isLocal ? undefined : selectedBot.emblemGlyph}
              accentColor={isLocal ? '#c8a256' : selectedBot.accentColor}
              frame="gold"
              size="sm"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#ede9df] truncate flex items-center gap-2">
                <span>{topName}</span>
                {playMode === 'endless' && (
                  <span className="text-[10px] font-mono-num text-[#f0cf7d] inline-flex items-center gap-0.5">
                    <InfinityIcon className="w-3 h-3" />F{activeLevel ? activeLevel.level - 100 : profile.endlessFloor}
                  </span>
                )}
                {playMode === 'campaign' && activeLevel && (
                  <span className="text-[10px] font-mono-num text-[#f0cf7d]">LV.{activeLevel.level}</span>
                )}
              </div>
              <div className="text-[10px] text-[#989eab] font-mono-num flex items-center gap-1.5 truncate">
                {!isLocal && <span>{selectedBot.rating} · {selectedBot.openingName}</span>}
                {botThinking && <span className="text-[#c8a256]">thinking…</span>}
                {topCaptured.length > 0 && (
                  <span className="text-[#d4c7a9]">{topCaptured.slice(0, 8).map((p) => PIECE_MINI[p]).join('')}</span>
                )}
              </div>
            </div>
          </div>

          {!isUntimed && (
            <div
              className={`px-2.5 py-1 rounded-lg font-mono-num text-sm font-bold shrink-0 ${
                chessRef.current.turn() === (topIsBlack ? 'b' : 'w')
                  ? 'bg-[#c8a256] text-[#111318]'
                  : 'bg-[#1b202e] text-[#c7cbd6]'
              }`}
            >
              {formatClock(topClock)}
            </div>
          )}
        </div>

        {/* Bot Speech Bubble */}
        {!isLocal && botSpeech && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 max-w-xs px-3.5 py-1.5 rounded-xl bg-[#181d2b]/95 border border-[#c8a256]/45 text-xs text-[#f2eee4] shadow-xl anim-speech-pop pointer-events-none">
            “{botSpeech}”
          </div>
        )}

        {/* Active Board (Globally respects settings.renderMode!) */}
        <div className="flex-1 w-full min-h-[220px] flex items-center justify-center py-1.5 overflow-hidden">
          {settings.renderMode === '3d' ? (
            <ChessBoard3D
              fen={fen}
              orientation={orientation}
              selectedSquare={selectedSq}
              legalTargets={legalTargets}
              lastMove={lastMove}
              onSquareClick={handleSquareClick}
              whitePieceSetId={settings.whitePieceSetId}
              blackPieceSetId={settings.blackPieceSetId}
              environmentId={activeLevel?.environmentId || settings.environmentId}
              cameraPreset={settings.cameraPreset}
              animationIntensity={settings.animationIntensity}
              graphicsQuality={settings.graphicsQuality}
              showLegalMoves={settings.showLegalMoves}
              showLastMove={settings.showLastMove}
              showCoordinates={settings.showCoordinates}
              ambientEffects={settings.ambientEffects}
              brightness={settings.brightness}
              pieceScale={settings.pieceScale}
              reducedMotion={settings.reducedMotion}
              interactive
              className="w-full h-full min-h-[220px]"
            />
          ) : (
            <ChessBoard2D
              fen={fen}
              orientation={orientation}
              selectedSquare={selectedSq}
              legalTargets={legalTargets}
              lastMove={lastMove}
              onSquareClick={handleSquareClick}
              showLegalMoves={settings.showLegalMoves}
              showLastMove={settings.showLastMove}
              showCoordinates={settings.showCoordinates}
              theme={settings.boardColorTheme2D}
              reducedMotion={settings.reducedMotion}
              celebrate={Boolean(isPlayerWinner)}
              className="h-full max-h-full w-auto max-w-full"
            />
          )}
        </div>

        {/* Bottom Player Banner */}
        <div className="w-full max-w-[680px] flex items-center justify-between gap-3 px-3 py-1.5 rounded-xl bg-[#121621]/90 border border-[#ede9df]/10 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            <AvatarBadge
              src={isLocal ? undefined : profile.avatarUrl}
              name={bottomName}
              frame={profile.avatarFrame}
              size="sm"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#ede9df] truncate">{bottomName}</div>
              <div className="text-[10px] text-[#989eab] font-mono-num flex items-center gap-1.5 truncate">
                {!isLocal && <span>{playerTier.glyph} {profile.ratings.rapid} Elo</span>}
                {bottomCaptured.length > 0 && (
                  <span className="text-[#d4c7a9]">{bottomCaptured.slice(0, 8).map((p) => PIECE_MINI[p]).join('')}</span>
                )}
              </div>
            </div>
          </div>

          {!isUntimed && (
            <div
              className={`px-2.5 py-1 rounded-lg font-mono-num text-sm font-bold shrink-0 ${
                chessRef.current.turn() === (topIsBlack ? 'w' : 'b')
                  ? 'bg-[#c8a256] text-[#111318]'
                  : 'bg-[#1b202e] text-[#c7cbd6]'
              }`}
            >
              {formatClock(bottomClock)}
            </div>
          )}
        </div>
      </div>

      {/* RIGHT SIDEBAR: Controls, Reactions, Moves */}
      <aside className="w-full lg:w-[310px] shrink-0 bg-[#12151e] border-t lg:border-t-0 lg:border-l border-[#ede9df]/10 flex flex-col max-h-[30dvh] lg:max-h-full overflow-hidden">
        <div className="p-3.5 border-b border-[#ede9df]/10 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#ede9df] truncate">{openingInfo.name}</span>
            <span className="font-mono-num text-[#c8a256] shrink-0">{openingInfo.eco}</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={handleUndo}
              title="Undo move"
              className="py-2 rounded-lg bg-[#1c2130] hover:bg-[#272e42] flex items-center justify-center cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
              title="Flip board"
              className="py-2 rounded-lg bg-[#1c2130] hover:bg-[#272e42] flex items-center justify-center cursor-pointer"
            >
              <FlipVertical2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setInGame(false)}
              title="New match / lobby"
              className="py-2 rounded-lg bg-[#1c2130] hover:bg-[#272e42] flex items-center justify-center cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (gameOver) return;
                const loser = isLocal ? chessRef.current.turn() : playerColor;
                finishGame(loser === 'w' ? '0-1' : '1-0', 'Resignation', moves, chessRef.current.fen());
              }}
              title="Resign"
              className="py-2 rounded-lg bg-[#2f1c1d] hover:bg-[#442527] text-[#f08b82] flex items-center justify-center cursor-pointer"
            >
              <Flag className="w-4 h-4" />
            </button>
          </div>

          {settings.renderMode === '3d' && (
            <div className="grid grid-cols-4 gap-1">
              {CAMERA_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onUpdateSettings({ cameraPreset: p.id })}
                  className={`py-1 rounded text-[10px] font-medium cursor-pointer ${
                    settings.cameraPreset === p.id
                      ? 'bg-[#c8a256] text-[#111318]'
                      : 'bg-[#1a1f2d] text-[#989eab] hover:text-[#ede9df]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Move List */}
        <div className="flex-1 overflow-y-auto p-3">
          {moves.length === 0 ? (
            <div className="text-xs text-[#7c8496] text-center py-6">
              Make the first move to begin!
            </div>
          ) : (
            <div className="grid grid-cols-[28px_1fr_1fr] gap-y-1 text-xs font-mono-num">
              {Array.from({ length: Math.ceil(moves.length / 2) }).map((_, row) => (
                <React.Fragment key={row}>
                  <span className="text-[#6f778a]">{row + 1}.</span>
                  <span className="text-[#ede9df]">{moves[row * 2]?.san}</span>
                  <span className="text-[#c7cbd6]">{moves[row * 2 + 1]?.san || ''}</span>
                </React.Fragment>
              ))}
            </div>
          )}
        </div>

        {/* Emoji Reaction Bar */}
        <div className="p-2.5 border-t border-[#ede9df]/10 flex items-center justify-between gap-1 bg-[#0e1118]">
          {QUICK_EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => {
                spawnEmoji(em, 'bottom');
                if (!isLocal && Math.random() < 0.7) {
                  window.setTimeout(() => spawnEmoji(QUICK_EMOJIS[Math.floor(Math.random() * QUICK_EMOJIS.length)], 'top'), 550);
                }
              }}
              className="flex-1 py-1.5 rounded-lg hover:bg-[#1f2536] text-base cursor-pointer transition-transform active:scale-125"
            >
              {em}
            </button>
          ))}
        </div>
      </aside>

      {/* Promotion Picker */}
      {pendingPromo && (
        <div className="fixed inset-0 z-40 bg-black/65 flex items-center justify-center p-4">
          <div className="p-5 rounded-2xl bg-[#151924] border border-[#c8a256]/50 space-y-3 text-center">
            <div className="font-display text-lg text-[#ede9df]">Choose Promotion</div>
            <div className="flex gap-2">
              {(['q', 'r', 'b', 'n'] as PieceType[]).map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => applyMove(pendingPromo.from, pendingPromo.to, pt)}
                  className="w-14 h-14 rounded-xl bg-[#202636] hover:bg-[#c8a256] hover:text-[#111318] text-3xl cursor-pointer transition-colors"
                >
                  {PIECE_MINI[pt]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* GAME OVER MODAL WITH ANALYZE GAME BUTTON */}
      {gameOver && (
        <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 rounded-2xl bg-[#131722] border border-[#c8a256]/55 space-y-5 text-center shadow-2xl anim-view-enter">
            <div>
              <div className="text-xs font-mono-num text-[#c8a256] uppercase tracking-widest">
                {gameOver.reason}
              </div>
              <h3 className="font-display text-3xl text-[#f2eee4] mt-1">
                {isLocal
                  ? gameOver.result === '1/2-1/2'
                    ? 'Draw!'
                    : `${gameOver.result === '1-0' ? localWhiteName : localBlackName} Wins!`
                  : isPlayerWinner
                    ? 'Victory!'
                    : gameOver.result === '1/2-1/2'
                      ? 'Draw!'
                      : 'Defeat'}
              </h3>
            </div>

            {!isLocal && (
              <div className="grid grid-cols-3 gap-2.5 text-xs font-mono-num">
                <div className="p-3 rounded-xl bg-[#191f2d] border border-[#ede9df]/10">
                  <div className="text-[#989eab]">Elo</div>
                  <div
                    className={`text-base font-bold mt-0.5 ${
                      (gameOver.eloDelta || 0) >= 0 ? 'text-[#6ed4a2]' : 'text-[#e86b64]'
                    }`}
                  >
                    {(gameOver.eloDelta || 0) >= 0 ? `+${gameOver.eloDelta || 0}` : gameOver.eloDelta}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#191f2d] border border-[#ede9df]/10">
                  <div className="text-[#989eab]">Gold</div>
                  <div className="text-base font-bold text-[#f0cf7d] mt-0.5">
                    +{gameOver.coinsEarned || 0}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#191f2d] border border-[#ede9df]/10">
                  <div className="text-[#989eab]">XP</div>
                  <div className="text-base font-bold text-[#7cc6f5] mt-0.5">
                    +{gameOver.xpEarned || 0}
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => onAnalyzeGame(gameOver.summary)}
                className="w-full py-3 rounded-xl bg-[#c8a256] hover:bg-[#e3be6c] text-[#111318] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Analyze This Game</span>
              </button>

              {isPlayerWinner && (playMode === 'campaign' || playMode === 'endless') && activeLevel && onAdvanceLevel && (
                <button
                  type="button"
                  onClick={() => {
                    onAdvanceLevel(activeLevel.level + 1, playMode === 'endless');
                  }}
                  className="w-full py-2.5 rounded-xl bg-[#254434] hover:bg-[#2f5742] text-[#a7f0c7] font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>{playMode === 'endless' ? `Next Endless Floor (${activeLevel.level - 99})` : `Next Level (${activeLevel.level + 1})`}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => startNewMatch({ mode: playMode, level: activeLevel, bot: selectedBot })}
                  className="py-2.5 rounded-xl bg-[#1d2232] hover:bg-[#283044] text-[#ede9df] text-xs font-semibold cursor-pointer"
                >
                  Rematch
                </button>
                <button
                  type="button"
                  onClick={() => setInGame(false)}
                  className="py-2.5 rounded-xl bg-[#1d2232] hover:bg-[#283044] text-[#ede9df] text-xs font-semibold cursor-pointer"
                >
                  Back to Lobby
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
