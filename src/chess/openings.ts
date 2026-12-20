export interface OpeningEntry {
  eco: string;
  name: string;
  moves: string[];
  description: string;
  style: string;
  whiteWinPct: number;
  drawPct: number;
  blackWinPct: number;
}

export const OPENINGS_DB: OpeningEntry[] = [
  {
    eco: 'A00',
    name: 'Starting Position',
    moves: [],
    description: 'The classical battle begins with equal chances for both monarchs.',
    style: 'Balanced',
    whiteWinPct: 37,
    drawPct: 32,
    blackWinPct: 31,
  },
  {
    eco: 'B20',
    name: 'Sicilian Defense',
    moves: ['e4', 'c5'],
    description: 'Black immediately contests the d4 square asymmetrically, inviting rich tactical combat.',
    style: 'Sharp / Counter-attacking',
    whiteWinPct: 34,
    drawPct: 34,
    blackWinPct: 32,
  },
  {
    eco: 'B90',
    name: 'Sicilian Najdorf',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'],
    description: 'One of the deepest and most battle-tested grandmaster weapons in chess history.',
    style: 'Dynamic / Complex',
    whiteWinPct: 36,
    drawPct: 33,
    blackWinPct: 31,
  },
  {
    eco: 'C50',
    name: 'Italian Game',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
    description: 'Develops rapidly toward the f7 weakness and prepares central expansion.',
    style: 'Classical / Open',
    whiteWinPct: 38,
    drawPct: 33,
    blackWinPct: 29,
  },
  {
    eco: 'C53',
    name: 'Giuoco Piano',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'],
    description: 'A quiet, harmonious battle for central space with latent attacking plans.',
    style: 'Classical / Positional',
    whiteWinPct: 36,
    drawPct: 37,
    blackWinPct: 27,
  },
  {
    eco: 'C60',
    name: 'Ruy Lopez (Spanish Opening)',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'],
    description: 'Applies subtle long-term pressure against the defender of e5 and Black’s queenside.',
    style: 'Strategic / Timeless',
    whiteWinPct: 38,
    drawPct: 37,
    blackWinPct: 25,
  },
  {
    eco: 'C00',
    name: 'French Defense',
    moves: ['e4', 'e6', 'd4', 'd5'],
    description: 'Builds a resilient pawn chain and strikes back against White’s central wedge.',
    style: 'Solid / Counter-punching',
    whiteWinPct: 39,
    drawPct: 33,
    blackWinPct: 28,
  },
  {
    eco: 'B10',
    name: 'Caro-Kann Defense',
    moves: ['e4', 'c6', 'd4', 'd5'],
    description: 'Solid positional structure preparing ...d5 while keeping the light-squared bishop free.',
    style: 'Resilient / Endgame-friendly',
    whiteWinPct: 37,
    drawPct: 36,
    blackWinPct: 27,
  },
  {
    eco: 'D06',
    name: "Queen's Gambit",
    moves: ['d4', 'd5', 'c4'],
    description: 'Offers a wing pawn to deflect Black’s central pawn and seize initiative.',
    style: 'Strategic / Classical',
    whiteWinPct: 40,
    drawPct: 36,
    blackWinPct: 24,
  },
  {
    eco: 'D30',
    name: "Queen's Gambit Declined",
    moves: ['d4', 'd5', 'c4', 'e6'],
    description: 'The fortress of classical chess: Black reinforces d5 and develops harmoniously.',
    style: 'Solid / Positional',
    whiteWinPct: 37,
    drawPct: 41,
    blackWinPct: 22,
  },
  {
    eco: 'D02',
    name: 'London System',
    moves: ['d4', 'd5', 'Bf4'],
    description: 'Reliable pyramidal setup giving White low-risk development and clear kingside plans.',
    style: 'Universal / Solid',
    whiteWinPct: 38,
    drawPct: 35,
    blackWinPct: 27,
  },
  {
    eco: 'E60',
    name: "King's Indian Defense",
    moves: ['d4', 'Nf6', 'c4', 'g6'],
    description: 'Hypermodern invitation allowing White a broad center before launching a ferocious flank attack.',
    style: 'Aggressive / Double-edged',
    whiteWinPct: 39,
    drawPct: 30,
    blackWinPct: 31,
  },
  {
    eco: 'E20',
    name: 'Nimzo-Indian Defense',
    moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'],
    description: 'Pins the c3 knight to control e4 and fight flexibly for central imbalance.',
    style: 'Hypermodern / Strategic',
    whiteWinPct: 35,
    drawPct: 40,
    blackWinPct: 25,
  },
  {
    eco: 'A10',
    name: 'English Opening',
    moves: ['c4'],
    description: 'Flexible flank opening steering toward reversed Sicilians or rich positional maneuvers.',
    style: 'Flexible / Positional',
    whiteWinPct: 38,
    drawPct: 36,
    blackWinPct: 26,
  },
  {
    eco: 'C42',
    name: 'Petrov Defense',
    moves: ['e4', 'e5', 'Nf3', 'Nf6'],
    description: 'Symmetric counter-attacking defense prized at world championship level for precision.',
    style: 'Solid / Exact',
    whiteWinPct: 31,
    drawPct: 48,
    blackWinPct: 21,
  },
  {
    eco: 'C30',
    name: "King's Gambit",
    moves: ['e4', 'e5', 'f4'],
    description: 'Romantic-era sacrifice blasting open the f-file for rapid kingside assault.',
    style: 'Romantic / Tactical',
    whiteWinPct: 43,
    drawPct: 22,
    blackWinPct: 35,
  },
  {
    eco: 'B01',
    name: 'Scandinavian Defense',
    moves: ['e4', 'd5'],
    description: 'Direct central challenge seeking immediate piece play and simplified structures.',
    style: 'Direct / Practical',
    whiteWinPct: 41,
    drawPct: 29,
    blackWinPct: 30,
  },
  {
    eco: 'C44',
    name: 'Scotch Game',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'],
    description: 'Immediately opens the center for energetic piece play and tactical pressure.',
    style: 'Active / Open',
    whiteWinPct: 39,
    drawPct: 34,
    blackWinPct: 27,
  },
];

export function detectOpening(sanHistory: string[]): OpeningEntry {
  let best: OpeningEntry = OPENINGS_DB[0];
  for (const op of OPENINGS_DB) {
    if (op.moves.length === 0) continue;
    if (op.moves.length > sanHistory.length) continue;
    let match = true;
    for (let i = 0; i < op.moves.length; i++) {
      if (sanHistory[i] !== op.moves[i]) {
        match = false;
        break;
      }
    }
    if (match && op.moves.length >= best.moves.length) {
      best = op;
    }
  }
  return best;
}

export function isBookMove(sanHistory: string[]): boolean {
  if (sanHistory.length === 0) return true;
  return OPENINGS_DB.some((op) => {
    if (op.moves.length < sanHistory.length) return false;
    return sanHistory.every((mv, i) => op.moves[i] === mv);
  });
}
