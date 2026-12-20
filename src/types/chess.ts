export type PieceColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export type NavSection =
  | 'home'
  | 'play'
  | 'campaign'
  | 'puzzles'
  | 'learn'
  | 'store'
  | 'profile';

export type CameraPreset = 'cinematic' | 'classic' | 'top' | 'isometric' | 'white_low' | 'black_low' | 'free';
export type AnimationIntensity = 'competitive' | 'classic' | 'cinematic' | 'spectator';
export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';

export type ChessVariant =
  | 'standard'
  | 'chess960'
  | 'kingofthehill'
  | 'threecheck'
  | 'nocastling'
  | 'blindfold'
  | 'crazyhouse';

export type TimeControlCategory = 'bullet' | 'blitz' | 'rapid' | 'classical' | 'untimed' | 'custom';

export interface TimeControl {
  id: string;
  label: string;
  category: TimeControlCategory;
  initialMs: number;
  incrementMs: number;
}

export interface MoveRecord {
  san: string;
  from: string;
  to: string;
  color: PieceColor;
  piece: PieceType;
  captured?: PieceType;
  promotion?: PieceType;
  flags: string;
  fenAfter: string;
  timestamp: number;
  clockMs?: number;
  evalCp?: number;
  evalBeforeCp?: number;
  cpLoss?: number;
  bestSan?: string;
  bestFrom?: string;
  bestTo?: string;
  classification?: MoveClassification;
}

export type MoveClassification =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder';

export interface GameSummary {
  id: string;
  whiteName: string;
  blackName: string;
  whiteRating: number;
  blackRating: number;
  playerColor: PieceColor;
  opponentType: 'bot' | 'local';
  result: '1-0' | '0-1' | '1/2-1/2' | '*';
  reason: string;
  variant: ChessVariant;
  timeControl: string;
  opening: string;
  eco: string;
  pgn: string;
  fen: string;
  initialFen?: string;
  moves: MoveRecord[];
  createdAt: number;
  accuracyWhite?: number;
  accuracyBlack?: number;
  botId?: string;
  campaignLevel?: number;
  endlessFloor?: number;
  eloDelta?: number;
  coinsEarned?: number;
}

export interface UserSettings {
  renderMode: '3d' | '2d';
  whitePieceSetId: string;
  blackPieceSetId: string;
  environmentId: string;
  animationIntensity: AnimationIntensity;
  cameraPreset: CameraPreset;
  graphicsQuality: GraphicsQuality;
  showLegalMoves: boolean;
  showLastMove: boolean;
  showCoordinates: boolean;
  showMaterialCount: boolean;
  autoQueen: boolean;
  confirmResign: boolean;
  ambientEffects: boolean;
  weatherEffects: boolean;
  brightness: number;
  pieceScale: number;
  theme: 'dark' | 'light';
  highContrast: boolean;
  reducedMotion: boolean;
  soundEnabled: boolean;
  masterVolume: number;
  moveSoundVolume: number;
  ambientVolume: number;
  boardColorTheme2D: 'walnut' | 'obsidian' | 'emerald' | 'marble' | 'highcontrast';
}

export interface UserRatings {
  rapid: number;
  blitz: number;
  bullet: number;
  daily: number;
  puzzle: number;
  chess960: number;
}

export type AvatarFrame = 'none' | 'gold' | 'emerald' | 'crimson' | 'astral';

export interface DailyQuest {
  id: string;
  title: string;
  kind: 'play_game' | 'win_game' | 'solve_puzzle' | 'defeat_bot' | 'complete_lesson';
  progress: number;
  target: number;
  xpReward: number;
  coinReward: number;
  claimed: boolean;
}

export interface BotReactionLines {
  greeting: string[];
  capture: string[];
  playerCapture: string[];
  check: string[];
  playerCheck: string[];
  victory: string[];
  defeat: string[];
}

