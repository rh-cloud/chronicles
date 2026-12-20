import { Chess, type Move } from 'chess.js';
import type { MoveClassification, MoveRecord, PieceType } from '../types/chess';
import { isBookMove } from './openings';

// PeSTO-inspired piece values (centipawns)
const BASE_VALUE: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 335,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from White's perspective (rank 8 at index 0..7 down to rank 1 at index 56..63)
const PST: Record<PieceType, number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0,
    50, 50, 50, 50, 50, 50, 50, 50,
    12, 14, 22, 32, 32, 22, 14, 12,
    6, 8, 14, 28, 28, 14, 8, 6,
    2, 2, 4, 22, 22, 4, 2, 2,
    4, -4, -10, 0, 0, -10, -4, 4,
    4, 10, 10, -22, -22, 10, 10, 4,
    0, 0, 0, 0, 0, 0, 0, 0,
  ],
  n: [
    -50, -40, -30, -30, -30, -30, -40, -50,
    -40, -20, 0, 0, 0, 0, -20, -40,
    -30, 2, 14, 18, 18, 14, 2, -30,
    -30, 6, 16, 22, 22, 16, 6, -30,
    -30, 2, 16, 22, 22, 16, 2, -30,
    -30, 6, 12, 16, 16, 12, 6, -30,
    -40, -20, 0, 5, 5, 0, -20, -40,
    -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  b: [
    -20, -10, -10, -10, -10, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 6, 12, 12, 6, 0, -10,
    -10, 6, 8, 12, 12, 8, 6, -10,
    -10, 2, 12, 12, 12, 12, 2, -10,
    -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 6, 0, 0, 0, 0, 6, -10,
    -20, -10, -10, -10, -10, -10, -10, -20,
  ],
  r: [
    0, 0, 0, 0, 0, 0, 0, 0,
    6, 10, 10, 10, 10, 10, 10, 6,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    0, 0, 2, 6, 6, 2, 0, 0,
  ],
  q: [
    -20, -10, -10, -5, -5, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5,
    -10, 5, 5, 5, 5, 5, 0, -10,
    -10, 0, 5, 0, 0, 0, 0, -10,
    -20, -10, -10, -5, -5, -10, -10, -20,
  ],
  k: [
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -20, -30, -30, -40, -40, -30, -30, -20,
    -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20,
    20, 32, 12, 0, 0, 12, 32, 20,
  ],
};

export interface EvalLine {
  san: string;
  from: string;
  to: string;
  scoreCp: number; // Always from White's perspective
  pv: string[];
}

export interface EngineAnalysisResult {
  scoreCp: number; // From White's perspective
  mateIn: number | null; // Positive = White mates, Negative = Black mates
  bestMove: Move | null;
  bestSan: string | null;
  lines: EvalLine[];
  nodes: number;
  depth: number;
}

const MATE_SCORE = 30000;

export function evaluatePosition(chess: Chess): number {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -MATE_SCORE : MATE_SCORE;
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isInsufficientMaterial()) {
    return 0;
  }

  let score = 0;
  const board = chess.board();
  let whiteBishops = 0;
  let blackBishops = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const base = BASE_VALUE[piece.type];
      const idx = piece.color === 'w' ? r * 8 + c : (7 - r) * 8 + c;
      const pos = PST[piece.type][idx];

      if (piece.type === 'b') {
        if (piece.color === 'w') whiteBishops++;
        else blackBishops++;
      }

      if (piece.color === 'w') score += base + pos;
      else score -= base + pos;
    }
  }

  if (whiteBishops >= 2) score += 32;
  if (blackBishops >= 2) score -= 32;

  return score;
}

function scoreMoveOrder(move: Move): number {
  let score = 0;
  if (move.captured) {
    score += 10 * BASE_VALUE[move.captured] - BASE_VALUE[move.piece];
  }
  if (move.promotion) {
    score += BASE_VALUE[move.promotion];
  }
  if (move.san.includes('+')) score += 60;
  if (move.san.includes('#')) score += 10000;
  if (move.flags.includes('k') || move.flags.includes('q')) score += 50;
  return score;
}

