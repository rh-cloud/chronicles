import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { Lightbulb, RotateCcw, ArrowRight, Timer, Heart, Flame } from 'lucide-react';
import { CURATED_PUZZLES, getDailyPuzzle } from '../chess/puzzles';
import { getLegalDestinations } from '../chess/rules';
import type { PuzzleItem, UserProfile, UserSettings } from '../types/chess';
import { ChessBoard2D } from './ChessBoard2D';
import { ChessBoard3D } from './ChessBoard3D';
import { chessAudio } from '../audio/chessAudio';

interface PuzzlesViewProps {
  settings: UserSettings;
  profile: UserProfile;
  onPuzzleResult: (solved: boolean, ratingDelta: number, bestRush?: number) => void;
}

export const PuzzlesView: React.FC<PuzzlesViewProps> = ({ settings, profile, onPuzzleResult }) => {
  const [mode, setMode] = useState<'rated' | 'daily' | 'rush'>('rated');
  const [themeFilter, setThemeFilter] = useState<string>('All');
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [rushActive, setRushActive] = useState(false);
  const [rushTimeLeft, setRushTimeLeft] = useState(180);
  const [rushStrikes, setRushStrikes] = useState(0);
  const [rushScore, setRushScore] = useState(0);

  const pool = useMemo(() => {
    if (mode === 'daily') return [getDailyPuzzle()];
    if (themeFilter === 'All') return CURATED_PUZZLES;
    return CURATED_PUZZLES.filter((p) => p.themes.includes(themeFilter));
  }, [mode, themeFilter]);

  const currentPuzzle: PuzzleItem = pool[puzzleIdx % Math.max(1, pool.length)] || CURATED_PUZZLES[0];
  const themes = useMemo(
    () => ['All', ...Array.from(new Set(CURATED_PUZZLES.flatMap((p) => p.themes)))],
    []
  );

  const chessRef = useRef<Chess>(new Chess(currentPuzzle.fen));
  const [fen, setFen] = useState(currentPuzzle.fen);
  const [stepIdx, setStepIdx] = useState(0);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [status, setStatus] = useState<'solving' | 'correct' | 'wrong'>('solving');
  const [showHint, setShowHint] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Load puzzle position when puzzle changes
  useEffect(() => {
    chessRef.current = new Chess(currentPuzzle.fen);
    setFen(currentPuzzle.fen);
    setStepIdx(0);
    setSelectedSquare(null);
    setLastMove(null);
    setStatus('solving');
    setShowHint(false);
    setFeedback('');
  }, [currentPuzzle]);

  const rushTimeLeftRef = useRef(rushTimeLeft);
  rushTimeLeftRef.current = rushTimeLeft;

  // Puzzle Rush 3-minute countdown
  useEffect(() => {
    if (mode !== 'rush' || !rushActive) return;
    const id = window.setInterval(() => {
      const next = rushTimeLeftRef.current - 1;
      if (next <= 0) {
        rushTimeLeftRef.current = 0;
        setRushTimeLeft(0);
        setRushActive(false);
        onPuzzleResult(true, 0, rushScore);
      } else {
        rushTimeLeftRef.current = next;
        setRushTimeLeft(next);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [mode, rushActive, rushScore, onPuzzleResult]);

  const activeChess = useMemo(() => new Chess(fen), [fen]);
  const sideToMove = useMemo(() => new Chess(currentPuzzle.fen).turn(), [currentPuzzle.fen]);

  const legalTargets = useMemo(() => {
    if (!selectedSquare || status === 'correct') return [];
    return getLegalDestinations(activeChess, selectedSquare).map((m) => ({
      to: m.to,
      isCapture: Boolean(m.captured || m.flags.includes('e')),
    }));
  }, [activeChess, selectedSquare, status]);

  const advancePuzzle = () => {
    setPuzzleIdx((i) => (i + 1) % pool.length);
  };

  const handleSquareClick = (sq: string) => {
    if (status === 'correct') return;
    if (mode === 'rush' && !rushActive) return;

    if (selectedSquare && legalTargets.some((t) => t.to === sq)) {
      const chess = chessRef.current;
      const expectedSan = currentPuzzle.solutionSan[stepIdx];
      let mv;
      try {
        mv = chess.move({ from: selectedSquare, to: sq, promotion: 'q' });
      } catch {
        setSelectedSquare(null);
        return;
      }
      if (!mv) return;

      if (mv.san === expectedSan) {
        setFen(chess.fen());
        setLastMove({ from: mv.from, to: mv.to });
        setSelectedSquare(null);

        // If opponent reply exists in solution line, play it automatically
        const nextIdx = stepIdx + 1;
        if (nextIdx < currentPuzzle.solutionSan.length) {
          chessAudio.playMove();
          setTimeout(() => {
            const replySan = currentPuzzle.solutionSan[nextIdx];
            const reply = chess.move(replySan);
            if (reply) {
              setFen(chess.fen());
              setLastMove({ from: reply.from, to: reply.to });
              setStepIdx(nextIdx + 1);
              if (nextIdx + 1 >= currentPuzzle.solutionSan.length) {
                setStatus('correct');
                setFeedback(currentPuzzle.explanation);
                chessAudio.playSuccess();
                if (mode === 'rush') {
                  setRushScore((s) => s + 1);
                  setTimeout(advancePuzzle, 550);
                } else {
                  onPuzzleResult(true, 16);
                }
              }
            }
          }, 320);
        } else {
          setStatus('correct');
          setFeedback(currentPuzzle.explanation);
          chessAudio.playSuccess();
          if (mode === 'rush') {
            setRushScore((s) => s + 1);
            setTimeout(advancePuzzle, 550);
          } else {
            onPuzzleResult(true, 14);
          }
        }
      } else {
        // Wrong move — revert cleanly
        chess.undo();
        setSelectedSquare(null);
        setStatus('wrong');
        setFeedback(`"${mv.san}" is not the strongest continuation. Try again!`);
        chessAudio.playError();
        if (mode === 'rush') {
          const strikes = rushStrikes + 1;
          setRushStrikes(strikes);
          if (strikes >= 3) {
            setRushActive(false);
            onPuzzleResult(false, 0, rushScore);
          }
        } else {
          onPuzzleResult(false, -10);
        }
      }
      return;
    }

    const piece = activeChess.get(sq as Square);
    if (piece && piece.color === activeChess.turn()) {
      setSelectedSquare(sq === selectedSquare ? null : sq);
      setStatus('solving');
      return;
    }
    setSelectedSquare(null);
  };

  const startRush = () => {
    setMode('rush');
    setRushTimeLeft(180);
    setRushStrikes(0);
    setRushScore(0);
    setRushActive(true);
    setPuzzleIdx(0);
  };

  return (
    <div className="flex flex-col lg:flex-row h-full overflow-y-auto lg:overflow-hidden">
      <div className="flex-none lg:flex-1 flex items-center justify-center bg-[#0a0c10] p-3 sm:p-4 lg:p-8 h-[min(92vw,52dvh)] lg:h-full min-h-[260px]">
        {settings.renderMode === '3d' ? (
          <ChessBoard3D
            fen={fen}
            orientation={sideToMove}
            selectedSquare={selectedSquare}
            legalTargets={legalTargets}
            lastMove={lastMove}
            onSquareClick={handleSquareClick}
            whitePieceSetId={settings.whitePieceSetId}
            blackPieceSetId={settings.blackPieceSetId}
            environmentId={settings.environmentId}
            cameraPreset="classic"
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
            className="w-full h-full"
          />
        ) : (
          <ChessBoard2D
            fen={fen}
            orientation={sideToMove}
            selectedSquare={selectedSquare}
            legalTargets={legalTargets}
            lastMove={lastMove}
            onSquareClick={handleSquareClick}
            showLegalMoves={settings.showLegalMoves}
            showLastMove={settings.showLastMove}
            showCoordinates={settings.showCoordinates}
            theme={settings.boardColorTheme2D}
            className="h-full max-h-full w-auto max-w-full"
          />
        )}
      </div>

      <aside className="w-full lg:w-[350px] shrink-0 bg-[#12151e] border-t lg:border-t-0 lg:border-l border-[#ede9df]/10 p-4 sm:p-5 overflow-y-auto space-y-4">
        <div>
          <h2 className="font-display text-xl text-[#ede9df]">Tactical Puzzles</h2>
          <div className="text-xs text-[#989eab] mt-1 font-mono-num">
            Rating {profile.ratings.puzzle} · Streak {profile.puzzleStreak} · Best Rush {profile.bestPuzzleRush}
          </div>
        </div>

        {/* Mode Switch */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#1a1e2a]">
          {(['rated', 'daily', 'rush'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                if (m === 'rush') setRushActive(false);
                setPuzzleIdx(0);
              }}
              className={`py-1.5 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                mode === m ? 'bg-[#c8a256] text-[#111318]' : 'text-[#989eab] hover:text-[#ede9df]'
              }`}
            >
              {m === 'rush' ? 'Rush' : m}
            </button>
          ))}
        </div>

        {mode === 'rush' && (
          <div className="p-4 rounded-xl bg-[#1a1e2a] border border-[#ede9df]/10 space-y-3">
            <div className="flex items-center justify-between text-sm font-mono-num">
              <span className="flex items-center gap-1.5 text-[#c8a256]">
                <Timer className="w-4 h-4" />
                {Math.floor(rushTimeLeft / 60)}:{String(rushTimeLeft % 60).padStart(2, '0')}
              </span>
              <span className="flex items-center gap-1.5 text-[#ede9df]">
                <Flame className="w-4 h-4 text-[#c8a256]" />
                {rushScore}
              </span>
              <span className="flex items-center gap-0.5">
                {[0, 1, 2].map((i) => (
                  <Heart
                    key={i}
                    className={`w-4 h-4 ${i < 3 - rushStrikes ? 'text-[#e06c5b] fill-[#e06c5b]' : 'text-[#3a4052]'}`}
                  />
                ))}
              </span>
            </div>
            {!rushActive && (
              <button
                type="button"
                onClick={startRush}
                className="w-full py-2 rounded-lg bg-[#c8a256] hover:bg-[#dbb669] text-[#111318] font-semibold text-sm cursor-pointer"
              >
                {rushStrikes >= 3 || rushTimeLeft === 0 ? 'Play Another Rush' : 'Start 3-Minute Rush'}
              </button>
            )}
          </div>
        )}

        {mode === 'rated' && (
          <div>
            <label className="block text-xs text-[#989eab] mb-1.5">Theme Filter</label>
            <select
              value={themeFilter}
              onChange={(e) => {
                setThemeFilter(e.target.value);
                setPuzzleIdx(0);
              }}
              className="w-full bg-[#1a1e2a] border border-[#ede9df]/12 rounded-lg px-3 py-2 text-xs text-[#ede9df]"
            >
              {themes.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
        )}

        <div className="p-4 rounded-xl bg-[#181c28] border border-[#ede9df]/10 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#989eab]">
            <span>{sideToMove === 'w' ? 'White to move' : 'Black to move'}</span>
            <span className="font-mono-num">Rating {currentPuzzle.rating}</span>
          </div>
          <div className="text-base font-semibold text-[#ede9df]">{currentPuzzle.title}</div>
          <div className="text-xs text-[#8f96a6]">{currentPuzzle.themes.join(' · ')}</div>

          {showHint && (
            <div className="pt-2 mt-2 border-t border-[#ede9df]/10 text-xs text-[#dfc27e]">
              Hint: {currentPuzzle.hint}
            </div>
          )}

          {feedback && (
            <div
              className={`pt-2 mt-2 border-t border-[#ede9df]/10 text-xs ${
                status === 'correct' ? 'text-[#7fd49a]' : 'text-[#f08c84]'
              }`}
            >
              {feedback}
            </div>
          )}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setShowHint(true)}
            className="flex-1 py-2 rounded-lg bg-[#1a1e2a] hover:bg-[#252b3b] text-xs font-medium text-[#ede9df] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Lightbulb className="w-3.5 h-3.5 text-[#c8a256]" />
            <span>Hint</span>
          </button>
          <button
            type="button"
            onClick={() => {
              chessRef.current = new Chess(currentPuzzle.fen);
              setFen(currentPuzzle.fen);
              setStepIdx(0);
              setStatus('solving');
              setFeedback('');
            }}
            className="flex-1 py-2 rounded-lg bg-[#1a1e2a] hover:bg-[#252b3b] text-xs font-medium text-[#ede9df] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={advancePuzzle}
            className="flex-1 py-2 rounded-lg bg-[#c8a256] hover:bg-[#dbb669] text-[#111318] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>Next</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </aside>
    </div>
  );
};