export interface BotEvalBias {
  captureHunger: number;   // Bonus for grabbing material
  aggression: number;      // Bonus for checks, queen/knight attacks, forward pushes
  kingSafety: number;      // Bonus for castling / keeping king safe
  centerControl: number;   // Bonus for central pawns/pieces
  development: number;     // Bonus for early minor piece moves
}

export type RankTierId =
  | 'bronze'
  | 'iron'
  | 'silver'
  | 'emerald'
  | 'gold'
  | 'platinum'
  | 'sapphire'
  | 'candidate'
  | 'master'
  | 'grandmaster';

export interface RankTierInfo {
  id: RankTierId;
  name: string;
  shortTitle: string;
  minRating: number;
  maxRating: number;
  color: string;
  glyph: string;
  kFactor: number;
  coinBonus: number;
  description: string;
}

export interface CampaignLevel {
  level: number;
  realmIndex: number; // 0..9
  realmName: string;
  title: string;
  botId: string;
  timeControlId: string;
  playerColor: PieceColor | 'random';
  environmentId: string;
  pieceSetId: string;
  isBoss: boolean;
  coinReward: number;
  xpReward: number;
  objective: string;
}

export interface UserProfile {
  id: string;
  username: string;
  title?: string;
  bio: string;
  country: string;
  joinedAt: number;
  membership: 'Free' | 'Silver' | 'Gold' | 'Elite';
  ratings: UserRatings;
  peakRating: number;
  wins: number;
  losses: number;
  draws: number;
  puzzleSolved: number;
  puzzleAttempted: number;
  puzzleStreak: number;
  bestPuzzleRush: number;
  completedLessons: string[];
  ownedCosmetics: string[];
  wishlist: string[];
  chronicleCoins: number;
  isGuest: boolean;
  // Progression, Rank & Identity
  xp: number;
  level: number;
  currentStreak: number;
  bestStreak: number;
  winStreak: number;
  bestWinStreak: number;
  lastPlayedDate: string;
  dailyQuestDate: string;
  dailyQuests: DailyQuest[];
  defeatedBots: Record<string, number>;
  highestUnlockedBot: number; // 1..50 (players start at basic tier)
  campaignLevelReached: number; // 1..100+
  campaignStars: Record<number, number>; // level -> 1..3 stars
  endlessFloor: number; // Current Endless Ascent floor
  bestEndlessFloor: number;
  endlessStreak: number;
  avatarUrl: string;
  avatarPresetId: string;
  avatarFrame: AvatarFrame;
}

export interface BotDefinition {
  id: string;
  rankNumber: number; // 1..50
  name: string;
  rating: number;
  tier: RankTierId;
  tierLabel: string;
  tierColor: string;
  personality: 'Tactical' | 'Aggressive' | 'Defensive' | 'Positional' | 'Balanced' | 'Unpredictable' | 'Gambiteer' | 'Endgame';
  openingName: string;
  openingBook: string[]; // Preferred early SAN moves
  strategyNote: string;
  description: string;
  greeting: string;
  searchDepth: number;
  randomness: number; // 0..1 blunder/noise factor
  evalBias: BotEvalBias;
  coinReward: number;
  accentColor: string;
  recommendedEnvId: string;
  recommendedPieceSetId: string;
  avatarUrl?: string;
  emblemGlyph: string;
  reactionLines: BotReactionLines;
}

export interface PuzzleItem {
  id: string;
  title: string;
  fen: string;
  solutionSan: string[]; // Alternating player/opponent SAN moves starting with side to move
  rating: number;
  themes: string[];
  hint: string;
  explanation: string;
  isDaily?: boolean;
}

export interface LessonStep {
  id: string;
  title: string;
  instruction: string;
  fen: string;
  arrows?: Array<{ from: string; to: string; color?: string }>;
  highlightSquares?: string[];
  expectedSan?: string[]; // If present, user must play one of these moves to proceed
  demoMoveSan?: string;
  explanationAfter: string;
}