export function analyzePosition(
  fen: string,
  depth = 2,
  multiPv = 3,
  nodeLimit = 35000
): EngineAnalysisResult {
  const chess = new Chess(fen);
  const legalMoves = chess.moves({ verbose: true });
  if (legalMoves.length === 0) {
    const scoreCp = evaluatePosition(chess);
    return {
      scoreCp,
      mateIn: chess.isCheckmate() ? (chess.turn() === 'w' ? -0 : 0) : null,
      bestMove: null,
      bestSan: null,
      lines: [],
      nodes: 1,
      depth,
    };
  }

  const startSide = chess.turn();
  let nodes = 0;

  function quiesce(alpha: number, beta: number, qDepth: number): number {
    nodes++;
    const sign = chess.turn() === 'w' ? 1 : -1;
    const standPat = sign * evaluatePosition(chess);
    if (qDepth === 0 || nodes > nodeLimit) return standPat;
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;

    const captures = chess
      .moves({ verbose: true })
      .filter((m) => m.captured || m.promotion)
      .sort((a, b) => scoreMoveOrder(b) - scoreMoveOrder(a));

    for (const m of captures) {
      chess.move(m);
      const score = -quiesce(-beta, -alpha, qDepth - 1);
      chess.undo();
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  }

  function negamax(d: number, alpha: number, beta: number, ply: number): { score: number; pv: string[] } {
    nodes++;
    if (chess.isCheckmate()) {
      return { score: -(MATE_SCORE - ply), pv: [] };
    }
    if (chess.isDraw() || chess.isStalemate() || chess.isInsufficientMaterial()) {
      return { score: 0, pv: [] };
    }
    if (d <= 0 || nodes > nodeLimit) {
      return { score: quiesce(alpha, beta, 2), pv: [] };
    }

    const moves = chess.moves({ verbose: true }).sort((a, b) => scoreMoveOrder(b) - scoreMoveOrder(a));
    let bestScore = -Infinity;
    let bestPv: string[] = [];

    for (const m of moves) {
      chess.move(m);
      const child = negamax(d - 1, -beta, -alpha, ply + 1);
      chess.undo();
      const score = -child.score;
      if (score > bestScore) {
        bestScore = score;
        bestPv = [m.san, ...child.pv.slice(0, 5)];
      }
      if (score > alpha) alpha = score;
      if (alpha >= beta) break;
    }
    return { score: bestScore, pv: bestPv };
  }

  // Evaluate root moves
  const ordered = [...legalMoves].sort((a, b) => scoreMoveOrder(b) - scoreMoveOrder(a));
  const evaluated: Array<{ move: Move; whiteScore: number; pv: string[] }> = [];

  for (const m of ordered) {
    chess.move(m);
    const res = negamax(Math.max(0, depth - 1), -MATE_SCORE, MATE_SCORE, 1);
    chess.undo();
    const scoreForMover = -res.score;
    const whiteScore = startSide === 'w' ? scoreForMover : -scoreForMover;
    evaluated.push({
      move: m,
      whiteScore,
      pv: [m.san, ...res.pv],
    });
    if (nodes > nodeLimit && evaluated.length >= Math.min(ordered.length, multiPv)) {
      break;
    }
  }

  evaluated.sort((a, b) => (startSide === 'w' ? b.whiteScore - a.whiteScore : a.whiteScore - b.whiteScore));

  const top = evaluated[0];
  let mateIn: number | null = null;
  if (Math.abs(top.whiteScore) > MATE_SCORE - 500) {
    const pliesToMate = MATE_SCORE - Math.abs(top.whiteScore);
    const movesToMate = Math.ceil(pliesToMate / 2);
    mateIn = top.whiteScore > 0 ? movesToMate : -movesToMate;
  }

  return {
    scoreCp: top.whiteScore,
    mateIn,
    bestMove: top.move,
    bestSan: top.move.san,
    lines: evaluated.slice(0, multiPv).map((e) => ({
      san: e.move.san,
      from: e.move.from,
      to: e.move.to,
      scoreCp: e.whiteScore,
      pv: e.pv,
    })),
    nodes,
    depth,
  };
}

export interface BotMoveOptions {
  openingBook?: string[];
  evalBias?: {
    captureHunger: number;
    aggression: number;
    kingSafety: number;
    centerControl: number;
    development: number;
  };
}

const CENTER_SQUARES = new Set(['d4', 'e4', 'd5', 'e5', 'c4', 'f4', 'c5', 'f5']);

export function pickBotMove(
  fen: string,
  searchDepth: number,
  randomness: number,
  options?: BotMoveOptions
): Move | null {
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  if (legal.length === 0) return null;
  if (legal.length === 1) return legal[0];

  // Follow bot's signature opening repertoire when early in the game
  if (options?.openingBook && options.openingBook.length > 0) {
    const moveNumber = chess.moveNumber();
    if (moveNumber <= 4) {
      const bookCandidates = options.openingBook.filter((san) =>
        legal.some((m) => m.san === san)
      );
      if (bookCandidates.length > 0 && Math.random() > randomness * 0.45) {
        const picked = bookCandidates[0];
        const found = legal.find((m) => m.san === picked);
        if (found) return found;
      }
    }
  }

  // Beginner high-randomness shortcut for variety
  if (Math.random() < randomness * 0.52) {
    return legal[Math.floor(Math.random() * legal.length)];
  }

  const effectiveDepth = Math.min(3, Math.max(1, searchDepth));
  const nodeLimit = effectiveDepth >= 3 ? 42000 : 18000;
  const result = analyzePosition(fen, effectiveDepth, Math.min(6, legal.length), nodeLimit);
  if (!result.lines.length) return legal[0];

  // Apply personality evaluation bias across top candidate lines
  if (options?.evalBias && result.lines.length > 1) {
    const bias = options.evalBias;
    const moverSign = chess.turn() === 'w' ? 1 : -1;
    const bestWhiteScore = result.lines[0].scoreCp;

    const scored = result.lines.map((line) => {
      const mv = legal.find((m) => m.san === line.san);
      let adj = line.scoreCp * moverSign;
      // Only let personality bias nudge reasonably competitive lines
      if (mv && (bestWhiteScore - line.scoreCp) * moverSign <= 95) {
        if (mv.captured) adj += bias.captureHunger;
        if (mv.san.includes('+') || mv.san.includes('#')) adj += bias.aggression;
        if (mv.flags.includes('k') || mv.flags.includes('q')) adj += bias.kingSafety;
        if (CENTER_SQUARES.has(mv.to)) adj += bias.centerControl;
        if ((mv.piece === 'n' || mv.piece === 'b') && chess.moveNumber() <= 6) adj += bias.development;
      }
      return { line, adj, mv };
    });

    scored.sort((a, b) => b.adj - a.adj);

    if (randomness > 0.02) {
      const roll = Math.random();
      let idx = 0;
      if (roll < randomness && scored.length > 2) idx = 2;
      else if (roll < randomness * 1.45 && scored.length > 1) idx = 1;
      const chosen = scored[Math.min(idx, scored.length - 1)];
      if (chosen?.mv) return chosen.mv;
    }

    if (scored[0]?.mv) return scored[0].mv;
  }

  if (randomness > 0.02) {
    const roll = Math.random();
    let idx = 0;
    if (roll < randomness && result.lines.length > 2) idx = 2;
    else if (roll < randomness * 1.4 && result.lines.length > 1) idx = 1;
    const chosen = result.lines[Math.min(idx, result.lines.length - 1)];
    const found = legal.find((m) => m.san === chosen.san);
    if (found) return found;
  }

  return result.bestMove ?? legal[0];
}

export function classifyMoveLoss(cpLoss: number, isBook: boolean, isBest: boolean): MoveClassification {
  if (isBook) return 'book';
  if (isBest || cpLoss <= 8) return 'best';
  if (cpLoss <= 25) return 'excellent';
  if (cpLoss <= 60) return 'good';
  if (cpLoss <= 130) return 'inaccuracy';
  if (cpLoss <= 260) return 'mistake';
  return 'blunder';
}

export function reviewGameMoves(
  moves: MoveRecord[],
  startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
): {
  annotated: MoveRecord[];
  accuracyWhite: number;
  accuracyBlack: number;
  evalSeries: number[];
} {
  let chess: Chess;
  try {
    chess = new Chess(startFen);
  } catch {
    chess = new Chess();
  }

  const annotated: MoveRecord[] = [];
  const evalSeries: number[] = [];
  let wLossSum = 0;
  let wCount = 0;
  let bLossSum = 0;
  let bCount = 0;
  const sanSoFar: string[] = [];

  // Seed initial evaluation using the same search depth
  let prevAnalysis: EngineAnalysisResult | null = null;
  try {
    prevAnalysis = analyzePosition(chess.fen(), 1, 2, 7000);
    evalSeries.push(Math.max(-1500, Math.min(1500, prevAnalysis.scoreCp)));
  } catch {
    evalSeries.push(20);
  }

  for (let i = 0; i < moves.length; i++) {
    const mv = moves[i];
    const side = chess.turn();
    const beforeAnalysis = prevAnalysis ?? analyzePosition(chess.fen(), 1, 2, 7000);
    const beforeEval = beforeAnalysis.scoreCp;
    const book = sanSoFar.length < 10 && isBookMove([...sanSoFar, mv.san]);

    let applied: Move | null = null;
    try {
      applied = chess.move(mv.san);
    } catch {
      try {
        applied = chess.move({ from: mv.from, to: mv.to, promotion: mv.promotion });
      } catch {
        applied = null;
      }
    }

    if (!applied) {
      annotated.push({ ...mv });
      evalSeries.push(evalSeries[evalSeries.length - 1] ?? 0);
      prevAnalysis = null;
      continue;
    }

    sanSoFar.push(applied.san);

    // CRITICAL FIX: Evaluate AFTER move using the exact same search horizon (depth 1 + quiescence),
    // so ordinary captures/trades are never falsely flagged as blunders.
    let afterAnalysis: EngineAnalysisResult;
    try {
      afterAnalysis = analyzePosition(chess.fen(), 1, 2, 7000);
    } catch {
      afterAnalysis = {
        scoreCp: evaluatePosition(chess),
        mateIn: null,
        bestMove: null,
        bestSan: null,
        lines: [],
        nodes: 1,
        depth: 0,
      };
    }
    prevAnalysis = afterAnalysis;

    const afterEval = afterAnalysis.scoreCp;
    const clampedBefore = Math.max(-1500, Math.min(1500, beforeEval));
    const clampedAfter = Math.max(-1500, Math.min(1500, afterEval));
    evalSeries.push(clampedAfter);

    const isBest = beforeAnalysis.bestSan === applied.san;
    // Clamp mate-score swings to reasonable cpLoss for accuracy scoring
    const effBefore = Math.max(-1500, Math.min(1500, beforeEval));
    const effAfter = Math.max(-1500, Math.min(1500, afterEval));
    const rawDiff = side === 'w' ? effBefore - effAfter : effAfter - effBefore;
    const cpLoss = isBest ? 0 : Math.max(0, Math.min(1000, rawDiff));

    let classification = classifyMoveLoss(cpLoss, book, isBest);
    // Highlight forced checkmates & major turnarounds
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

    annotated.push({
      ...mv,
      san: applied.san,
      from: applied.from,
      to: applied.to,
      evalBeforeCp: clampedBefore,
      evalCp: clampedAfter,
      cpLoss: Math.round(cpLoss),
      bestSan: beforeAnalysis.bestSan || undefined,
      bestFrom: beforeAnalysis.bestMove?.from,
      bestTo: beforeAnalysis.bestMove?.to,
      classification,
    });
  }

  // Smooth exponential CAPS-inspired accuracy mapping (realistic 40% - 99.5% range)
  const lossToAcc = (avgLoss: number) =>
    Math.max(15, Math.min(99.5, Math.round(103.1668 * Math.exp(-0.004354 * avgLoss) * 10) / 10));

  return {
    annotated,
    accuracyWhite: wCount > 0 ? lossToAcc(wLossSum / wCount) : 95,
    accuracyBlack: bCount > 0 ? lossToAcc(bLossSum / bCount) : 95,
    evalSeries,
  };
}

export function formatEvalScore(scoreCp: number, mateIn?: number | null): string {
  if (mateIn !== null && mateIn !== undefined) {
    if (mateIn === 0) return '#';
    return mateIn > 0 ? `M${mateIn}` : `-M${Math.abs(mateIn)}`;
  }
  if (Math.abs(scoreCp) >= 29000) return scoreCp > 0 ? 'M1' : '-M1';
  const pawns = scoreCp / 100;
  return `${pawns >= 0 ? '+' : ''}${pawns.toFixed(1)}`;
}
