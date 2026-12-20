import { Chess, type Square, type Move } from 'chess.js';
import type { ChessVariant, PieceColor, PieceType } from '../types/chess';

export const PIECE_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export interface VariantInfo {
  id: ChessVariant;
  name: string;
  shortName: string;
  description: string;
  rulesSummary: string;
}

export const CHESS_VARIANTS: VariantInfo[] = [
  {
    id: 'standard',
    name: 'Standard Chess',
    shortName: 'Standard',
    description: 'Classical international chess rules with castling, en passant, promotion, and all draw rules.',
    rulesSummary: 'Checkmate the opponent king to win. Supports 50-move, 75-move, threefold, fivefold, and insufficient material.',
  },
  {
    id: 'chess960',
    name: 'Chess960 (Fischer Random)',
    shortName: 'Chess960',
    description: 'Back-rank pieces are randomized while preserving opposite-colored bishops and king between rooks.',
    rulesSummary: 'Breaks opening memorization and tests pure positional calculation from move one.',
  },
  {
    id: 'kingofthehill',
    name: 'King of the Hill',
    shortName: 'KOTH',
    description: 'Win by normal checkmate OR by marching your King safely to any central square (d4, e4, d5, e5).',
    rulesSummary: 'Control of the center becomes literally game-winning.',
  },
  {
    id: 'threecheck',
    name: 'Three-Check',
    shortName: '3-Check',
    description: 'Checkmate your opponent OR deliver check three times to claim immediate victory.',
    rulesSummary: 'Every forcing check brings you one step closer to victory.',
  },
  {
    id: 'nocastling',
    name: 'No Castling',
    shortName: 'No Castle',
    description: 'Classical chess without castling rights. Kings must seek safety manually.',
    rulesSummary: 'Sharp central attacks and artificial castling prevail.',
  },
  {
    id: 'blindfold',
    name: 'Blindfold Challenge',
    shortName: 'Blindfold',
    description: 'Pieces are hidden after move one—play purely from memory and coordinate visualization.',
    rulesSummary: 'Tests grandmaster-level board memory and notation tracking.',
  },
  {
    id: 'crazyhouse',
    name: 'Crazyhouse (Pocket Reserve)',
    shortName: 'Crazyhouse',
    description: 'Captured enemy pieces change sides and enter your reserve pocket to be tracked alongside the board.',
    rulesSummary: 'Dynamic tactical play where every exchange fuels future threats.',
  },
];

export function generateChess960Fen(): string {
  const rank: (string | null)[] = Array(8).fill(null);
  // Opposite colored bishops
  const darkSquares = [0, 2, 4, 6];
  const lightSquares = [1, 3, 5, 7];
  const b1 = darkSquares[Math.floor(Math.random() * darkSquares.length)];
  const b2 = lightSquares[Math.floor(Math.random() * lightSquares.length)];
  rank[b1] = 'b';
  rank[b2] = 'b';

  const emptyAfterBishops = () => rank.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);

  let empties = emptyAfterBishops();
  const q = empties[Math.floor(Math.random() * empties.length)];
  rank[q] = 'q';

  empties = emptyAfterBishops();
  const n1 = empties[Math.floor(Math.random() * empties.length)];
  rank[n1] = 'n';

  empties = emptyAfterBishops();
  const n2 = empties[Math.floor(Math.random() * empties.length)];
  rank[n2] = 'n';

  // Remaining 3 squares: rook, king, rook (king between rooks)
  empties = emptyAfterBishops().sort((a, b) => a - b);
  rank[empties[0]] = 'r';
  rank[empties[1]] = 'k';
  rank[empties[2]] = 'r';

  const blackRank = rank.join('');
  const whiteRank = blackRank.toUpperCase();
  return `${blackRank}/pppppppp/8/8/8/8/PPPPPPPP/${whiteRank} w KQkq - 0 1`;
}

export function createInitialFenForVariant(variant: ChessVariant): string {
  if (variant === 'chess960') return generateChess960Fen();
  if (variant === 'nocastling') {
    return 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1';
  }
  return 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
}

