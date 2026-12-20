import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Play,
  Pause,
  X,
  Sparkles,
  FlipVertical2,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import type { GameSummary, MoveClassification, MoveRecord, PieceColor, UserSettings } from '../types/chess';
import { analyzePosition, classifyMoveLoss, formatEvalScore, type EngineAnalysisResult } from '../chess/engine';
import { isBookMove } from '../chess/openings';
import { ChessBoard2D } from './ChessBoard2D';
import { ChessBoard3D, type BoardArrow } from './ChessBoard3D';

interface PostGameAnalysisProps {
  game: GameSummary;
  settings: UserSettings;
  onClose: () => void;
}

const STANDARD_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const BADGE_STYLE: Record<MoveClassification, { label: string; name: string; cls: string; bg: string }> = {
  brilliant: { label: '!!', name: 'Brilliant', cls: 'text-[#55d4c5]', bg: 'bg-[#55d4c5]/15 border-[#55d4c5]/40' },
  great: { label: '!', name: 'Great Move', cls: 'text-[#6db5f5]', bg: 'bg-[#6db5f5]/15 border-[#6db5f5]/40' },
  best: { label: '★', name: 'Best Move', cls: 'text-[#6ed4a2]', bg: 'bg-[#6ed4a2]/15 border-[#6ed4a2]/40' },
  excellent: { label: '✓', name: 'Excellent', cls: 'text-[#87d68d]', bg: 'bg-[#87d68d]/15 border-[#87d68d]/35' },
  good: { label: '•', name: 'Good', cls: 'text-[#b8bcc7]', bg: 'bg-[#b8bcc7]/10 border-[#b8bcc7]/25' },
  book: { label: 'B', name: 'Book Move', cls: 'text-[#d4a964]', bg: 'bg-[#d4a964]/15 border-[#d4a964]/35' },
  inaccuracy: { label: '?!', name: 'Inaccuracy', cls: 'text-[#f0c75f]', bg: 'bg-[#f0c75f]/15 border-[#f0c75f]/40' },
  mistake: { label: '?', name: 'Mistake', cls: 'text-[#f09250]', bg: 'bg-[#f09250]/15 border-[#f09250]/45' },
  blunder: { label: '??', name: 'Blunder', cls: 'text-[#e86258]', bg: 'bg-[#e86258]/15 border-[#e86258]/45' },
};

function lossToAccuracy(avgLoss: number): number {
  return Math.max(15, Math.min(99.5, Math.round(103.1668 * Math.exp(-0.004354 * avgLoss) * 10) / 10));
}

function getSafeStartFen(game: GameSummary): string {
  if (game.initialFen) {
    try {
      new Chess(game.initialFen);
      return game.initialFen;
    } catch {
      // fall through
    }
  }
  return STANDARD_FEN;
}

