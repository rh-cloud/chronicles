import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import type { PieceColor, PieceType } from '../types/chess';
import { getCheckKingSquare } from '../chess/rules';
import type { BoardArrow } from './ChessBoard3D';
import { ChessPieceSVG } from './ChessPiecesSVG';
import { AVATAR_FRAMES } from '../chess/progression';

type BoardCell = { type: PieceType; color: PieceColor } | null;

function parsePlacementFallback(fen: string): BoardCell[][] {
  const rows: BoardCell[][] = [];
  const placement = (fen || '').trim().split(/\s+/)[0] || '';
  const rankStrs = placement.split('/');
  for (let r = 0; r < 8; r++) {
    const row: BoardCell[] = [];
    const rs = rankStrs[r] || '8';
    for (let i = 0; i < rs.length && row.length < 8; i++) {
      const ch = rs[i];
      const num = parseInt(ch, 10);
      if (!Number.isNaN(num) && num >= 1 && num <= 8) {
        for (let k = 0; k < num && row.length < 8; k++) row.push(null);
      } else {
        const lower = ch.toLowerCase();
        if (lower === 'p' || lower === 'n' || lower === 'b' || lower === 'r' || lower === 'q' || lower === 'k') {
          row.push({ type: lower, color: ch === lower ? 'b' : 'w' });
        }
      }
    }
    while (row.length < 8) row.push(null);
    rows.push(row);
  }
  return rows;
}

interface ChessBoard2DProps {
  fen: string;
  orientation: PieceColor;
  selectedSquare: string | null;
  legalTargets: Array<{ to: string; isCapture: boolean }>;
  lastMove: { from: string; to: string } | null;
  onSquareClick: (square: string) => void;
  showLegalMoves: boolean;
  showLastMove: boolean;
  showCoordinates: boolean;
  blindfold?: boolean;
  theme?: 'walnut' | 'obsidian' | 'emerald' | 'marble' | 'highcontrast';
  arrows?: BoardArrow[];
  highlightSquares?: string[];
  reducedMotion?: boolean;
  celebrate?: boolean;
  className?: string;
}

const THEMES = {
  walnut: {
    light: 'linear-gradient(145deg, #efe2c8 0%, #e1cda7 100%)',
    dark: 'linear-gradient(145deg, #9d714a 0%, #7c5534 100%)',
    coordLight: '#6b4728',
    coordDark: '#f5e8cf',
    border: '#634329',
  },
  obsidian: {
    light: 'linear-gradient(145deg, #dce1ea 0%, #c2cad6 100%)',
    dark: 'linear-gradient(145deg, #434d62 0%, #2f3647 100%)',
    coordLight: '#282e3b',
    coordDark: '#eaedf4',
    border: '#252b38',
  },
  emerald: {
    light: 'linear-gradient(145deg, #eef2e4 0%, #dde4ce 100%)',
    dark: 'linear-gradient(145deg, #5c8a69 0%, #42694d 100%)',
    coordLight: '#315239',
    coordDark: '#f2f6ea',
    border: '#2e4c36',
  },
  marble: {
    light: 'linear-gradient(145deg, #f6f4ef 0%, #e4e1d9 100%)',
    dark: 'linear-gradient(145deg, #7c828e 0%, #5c626d 100%)',
    coordLight: '#424752',
    coordDark: '#f5f3ef',
    border: '#4f5561',
  },
  highcontrast: {
    light: '#ffffff',
    dark: '#181e2a',
    coordLight: '#11141a',
    coordDark: '#ffffff',
    border: '#c8a256',
  },
};

interface BurstEffect {
  id: number;
  xPct: number;
  yPct: number;
  color: string;
}

interface SlidingPiece {
  id: number;
  color: PieceColor;
  type: PieceType;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  isKnight: boolean;
  started: boolean;
}

const SPARK_VECTORS = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2;
  const dist = 28 + (i % 3) * 14;
  return {
    tx: `${Math.round(Math.cos(angle) * dist)}px`,
    ty: `${Math.round(Math.sin(angle) * dist)}px`,
  };
});