export function computeMaterialAndCaptured(chess: Chess): {
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  materialDiff: number; // positive = white advantage
} {
  const startCounts: Record<PieceType, number> = { p: 8, n: 2, b: 2, r: 2, q: 1, k: 1 };
  const whiteCounts: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };
  const blackCounts: Record<PieceType, number> = { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 };

  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (!sq) continue;
      if (sq.color === 'w') whiteCounts[sq.type]++;
      else blackCounts[sq.type]++;
    }
  }

  const order: PieceType[] = ['q', 'r', 'b', 'n', 'p'];
  const capturedByWhite: PieceType[] = [];
  const capturedByBlack: PieceType[] = [];
  let wMat = 0;
  let bMat = 0;

  for (const pt of order) {
    wMat += whiteCounts[pt] * PIECE_VALUES[pt];
    bMat += blackCounts[pt] * PIECE_VALUES[pt];
    const missingBlack = Math.max(0, startCounts[pt] - blackCounts[pt]);
    const missingWhite = Math.max(0, startCounts[pt] - whiteCounts[pt]);
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(pt);
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(pt);
  }

  return {
    capturedByWhite,
    capturedByBlack,
    materialDiff: wMat - bMat,
  };
}

export function getCheckKingSquare(chess: Chess): Square | null {
  if (!chess.inCheck()) return null;
  const turn = chess.turn();
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (sq && sq.type === 'k' && sq.color === turn) {
        return sq.square;
      }
    }
  }
  return null;
}

const CENTER_HILL_SQUARES = new Set(['d4', 'e4', 'd5', 'e5']);

export function evaluateGameOutcome(
  chess: Chess,
  variant: ChessVariant,
  checksDelivered: { w: number; b: number }
): { result: '1-0' | '0-1' | '1/2-1/2' | null; reason: string } {
  // King of the Hill win condition
  if (variant === 'kingofthehill') {
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = board[r][c];
        if (sq && sq.type === 'k' && CENTER_HILL_SQUARES.has(sq.square)) {
          return {
            result: sq.color === 'w' ? '1-0' : '0-1',
            reason: `King of the Hill (${sq.color === 'w' ? 'White' : 'Black'} reached ${sq.square})`,
          };
        }
      }
    }
  }

  // Three-Check win condition
  if (variant === 'threecheck') {
    if (checksDelivered.w >= 3) {
      return { result: '1-0', reason: 'Three-Check (White delivered 3 checks)' };
    }
    if (checksDelivered.b >= 3) {
      return { result: '0-1', reason: 'Three-Check (Black delivered 3 checks)' };
    }
  }

  if (chess.isCheckmate()) {
    const winner: PieceColor = chess.turn() === 'w' ? 'b' : 'w';
    return { result: winner === 'w' ? '1-0' : '0-1', reason: 'Checkmate' };
  }
  if (chess.isStalemate()) {
    return { result: '1/2-1/2', reason: 'Stalemate' };
  }
  if (chess.isInsufficientMaterial()) {
    return { result: '1/2-1/2', reason: 'Draw by insufficient material' };
  }
  if (chess.isThreefoldRepetition()) {
    return { result: '1/2-1/2', reason: 'Draw by threefold repetition' };
  }
  if (chess.isDraw()) {
    return { result: '1/2-1/2', reason: 'Draw by fifty-move rule' };
  }
  return { result: null, reason: '' };
}

export function squareToCoords(sq: string): { file: number; rank: number } {
  return {
    file: sq.charCodeAt(0) - 97, // a=0..h=7
    rank: parseInt(sq[1], 10) - 1, // 1=0..8=7
  };
}

export function coordsToSquare(file: number, rank: number): Square {
  return `${String.fromCharCode(97 + file)}${rank + 1}` as Square;
}

export function getLegalDestinations(chess: Chess, square: string): Move[] {
  try {
    return chess.moves({ square: square as Square, verbose: true });
  } catch {
    return [];
  }
}

export function isPromotionMove(chess: Chess, from: string, to: string): boolean {
  const moves = getLegalDestinations(chess, from);
  return moves.some((m) => m.to === to && m.flags.includes('p'));
}