export interface LessonCourse {
  id: string;
  level: 'New to Chess' | 'Beginner' | 'Intermediate' | 'Advanced';
  title: string;
  summary: string;
  durationMin: number;
  steps: LessonStep[];
}

export interface TournamentEntry {
  id: string;
  name: string;
  format: 'Arena' | 'Swiss' | 'Round Robin' | 'Knockout' | 'Daily';
  timeControl: string;
  variant: ChessVariant;
  players: Array<{ username: string; rating: number; score: number; streak: number }>;
  maxPlayers: number;
  status: 'upcoming' | 'live' | 'completed';
  startsAt: number;
  rated: boolean;
  createdBy: string;
}

export interface ClubEntry {
  id: string;
  name: string;
  tagline: string;
  description: string;
  isPrivate: boolean;
  members: Array<{ username: string; role: 'admin' | 'moderator' | 'member'; rating: number }>;
  messages: Array<{ id: string; author: string; text: string; createdAt: number }>;
  voteChess?: {
    fen: string;
    turn: PieceColor;
    deadline: number;
    votes: Record<string, string[]>; // SAN -> usernames
  };
  createdAt: number;
}

export interface CommunityPost {
  id: string;
  author: string;
  title: string;
  body: string;
  category: 'Discussion' | 'Study' | 'Tournament' | 'Blog';
  fen?: string;
  likes: number;
  likedBy: string[];
  replies: Array<{ id: string; author: string; text: string; createdAt: number }>;
  createdAt: number;
}

export interface GameCollection {
  id: string;
  name: string;
  description: string;
  isPublic: boolean;
  owner: string;
  items: Array<{ id: string; label: string; fen: string; pgn?: string; note?: string; addedAt: number }>;
  createdAt: number;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  createdAt: number;
  read: boolean;
}

export const DEFAULT_SETTINGS: UserSettings = {
  renderMode: '3d',
  whitePieceSetId: 'royal-classic',
  blackPieceSetId: 'obsidian-collection',
  environmentId: 'royal-medieval-kingdom',
  animationIntensity: 'cinematic',
  cameraPreset: 'cinematic',
  graphicsQuality: 'high',
  showLegalMoves: true,
  showLastMove: true,
  showCoordinates: true,
  showMaterialCount: true,
  autoQueen: false,
  confirmResign: true,
  ambientEffects: true,
  weatherEffects: true,
  brightness: 1.0,
  pieceScale: 1.0,
  theme: 'dark',
  highContrast: false,
  reducedMotion: false,
  soundEnabled: true,
  masterVolume: 0.75,
  moveSoundVolume: 0.85,
  ambientVolume: 0.25,
  boardColorTheme2D: 'walnut',
};

export const TIME_CONTROLS: TimeControl[] = [
  { id: 'bullet-1-0', label: '1+0 Bullet', category: 'bullet', initialMs: 60_000, incrementMs: 0 },
  { id: 'bullet-2-1', label: '2+1 Bullet', category: 'bullet', initialMs: 120_000, incrementMs: 1_000 },
  { id: 'blitz-3-0', label: '3+0 Blitz', category: 'blitz', initialMs: 180_000, incrementMs: 0 },
  { id: 'blitz-3-2', label: '3+2 Blitz', category: 'blitz', initialMs: 180_000, incrementMs: 2_000 },
  { id: 'blitz-5-0', label: '5+0 Blitz', category: 'blitz', initialMs: 300_000, incrementMs: 0 },
  { id: 'rapid-10-0', label: '10+0 Rapid', category: 'rapid', initialMs: 600_000, incrementMs: 0 },
  { id: 'rapid-15-10', label: '15+10 Rapid', category: 'rapid', initialMs: 900_000, incrementMs: 10_000 },
  { id: 'classical-30-0', label: '30+0 Classical', category: 'classical', initialMs: 1_800_000, incrementMs: 0 },
  { id: 'untimed', label: 'Untimed', category: 'untimed', initialMs: 0, incrementMs: 0 },
];