const CONFETTI_PIECES = Array.from({ length: 24 }, (_, i) => ({
  left: `${8 + (i * 3.7) % 84}%`,
  delay: `${(i % 6) * 80}ms`,
  cx: `${((i % 2 === 0 ? 1 : -1) * (18 + (i * 11) % 42))}px`,
  color: i % 3 === 0 ? '#e3c378' : i % 3 === 1 ? '#57b887' : '#f4eee0',
}));

export const ChessBoard2D: React.FC<ChessBoard2DProps> = ({
  fen,
  orientation,
  selectedSquare,
  legalTargets,
  lastMove,
  onSquareClick,
  showLegalMoves,
  showLastMove,
  showCoordinates,
  blindfold = false,
  theme = 'walnut',
  arrows = [],
  highlightSquares = [],
  reducedMotion = false,
  celebrate = false,
  className = '',
}) => {
  const palette = THEMES[theme] || THEMES.walnut;
  const prevFenRef = useRef<string>(fen);
  const effectSeqRef = useRef<number>(1);
  const [burst, setBurst] = useState<BurstEffect | null>(null);
  const [shakeClass, setShakeClass] = useState('');
  const [sliding, setSliding] = useState<SlidingPiece | null>(null);
  const [hiddenDest, setHiddenDest] = useState<string | null>(null);

  const { grid, checkSq } = useMemo<{ grid: BoardCell[][]; checkSq: string | null }>(() => {
    try {
      const chess = new Chess(fen);
      return {
        grid: chess.board(),
        checkSq: getCheckKingSquare(chess),
      };
    } catch {
      return {
        grid: parsePlacementFallback(fen),
        checkSq: null,
      };
    }
  }, [fen]);

  const sqToPercent = (sq: string) => {
    const f = sq.charCodeAt(0) - 97;
    const r = 8 - parseInt(sq[1], 10);
    const col = orientation === 'w' ? f : 7 - f;
    const row = orientation === 'w' ? r : 7 - r;
    return { x: (col + 0.5) * 12.5, y: (row + 0.5) * 12.5 };
  };

  // Detect moves, captures, and checks to trigger smooth slide, capture sparks & micro impact shake
  useEffect(() => {
    const prevFen = prevFenRef.current;
    prevFenRef.current = fen;
    if (reducedMotion || !lastMove || prevFen === fen) return;

    let hadCapture = false;
    let isCheckNow = false;
    let movedColor: PieceColor | null = null;
    let movedType: PieceType | null = null;

    try {
      const prevChess = new Chess(prevFen);
      const currChess = new Chess(fen);
      const prevTarget = prevChess.get(lastMove.to as Parameters<Chess['get']>[0]);
      const currTarget = currChess.get(lastMove.to as Parameters<Chess['get']>[0]);
      hadCapture = Boolean(prevTarget);
      isCheckNow = currChess.inCheck();
      if (currTarget) {
        movedColor = currTarget.color;
        movedType = currTarget.type;
      }
    } catch {
      return;
    }

    const fromP = sqToPercent(lastMove.from);
    const toP = sqToPercent(lastMove.to);
    const id = effectSeqRef.current++;

    if (movedColor && movedType) {
      setHiddenDest(lastMove.to);
      setSliding({
        id,
        color: movedColor,
        type: movedType,
        fromX: fromP.x,
        fromY: fromP.y,
        toX: toP.x,
        toY: toP.y,
        isKnight: movedType === 'n',
        started: false,
      });

      const raf = requestAnimationFrame(() => {
        setSliding((s) => (s && s.id === id ? { ...s, started: true } : s));
      });
      const doneTimer = window.setTimeout(() => {
        setSliding((s) => (s && s.id === id ? null : s));
        setHiddenDest((d) => (d === lastMove.to ? null : d));
      }, 215);

      if (hadCapture || isCheckNow) {
        setBurst({ id, xPct: toP.x, yPct: toP.y, color: isCheckNow ? '#ef6358' : '#e5be66' });
        setShakeClass(isCheckNow ? 'anim-shake-heavy' : 'anim-shake-soft');
        const shakeTimer = window.setTimeout(() => setShakeClass(''), 440);
        const burstTimer = window.setTimeout(() => setBurst((b) => (b && b.id === id ? null : b)), 560);
        return () => {
          cancelAnimationFrame(raf);
          clearTimeout(doneTimer);
          clearTimeout(shakeTimer);
          clearTimeout(burstTimer);
        };
      }

      return () => {
        cancelAnimationFrame(raf);
        clearTimeout(doneTimer);
      };
    }
  }, [fen, lastMove, reducedMotion]);

  const targetMap = useMemo(() => {
    const m = new Map<string, boolean>();
    for (const t of legalTargets) m.set(t.to, t.isCapture);
    return m;
  }, [legalTargets]);

  const hlSet = useMemo(() => new Set(highlightSquares), [highlightSquares]);

  const ranks = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
  const files = orientation === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];

  return (
    <div
      className={`relative aspect-square w-full max-w-[680px] select-none rounded-xl overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.65)] touch-manipulation ${shakeClass} ${className}`}
      style={{ border: `clamp(3px, 1vw, 6px) solid ${palette.border}`, boxShadow: '0 24px 60px rgba(0,0,0,0.62), inset 0 0 0 1px rgba(200,162,86,0.35)' }}
    >
      <div className="grid grid-cols-8 grid-rows-8 w-full h-full relative">
        {ranks.map((rIdx, rowPos) =>
          files.map((cIdx, colPos) => {
            const sqObj = grid[rIdx][cIdx];
            const sq = `${String.fromCharCode(97 + cIdx)}${8 - rIdx}`;
            const isLight = (rIdx + cIdx) % 2 === 0;
            const isSelected = selectedSquare === sq;
            const isLast = showLastMove && lastMove && (lastMove.from === sq || lastMove.to === sq);
            const isCheck = checkSq === sq;
            const isHl = hlSet.has(sq);
            const legalCap = targetMap.get(sq);
            const hasLegal = legalCap !== undefined;
            const hidePiece = blindfold || hiddenDest === sq;

            return (
              <button
                key={sq}
                type="button"
                onClick={() => onSquareClick(sq)}
                aria-label={`${sq}${sqObj ? ` ${sqObj.color === 'w' ? 'White' : 'Black'} ${sqObj.type}` : ''}`}
                className="relative flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c8a256] focus-visible:z-10 cursor-pointer transition-transform duration-100 active:scale-[0.98] touch-manipulation"
                style={{
                  background: isLight ? palette.light : palette.dark,
                }}
              >
                {isLast && (
                  <span className="absolute inset-0 bg-[#dfb24d]/40 pointer-events-none anim-move-trail" />
                )}
                {isHl && (
                  <span className="absolute inset-0 bg-[#5ea3bf]/34 pointer-events-none" />
                )}
                {isSelected && (
                  <span className="absolute inset-0 bg-[#f0c75f]/58 ring-inset ring-2 ring-[#f5d98a] pointer-events-none" />
                )}
                {isCheck && (
                  <span
                    className="absolute inset-0 pointer-events-none anim-check-pulse"
                    style={{ background: 'radial-gradient(circle, rgba(235,68,58,0.92) 0%, rgba(168,22,18,0.32) 82%)' }}
                  />
                )}

                {sqObj && !hidePiece && (
                  <div
                    className={`w-full h-full flex items-center justify-center transition-transform duration-150 ${
                      isSelected ? 'scale-110 -translate-y-0.5' : 'hover:scale-105'
                    }`}
                  >
                    <ChessPieceSVG color={sqObj.color} type={sqObj.type} />
                  </div>
                )}

                {showLegalMoves && hasLegal && !legalCap && (
                  <span className="absolute w-[28%] h-[28%] rounded-full bg-black/28 ring-1 ring-white/15 pointer-events-none" />
                )}
                {showLegalMoves && hasLegal && legalCap && (
                  <span className="absolute inset-[6%] rounded-full border-[4.5px] border-[#d44a42]/85 pointer-events-none" />
                )}

                {showCoordinates && colPos === 0 && (
                  <span
                    className="absolute top-0.5 left-1 text-[10px] font-mono-num font-bold pointer-events-none opacity-85"
                    style={{ color: isLight ? palette.coordLight : palette.coordDark }}
                  >
                    {8 - rIdx}
                  </span>
                )}
                {showCoordinates && rowPos === 7 && (
                  <span
                    className="absolute bottom-0.5 right-1 text-[10px] font-mono-num font-bold pointer-events-none opacity-85"
                    style={{ color: isLight ? palette.coordLight : palette.coordDark }}
                  >
                    {String.fromCharCode(97 + cIdx)}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Smooth Sliding Piece Overlay */}
      {sliding && !blindfold && (
        <div
          className="absolute w-[12.5%] h-[12.5%] flex items-center justify-center pointer-events-none z-20"
          style={{
            left: `${sliding.fromX - 6.25}%`,
            top: `${sliding.fromY - 6.25}%`,
            transform: sliding.started
              ? `translate3d(${(sliding.toX - sliding.fromX) * 8}%, ${(sliding.toY - sliding.fromY) * 8}%, 0) scale(1)`
              : `translate3d(0, 0, 0) scale(${sliding.isKnight ? 1.24 : 1.08})`,
            transition: 'transform 195ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <ChessPieceSVG color={sliding.color} type={sliding.type} />
        </div>
      )}

      {/* Radial Capture & Check Spark Burst */}
      {burst && !reducedMotion && (
        <div
          key={burst.id}
          className="absolute pointer-events-none z-30"
          style={{ left: `${burst.xPct}%`, top: `${burst.yPct}%` }}
        >
          <span
            className="absolute -left-6 -top-6 w-12 h-12 rounded-full border-2 anim-impact-ring"
            style={{ borderColor: burst.color }}
          />
          {SPARK_VECTORS.map((v, idx) => (
            <span
              key={idx}
              className="absolute -left-1 -top-1 w-2 h-2 rounded-full anim-spark"
              style={
                {
                  backgroundColor: idx % 2 === 0 ? burst.color : '#fff6d6',
                  '--tx': v.tx,
                  '--ty': v.ty,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Victory Confetti Burst */}
      {celebrate && !reducedMotion && (
        <div className="absolute inset-0 pointer-events-none z-30 overflow-hidden">
          {CONFETTI_PIECES.map((c, idx) => (
            <span
              key={idx}
              className="absolute top-0 w-2 h-3 rounded-sm anim-confetti"
              style={
                {
                  left: c.left,
                  backgroundColor: c.color,
                  animationDelay: c.delay,
                  '--cx': c.cx,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* SVG Move Arrows Overlay */}
      {arrows.length > 0 && (
        <svg className="absolute inset-0 w-full h-full pointer-events-none z-10" viewBox="0 0 100 100">
          <defs>
            <marker id="arrow-gold" markerWidth="4" markerHeight="4" refX="2.5" refY="2" orient="auto">
              <polygon points="0 0, 4 2, 0 4" fill="#c8a256" />
            </marker>
            <marker id="arrow-green" markerWidth="4" markerHeight="4" refX="2.5" refY="2" orient="auto">
              <polygon points="0 0, 4 2, 0 4" fill="#56c28c" />
            </marker>
            <marker id="arrow-blue" markerWidth="4" markerHeight="4" refX="2.5" refY="2" orient="auto">
              <polygon points="0 0, 4 2, 0 4" fill="#60a5fa" />
            </marker>
            <marker id="arrow-red" markerWidth="4" markerHeight="4" refX="2.5" refY="2" orient="auto">
              <polygon points="0 0, 4 2, 0 4" fill="#e06c5b" />
            </marker>
          </defs>
          {arrows.map((a, i) => {
            const s = sqToPercent(a.from);
            const e = sqToPercent(a.to);
            const c = (a.color || '#c8a256').toLowerCase();
            const markerId =
              c === '#56c28c' || c === '#6ed4a2' || c === 'green'
                ? 'url(#arrow-green)'
                : c === '#60a5fa' || c === 'blue'
                  ? 'url(#arrow-blue)'
                  : c === '#e06c5b' || c === '#e86258' || c === 'red'
                    ? 'url(#arrow-red)'
                    : 'url(#arrow-gold)';
            return (
              <line
                key={i}
                x1={s.x}
                y1={s.y}
                x2={e.x}
                y2={e.y}
                stroke={a.color || '#c8a256'}
                strokeWidth="1.9"
                strokeLinecap="round"
                opacity="0.9"
                markerEnd={markerId}
              />
            );
          })}
        </svg>
      )}
    </div>
  );
};

// Keep helper export handy if any view checks frame classes
export { AVATAR_FRAMES };