export const PostGameAnalysis: React.FC<PostGameAnalysisProps> = ({ game, settings, onClose }) => {
  const startFen = useMemo(() => getSafeStartFen(game), [game]);

  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [orientation, setOrientation] = useState<PieceColor>(game.playerColor || 'w');
  const [arrowMode, setArrowMode] = useState<'best-before' | 'best-reply'>('best-before');

  const [analyzing, setAnalyzing] = useState(true);
  const [progress, setProgress] = useState(0);
  const [annotated, setAnnotated] = useState<MoveRecord[]>(() => game.moves || []);
  const [evalSeries, setEvalSeries] = useState<number[]>([20]);
  const [accuracyWhite, setAccuracyWhite] = useState<number>(game.accuracyWhite ?? 95);
  const [accuracyBlack, setAccuracyBlack] = useState<number>(game.accuracyBlack ?? 95);

  const movesContainerRef = useRef<HTMLDivElement | null>(null);
  const activeMoveBtnRef = useRef<HTMLButtonElement | null>(null);

  // Build reliable replay FENs even if a game has legacy moves or Chess960 startFen
  const fens = useMemo(() => {
    const list: string[] = [startFen];
    let replay: Chess;
    try {
      replay = new Chess(startFen);
    } catch {
      replay = new Chess();
    }
    const sourceMoves = annotated.length > 0 ? annotated : game.moves || [];
    for (const mv of sourceMoves) {
      let ok = false;
      try {
        const applied = replay.move(mv.san);
        if (applied) {
          list.push(replay.fen());
          ok = true;
        }
      } catch {
        // try from/to fallback
      }
      if (!ok) {
        try {
          const applied = replay.move({ from: mv.from, to: mv.to, promotion: mv.promotion });
          if (applied) {
            list.push(replay.fen());
            ok = true;
          }
        } catch {
          // ignore
        }
      }
      if (!ok) {
        list.push(mv.fenAfter || list[list.length - 1]);
      }
    }
    return list;
  }, [annotated, game.moves, startFen]);

  // Run non-blocking chunked game review so mobile/tablets stay responsive
  useEffect(() => {
    const sourceMoves = game.moves || [];
    if (sourceMoves.length === 0) {
      setAnnotated([]);
      setEvalSeries([0]);
      setAccuracyWhite(100);
      setAccuracyBlack(100);
      setProgress(100);
      setAnalyzing(false);
      return;
    }

    let cancelled = false;
    setAnalyzing(true);
    setProgress(0);
    setAnnotated(sourceMoves.map((m) => ({ ...m })));

    let replay: Chess;
    try {
      replay = new Chess(startFen);
    } catch {
      replay = new Chess();
    }

    const nextAnnotated: MoveRecord[] = [];
    const nextEvalSeries: number[] = [];
    const sanSoFar: string[] = [];
    let wLossSum = 0;
    let wCount = 0;
    let bLossSum = 0;
    let bCount = 0;
    let prevAnalysis: EngineAnalysisResult | null = null;
    let idx = 0;

    try {
      prevAnalysis = analyzePosition(replay.fen(), 1, 2, 7000);
      nextEvalSeries.push(Math.max(-1500, Math.min(1500, prevAnalysis.scoreCp)));
    } catch {
      nextEvalSeries.push(20);
    }

    const processChunk = () => {
      if (cancelled) return;
      const chunkEnd = Math.min(sourceMoves.length, idx + 3);

      while (idx < chunkEnd) {
        const mv = sourceMoves[idx];
        const side = replay.turn();
        const beforeAnalysis =
          prevAnalysis ??
          (() => {
            try {
              return analyzePosition(replay.fen(), 1, 2, 7000);
            } catch {
              return null;
            }
          })();

        const beforeEval = beforeAnalysis?.scoreCp ?? nextEvalSeries[nextEvalSeries.length - 1] ?? 0;
        const book = sanSoFar.length < 10 && isBookMove([...sanSoFar, mv.san]);

        let applied = null;
        try {
          applied = replay.move(mv.san);
        } catch {
          try {
            applied = replay.move({ from: mv.from, to: mv.to, promotion: mv.promotion });
          } catch {
            applied = null;
          }
        }

        if (!applied) {
          nextAnnotated.push({ ...mv });
          nextEvalSeries.push(nextEvalSeries[nextEvalSeries.length - 1] ?? 0);
          prevAnalysis = null;
          idx++;
          continue;
        }

        sanSoFar.push(applied.san);

        let afterAnalysis: EngineAnalysisResult | null = null;
        try {
          afterAnalysis = analyzePosition(replay.fen(), 1, 2, 7000);
        } catch {
          afterAnalysis = null;
        }
        prevAnalysis = afterAnalysis;

        const afterEval = afterAnalysis?.scoreCp ?? beforeEval;
        const clampedBefore = Math.max(-1500, Math.min(1500, beforeEval));
        const clampedAfter = Math.max(-1500, Math.min(1500, afterEval));
        nextEvalSeries.push(clampedAfter);

        const isBest = Boolean(beforeAnalysis?.bestSan && beforeAnalysis.bestSan === applied.san);
        const rawDiff = side === 'w' ? clampedBefore - clampedAfter : clampedAfter - clampedBefore;
        const cpLoss = isBest ? 0 : Math.max(0, Math.min(1000, rawDiff));

        let classification = classifyMoveLoss(cpLoss, book, isBest);
        if (applied.san.includes('#')) classification = 'best';

        if (!book) {
          if (side === 'w') {
            wLossSum += cpLoss;
            wCount++;
          } else {
            bLossSum += cpLoss;
            bCount++;
          }
        }

        nextAnnotated.push({
          ...mv,
          san: applied.san,
          from: applied.from,
          to: applied.to,
          fenAfter: replay.fen(),
          evalBeforeCp: clampedBefore,
          evalCp: clampedAfter,
          cpLoss: Math.round(cpLoss),
          bestSan: beforeAnalysis?.bestSan || undefined,
          bestFrom: beforeAnalysis?.bestMove?.from,
          bestTo: beforeAnalysis?.bestMove?.to,
          classification,
        });
        idx++;
      }

      setProgress(Math.round((idx / sourceMoves.length) * 100));
      setAnnotated([...nextAnnotated, ...sourceMoves.slice(idx)]);
      setEvalSeries([...nextEvalSeries]);

      if (idx < sourceMoves.length) {
        window.setTimeout(processChunk, 12);
      } else {
        setAccuracyWhite(wCount > 0 ? lossToAccuracy(wLossSum / wCount) : 95);
        setAccuracyBlack(bCount > 0 ? lossToAccuracy(bLossSum / bCount) : 95);
        setAnalyzing(false);
      }
    };

    const startTimer = window.setTimeout(processChunk, 20);
    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
    };
  }, [game.id, game.moves, startFen]);

  const maxIdx = Math.max(0, fens.length - 1);
  const safeCursor = Math.min(cursor, maxIdx);
  const currentFen = fens[safeCursor] || startFen;
  const activeMove: MoveRecord | null = safeCursor > 0 ? annotated[safeCursor - 1] || null : null;
  const nextMove: MoveRecord | null = safeCursor < annotated.length ? annotated[safeCursor] || null : null;

  // Replay playback timer
  useEffect(() => {
    if (!playing) return;
    if (safeCursor >= maxIdx) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => setCursor((c) => Math.min(maxIdx, c + 1)), 950);
    return () => clearTimeout(t);
  }, [playing, safeCursor, maxIdx]);

  // Auto-scroll active move button into view
  useEffect(() => {
    activeMoveBtnRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [safeCursor]);

  // Keyboard navigation (Desktop & Bluetooth keyboards)
  const stepTo = useCallback(
    (idx: number) => {
      setPlaying(false);
      setCursor(Math.max(0, Math.min(maxIdx, idx)));
    },
    [maxIdx]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepTo(safeCursor - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepTo(safeCursor + 1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        stepTo(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        stepTo(maxIdx);
      } else if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [maxIdx, onClose, safeCursor, stepTo]);

  // Build crisp engine arrows (green = engine best move, red = blunder/mistake played move)
  const boardArrows: BoardArrow[] = useMemo(() => {
    const list: BoardArrow[] = [];
    if (arrowMode === 'best-before' && activeMove) {
      const isError =
        activeMove.classification === 'inaccuracy' ||
        activeMove.classification === 'mistake' ||
        activeMove.classification === 'blunder';
      if (isError) {
        list.push({ from: activeMove.from, to: activeMove.to, color: '#e86258' });
      }
      if (activeMove.bestFrom && activeMove.bestTo && activeMove.bestSan !== activeMove.san) {
        list.push({ from: activeMove.bestFrom, to: activeMove.bestTo, color: '#56c28c' });
      }
    } else if (nextMove?.bestFrom && nextMove?.bestTo) {
      list.push({ from: nextMove.bestFrom, to: nextMove.bestTo, color: '#56c28c' });
    }
    return list;
  }, [activeMove, arrowMode, nextMove]);

  const currentScoreCp =
    activeMove?.evalCp ?? evalSeries[safeCursor] ?? evalSeries[evalSeries.length - 1] ?? 0;
  const whitePct = Math.max(6, Math.min(94, 50 + Math.tanh(currentScoreCp / 420) * 44));

  const counts = useMemo(() => {
    const summary = { best: 0, inaccuracy: 0, mistake: 0, blunder: 0 };
    for (const m of annotated) {
      if (m.classification === 'best' || m.classification === 'brilliant' || m.classification === 'great') summary.best++;
      else if (m.classification === 'inaccuracy') summary.inaccuracy++;
      else if (m.classification === 'mistake') summary.mistake++;
      else if (m.classification === 'blunder') summary.blunder++;
    }
    return summary;
  }, [annotated]);

  const nextMistakeIdx = useMemo(() => {
    for (let i = safeCursor; i < annotated.length; i++) {
      const c = annotated[i].classification;
      if (c === 'blunder' || c === 'mistake') return i + 1;
    }
    for (let i = 0; i < safeCursor; i++) {
      const c = annotated[i].classification;
      if (c === 'blunder' || c === 'mistake') return i + 1;
    }
    return null;
  }, [annotated, safeCursor]);

  const evalGraphPath = useMemo(() => {
    if (evalSeries.length < 2) return '';
    const w = 100;
    const h = 44;
    return evalSeries
      .map((cp, i) => {
        const x = (i / Math.max(1, evalSeries.length - 1)) * w;
        const pct = 0.5 - Math.tanh(cp / 460) * 0.44;
        const y = pct * h;
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`;
      })
      .join(' ');
  }, [evalSeries]);

  const evalAreaPath = useMemo(() => {
    if (!evalGraphPath) return '';
    return `${evalGraphPath} L 100 44 L 0 44 Z`;
  }, [evalGraphPath]);

  const activeBadge = activeMove?.classification ? BADGE_STYLE[activeMove.classification] : null;
  const cursorGraphX = evalSeries.length > 1 ? (safeCursor / (evalSeries.length - 1)) * 100 : 0;

  return (
    <div className="fixed inset-0 z-50 h-[100dvh] w-full bg-[#080a0f]/96 flex flex-col overflow-hidden anim-view-enter pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      {/* Header */}
      <div className="h-12 sm:h-14 shrink-0 px-3 sm:px-5 bg-[#10131b] border-b border-[#ede9df]/12 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-4 h-4 text-[#c8a256] shrink-0" />
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-semibold text-[#ede9df] truncate">
              {game.whiteName} vs {game.blackName}
            </div>
            <div className="text-[10px] sm:text-[11px] font-mono-num text-[#989eab] truncate">
              {game.result} · {game.reason} · {game.opening}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
            className="p-2 rounded-lg bg-[#1d2230] hover:bg-[#2a3145] text-[#ede9df] cursor-pointer"
            title="Flip board"
          >
            <FlipVertical2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 sm:px-3 py-1.5 rounded-lg bg-[#1d2230] hover:bg-[#2a3145] text-xs font-semibold text-[#ede9df] flex items-center gap-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span className="hidden sm:inline">Close</span>
          </button>
        </div>
      </div>

      {/* Analysis Progress Strip */}
      {analyzing && (
        <div className="shrink-0 px-4 py-1.5 bg-[#151a26] border-b border-[#c8a256]/25 flex items-center gap-3 text-[11px] font-mono-num text-[#f0cf7d]">
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span className="shrink-0">Analyzing moves… {progress}%</span>
          <div className="flex-1 h-1.5 rounded-full bg-[#0c0f16] overflow-hidden">
            <div className="h-full bg-[#c8a256] transition-all duration-150" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Board + Eval Bar */}
        <div className="flex-none lg:flex-1 flex items-center justify-center bg-[#0a0c10] p-2.5 sm:p-4 lg:p-6 gap-2 sm:gap-3 min-h-[250px] max-h-[50dvh] lg:max-h-full lg:h-full overflow-hidden">
          {/* Vertical Eval Bar */}
          <div className="h-[min(100%,480px)] w-3 sm:w-4 rounded-full bg-[#1b202d] border border-[#ede9df]/15 overflow-hidden flex flex-col justify-end shrink-0 relative">
            <div
              className="w-full bg-[#f0eadc] transition-all duration-300"
              style={{ height: `${whitePct}%` }}
            />
          </div>

          <div className="h-full aspect-square max-w-[min(calc(100vw-46px),560px)] max-h-full flex items-center justify-center">
            {settings.renderMode === '3d' ? (
              <ChessBoard3D
                fen={currentFen}
                orientation={orientation}
                selectedSquare={null}
                legalTargets={[]}
                lastMove={activeMove ? { from: activeMove.from, to: activeMove.to } : null}
                onSquareClick={() => {}}
                whitePieceSetId={settings.whitePieceSetId}
                blackPieceSetId={settings.blackPieceSetId}
                environmentId={settings.environmentId}
                cameraPreset="classic"
                animationIntensity={settings.animationIntensity}
                graphicsQuality={settings.graphicsQuality}
                showLegalMoves={false}
                showLastMove
                showCoordinates={settings.showCoordinates}
                ambientEffects={false}
                brightness={settings.brightness}
                pieceScale={settings.pieceScale}
                reducedMotion={settings.reducedMotion}
                arrows={boardArrows}
                interactive
                className="w-full h-full"
              />
            ) : (
              <ChessBoard2D
                fen={currentFen}
                orientation={orientation}
                selectedSquare={null}
                legalTargets={[]}
                lastMove={activeMove ? { from: activeMove.from, to: activeMove.to } : null}
                onSquareClick={() => {}}
                showLegalMoves={false}
                showLastMove
                showCoordinates={settings.showCoordinates}
                theme={settings.boardColorTheme2D}
                arrows={boardArrows}
                reducedMotion={settings.reducedMotion}
                className="w-full h-full max-w-full"
              />
            )}
          </div>
        </div>

        {/* Side Analysis Panel */}
        <aside className="flex-1 lg:flex-none lg:w-[390px] min-h-0 bg-[#12151e] border-t lg:border-t-0 lg:border-l border-[#ede9df]/10 flex flex-col overflow-hidden">
          <div className="shrink-0 p-3 sm:p-4 border-b border-[#ede9df]/10 space-y-2.5">
            {/* Accuracy Cards */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="px-3 py-2 rounded-xl bg-[#181d29] border border-[#ede9df]/10 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] text-[#989eab] truncate">{game.whiteName} (W)</div>
                  <div className="font-mono-num text-lg sm:text-xl font-bold text-[#f2eee4]">
                    {analyzing && progress < 100 ? '…' : `${accuracyWhite}%`}
                  </div>
                </div>
                <span className="font-mono-num text-[11px] font-bold text-[#c8a256] shrink-0">
                  {formatEvalScore(currentScoreCp)}
                </span>
              </div>
              <div className="px-3 py-2 rounded-xl bg-[#181d29] border border-[#ede9df]/10">
                <div className="text-[10px] text-[#989eab] truncate">{game.blackName} (B)</div>
                <div className="font-mono-num text-lg sm:text-xl font-bold text-[#c8a256]">
                  {analyzing && progress < 100 ? '…' : `${accuracyBlack}%`}
                </div>
              </div>
            </div>

            {/* Interactive Evaluation Sparkline */}
            {evalSeries.length > 1 && (
              <div
                className="relative h-11 w-full rounded-lg bg-[#0c0f16] border border-[#ede9df]/10 overflow-hidden cursor-pointer"
                title="Click anywhere on the graph to jump to that move"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
                  stepTo(Math.round(ratio * maxIdx));
                }}
              >
                <svg viewBox="0 0 100 44" preserveAspectRatio="none" className="w-full h-full">
                  <line x1="0" y1="22" x2="100" y2="22" stroke="rgba(237,233,223,0.18)" strokeWidth="0.4" />
                  <path d={evalAreaPath} fill="rgba(240,234,220,0.2)" />
                  <path d={evalGraphPath} fill="none" stroke="#c8a256" strokeWidth="1.2" />
                  <line x1={cursorGraphX} y1="0" x2={cursorGraphX} y2="44" stroke="#56c28c" strokeWidth="1.1" />
                </svg>
              </div>
            )}

            {/* Move Classification Summary + Key Mistake Jump */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num">
              <div className="flex items-center gap-2.5">
                <span className="text-[#6ed4a2]">★ {counts.best}</span>
                <span className="text-[#f0c75f]">?! {counts.inaccuracy}</span>
                <span className="text-[#f09250]">? {counts.mistake}</span>
                <span className="text-[#e86258]">?? {counts.blunder}</span>
              </div>
              {nextMistakeIdx !== null && (
                <button
                  type="button"
                  onClick={() => stepTo(nextMistakeIdx)}
                  className="px-2 py-0.5 rounded bg-[#2b1d1c] hover:bg-[#3e2725] border border-[#e86258]/40 text-[#f59c95] text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <AlertTriangle className="w-3 h-3" />
                  <span>Jump Mistake</span>
                </button>
              )}
            </div>

            {/* Active Move Verdict Card */}
            <div className="p-2.5 rounded-lg bg-[#0d1018] border border-[#ede9df]/10 space-y-1.5">
              {activeMove ? (
                <>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono-num font-bold text-[#ede9df]">
                        {Math.floor((safeCursor - 1) / 2) + 1}
                        {(safeCursor - 1) % 2 === 0 ? '.' : '...'} {activeMove.san}
                      </span>
                      {activeBadge && (
                        <span className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${activeBadge.bg} ${activeBadge.cls}`}>
                          {activeBadge.label} {activeBadge.name}
                        </span>
                      )}
                    </div>
                    <span className="font-mono-num text-[11px] text-[#989eab] shrink-0">
                      {typeof activeMove.cpLoss === 'number' && activeMove.cpLoss > 0
                        ? `-${(activeMove.cpLoss / 100).toFixed(1)}`
                        : '0.0'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#a5abb8]">
                    <span className="truncate">
                      {activeMove.bestSan && activeMove.bestSan !== activeMove.san
                        ? `Best was ${activeMove.bestSan}`
                        : activeMove.classification === 'book'
                          ? 'Standard opening theory'
                          : 'Strong engine choice'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setArrowMode((m) => (m === 'best-before' ? 'best-reply' : 'best-before'))}
                      className="text-[10px] text-[#c8a256] hover:underline shrink-0 cursor-pointer"
                    >
                      {arrowMode === 'best-before' ? 'Show Next Best' : 'Show Played vs Best'}
                    </button>
                  </div>
                </>
              ) : (
                <div className="text-[11px] text-[#989eab] flex items-center justify-between">
                  <span>Starting position · Use arrows or tap moves to review.</span>
                  {nextMove?.bestSan && <span className="font-mono-num text-[#6ed4a2]">Best: {nextMove.bestSan}</span>}
                </div>
              )}
            </div>
          </div>

          {/* Clickable Move List */}
          <div ref={movesContainerRef} className="flex-1 min-h-0 overflow-y-auto p-2.5 sm:p-3">
            {annotated.length === 0 ? (
              <div className="text-xs text-[#8f96a6] p-4 text-center">No moves recorded in this game.</div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                {annotated.map((mv, i) => {
                  const idx = i + 1;
                  const active = safeCursor === idx;
                  const badge = mv.classification ? BADGE_STYLE[mv.classification] : null;
                  return (
                    <button
                      key={`${idx}-${mv.san}`}
                      ref={active ? activeMoveBtnRef : undefined}
                      type="button"
                      onClick={() => stepTo(idx)}
                      className={`px-2.5 py-2 rounded-lg text-left text-xs font-mono-num flex items-center justify-between cursor-pointer transition-colors touch-manipulation ${
                        active
                          ? 'bg-[#c8a256] text-[#111318] font-bold'
                          : 'bg-[#171b27] text-[#d6d9e0] hover:bg-[#212738]'
                      }`}
                    >
                      <span className="truncate">
                        {i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : '...'}
                        {mv.san}
                      </span>
                      {badge && (
                        <span className={active ? 'text-[#111318] font-bold ml-1' : `${badge.cls} ml-1`}>
                          {badge.label}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Sticky Playback Controls */}
          <div className="shrink-0 p-2.5 sm:p-3 bg-[#0e1118] border-t border-[#ede9df]/10 grid grid-cols-5 gap-1.5">
            <button
              type="button"
              onClick={() => stepTo(0)}
              className="py-2.5 rounded-lg bg-[#1c2230] hover:bg-[#283044] flex items-center justify-center cursor-pointer touch-manipulation"
              title="First move (Home)"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => stepTo(safeCursor - 1)}
              className="py-2.5 rounded-lg bg-[#1c2230] hover:bg-[#283044] flex items-center justify-center cursor-pointer touch-manipulation"
              title="Previous move (Left Arrow)"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (safeCursor >= maxIdx) setCursor(0);
                setPlaying((p) => !p);
              }}
              className="py-2.5 rounded-lg bg-[#c8a256] hover:bg-[#e0ba68] text-[#111318] flex items-center justify-center cursor-pointer touch-manipulation"
              title="Play/Pause replay (Space)"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => stepTo(safeCursor + 1)}
              className="py-2.5 rounded-lg bg-[#1c2230] hover:bg-[#283044] flex items-center justify-center cursor-pointer touch-manipulation"
              title="Next move (Right Arrow)"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => stepTo(maxIdx)}
              className="py-2.5 rounded-lg bg-[#1c2230] hover:bg-[#283044] flex items-center justify-center cursor-pointer touch-manipulation"
              title="Final move (End)"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
