import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { Chess } from 'chess.js';
import { createInitialFenForVariant, evaluateGameOutcome } from './src/chess/rules.ts';
import type {
  ChessVariant,
  ClubEntry,
  CommunityPost,
  GameCollection,
  GameSummary,
  PieceColor,
  TournamentEntry,
  UserProfile,
} from './src/types/chess.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'chronicle-store.json');

interface StoredUser {
  profile: UserProfile;
  passwordHash: string;
  salt: string;
}

interface StoreState {
  users: Record<string, StoredUser>; // keyed by lower username
  sessions: Record<string, string>; // token -> lower username
  games: GameSummary[];
  tournaments: TournamentEntry[];
  clubs: ClubEntry[];
  posts: CommunityPost[];
  collections: GameCollection[];
}

function defaultStore(): StoreState {
  const now = Date.now();
  return {
    users: {},
    sessions: {},
    games: [],
    tournaments: [
      {
        id: 'trn-open-rapid',
        name: 'Royal Citadel Rapid Arena',
        format: 'Arena',
        timeControl: '10+0 Rapid',
        variant: 'standard',
        players: [],
        maxPlayers: 64,
        status: 'upcoming',
        startsAt: now + 3_600_000,
        rated: true,
        createdBy: 'Chronicle',
      },
      {
        id: 'trn-blitz-swiss',
        name: 'Midnight Obsidian Swiss',
        format: 'Swiss',
        timeControl: '3+2 Blitz',
        variant: 'standard',
        players: [],
        maxPlayers: 32,
        status: 'upcoming',
        startsAt: now + 7_200_000,
        rated: true,
        createdBy: 'Chronicle',
      },
      {
        id: 'trn-chess960',
        name: 'Architects Chess960 Open',
        format: 'Arena',
        timeControl: '5+0 Blitz',
        variant: 'chess960',
        players: [],
        maxPlayers: 48,
        status: 'upcoming',
        startsAt: now + 14_400_000,
        rated: true,
        createdBy: 'Chronicle',
      },
    ],
    clubs: [
      {
        id: 'club-chronicle-founders',
        name: 'Chronicle Vanguard',
        tagline: 'Open study hall for classical & 3D chess players',
        description: 'Share games, review tactics together, and participate in weekly Vote Chess matches.',
        isPrivate: false,
        members: [],
        messages: [
          {
            id: 'msg-welcome',
            author: 'Chronicle',
            text: 'Welcome to the Vanguard study hall. Share an analysis line or cast a vote in Vote Chess below.',
            createdAt: now - 3600_000,
          },
        ],
        voteChess: {
          fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
          turn: 'w',
          deadline: now + 86_400_000,
          votes: {},
        },
        createdAt: now - 86_400_000,
      },
      {
        id: 'club-endgame-guild',
        name: 'Endgame Guild',
        tagline: 'Precision rook, pawn, and minor-piece studies',
        description: 'Focused community dedicated to mastering theoretical endings and tablebase ideas.',
        isPrivate: false,
        members: [],
        messages: [
          {
            id: 'msg-eg-1',
            author: 'Chronicle',
            text: 'Post your toughest endgame conversions here for review.',
            createdAt: now - 7200_000,
          },
        ],
        createdAt: now - 172_800_000,
      },
    ],
    posts: [
      {
        id: 'post-welcome',
        author: 'Chronicle',
        title: 'Welcome to Chronicle: Realms of Chess',
        body: 'Explore 50 handcrafted 3D piece collections, 50 distinct battlefield environments, live WebSocket matchmaking, validated tactical puzzles, and the interactive Learning Academy.',
        category: 'Discussion',
        likes: 0,
        likedBy: [],
        replies: [],
        createdAt: now - 10_000_000,
      },
    ],
    collections: [
      {
        id: 'col-classic-structures',
        name: 'Essential Opening Structures',
        description: 'Curated reference positions from classical chess openings.',
        isPublic: true,
        owner: 'Chronicle',
        items: [
          {
            id: 'ci-italian',
            label: 'Italian Game (C50)',
            fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',
            note: 'Classical rapid development targeting f7.',
            addedAt: now - 86_400_000,
          },
          {
            id: 'ci-sicilian',
            label: 'Sicilian Defense (B20)',
            fen: 'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq c6 0 2',
            note: 'Asymmetric fight for the d4 square.',
            addedAt: now - 86_400_000,
          },
        ],
        createdAt: now - 86_400_000,
      },
    ],
  };
}

function loadStore(): StoreState {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(STORE_PATH, 'utf-8'));
      return { ...defaultStore(), ...raw };
    }
  } catch (err) {
    console.warn('Could not load store file, initializing fresh:', err);
  }
  return defaultStore();
}

const store: StoreState = loadStore();

function saveStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf-8');
    fs.renameSync(tmp, STORE_PATH);
  } catch (err) {
    console.error('Failed to persist store:', err);
  }
}

function hashPassword(password: string, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(expectedHash, 'hex'));
}

function getAuthUser(req: express.Request): StoredUser | null {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;
  const key = store.sessions[token];
  if (!key) return null;
  return store.users[key] || null;
}

function makeSafeId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(6).toString('hex')}`;
}

function createInitialProfile(username: string): UserProfile {
  return {
    id: makeSafeId('usr'),
    username,
    bio: 'Strategist exploring the Realms of Chess.',
    country: '',
    joinedAt: Date.now(),
    membership: 'Free',
    ratings: {
      rapid: 1200,
      blitz: 1200,
      bullet: 1200,
      daily: 1200,
      puzzle: 1000,
      chess960: 1200,
    },
    peakRating: 1200,
    wins: 0,
    losses: 0,
    draws: 0,
    puzzleSolved: 0,
    puzzleAttempted: 0,
    puzzleStreak: 0,
    bestPuzzleRush: 0,
    completedLessons: [],
    ownedCosmetics: [
      'royal-classic',
      'obsidian-collection',
      'wooden-heritage',
      'marble-sculptures',
      'royal-medieval-kingdom',
      'marble-royal-hall',
      'dark-academia-library',
      'cherry-blossom-garden',
      'egyptian-pharaohs',
      'pharaohs-golden-palace',
      'japanese-samurai',
      'frozen-northern-citadel',
      'ice-kingdom',
      'celestial-star-temple',
      'eternal-champions',
    ],
    wishlist: [],
    chronicleCoins: 0,
    isGuest: false,
    xp: 0,
    level: 1,
    currentStreak: 0,
    bestStreak: 0,
    lastPlayedDate: '',
    dailyQuestDate: '',
    dailyQuests: [],
    defeatedBots: {},
    avatarUrl: '/src/assets/images/avatar_player_valkyrie_1797749128995.jpg',
    avatarPresetId: 'royal-knight',
    avatarFrame: 'gold',
    winStreak: 0,
    bestWinStreak: 0,
    highestUnlockedBot: 3,
    campaignLevelReached: 1,
    campaignStars: {},
    endlessFloor: 1,
    bestEndlessFloor: 1,
    endlessStreak: 0,
  };
}

// =========================================================================
// Express App + API Routes
// =========================================================================
const app = express();
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, connectedClients: wss.clients.size, activeRooms: rooms.size });
});

app.get('/api/rooms/:code', (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const room = rooms.get(code);
  if (!room) return res.status(404).json({ error: 'Room not found or expired.' });
  res.json({
    code: room.code,
    variant: room.variant,
    timeControlLabel: room.timeControlLabel,
    isFull: Boolean(room.white && room.black),
    hostName: room.white?.username || room.black?.username || 'Host',
    hostAvatarUrl: room.white?.avatarUrl || room.black?.avatarUrl || '',
  });
});

app.get('/api/bootstrap', (req, res) => {
  const user = getAuthUser(req);
  const leaderboard = Object.values(store.users)
    .map((u) => ({
      username: u.profile.username,
      rapid: u.profile.ratings.rapid,
      blitz: u.profile.ratings.blitz,
      bullet: u.profile.ratings.bullet,
      puzzle: u.profile.ratings.puzzle,
      wins: u.profile.wins,
      losses: u.profile.losses,
      draws: u.profile.draws,
    }))
    .sort((a, b) => b.rapid - a.rapid)
    .slice(0, 50);

  res.json({
    user: user ? user.profile : null,
    tournaments: store.tournaments,
    clubs: store.clubs,
    posts: store.posts.slice(0, 50),
    collections: store.collections.slice(0, 50),
    games: store.games.slice(0, 50),
    leaderboard,
    onlineCount: Math.max(1, wss.clients.size),
    liveGamesCount: [...rooms.values()].filter((r) => !r.result && r.white && r.black).length,
  });
});

app.post('/api/auth/register', (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');
  if (!/^[a-zA-Z0-9_-]{3,20}$/.test(username)) {
    return res.status(400).json({ error: 'Username must be 3–20 letters, numbers, dashes, or underscores.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  const key = username.toLowerCase();
  if (store.users[key]) {
    return res.status(409).json({ error: 'That username is already registered.' });
  }
  const { hash, salt } = hashPassword(password);
  const profile = createInitialProfile(username);
  store.users[key] = { profile, passwordHash: hash, salt };
  const token = crypto.randomBytes(24).toString('hex');
  store.sessions[token] = key;
  saveStore();
  return res.json({ token, user: profile });
});

app.post('/api/auth/login', (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');
  const key = username.toLowerCase();
  const user = store.users[key];
  if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }
  const token = crypto.randomBytes(24).toString('hex');
  store.sessions[token] = key;
  saveStore();
  return res.json({ token, user: user.profile });
});

app.post('/api/auth/logout', (req, res) => {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (token && store.sessions[token]) {
    delete store.sessions[token];
    saveStore();
  }
  res.json({ ok: true });
});

app.patch('/api/profile', (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Sign in required.' });
  const body = req.body || {};
  if (typeof body.bio === 'string') user.profile.bio = body.bio.slice(0, 280);
  if (typeof body.country === 'string') user.profile.country = body.country.slice(0, 40);
  if (Array.isArray(body.completedLessons)) {
    user.profile.completedLessons = [...new Set([...user.profile.completedLessons, ...body.completedLessons.map(String)])];
  }
  if (Array.isArray(body.ownedCosmetics)) {
    user.profile.ownedCosmetics = [...new Set([...user.profile.ownedCosmetics, ...body.ownedCosmetics.map(String)])];
  }
  if (Array.isArray(body.wishlist)) {
    user.profile.wishlist = body.wishlist.map(String).slice(0, 100);
  }
  if (typeof body.chronicleCoins === 'number' && Number.isFinite(body.chronicleCoins) && body.chronicleCoins >= 0) {
    user.profile.chronicleCoins = Math.floor(body.chronicleCoins);
  }
  if (typeof body.membership === 'string' && ['Free', 'Silver', 'Gold', 'Elite'].includes(body.membership)) {
    user.profile.membership = body.membership as UserProfile['membership'];
  }
  if (body.puzzleDelta && typeof body.puzzleDelta === 'object') {
    const { solved, ratingDelta } = body.puzzleDelta as { solved: boolean; ratingDelta: number };
    user.profile.puzzleAttempted++;
    if (solved) {
      user.profile.puzzleSolved++;
      user.profile.puzzleStreak++;
    } else {
      user.profile.puzzleStreak = 0;
    }
    if (typeof ratingDelta === 'number') {
      user.profile.ratings.puzzle = Math.max(400, Math.min(3200, Math.round(user.profile.ratings.puzzle + ratingDelta)));
    }
  }
  if (typeof body.bestPuzzleRush === 'number' && body.bestPuzzleRush > user.profile.bestPuzzleRush) {
    user.profile.bestPuzzleRush = Math.floor(body.bestPuzzleRush);
  }
  if (typeof body.xp === 'number' && Number.isFinite(body.xp) && body.xp >= 0) {
    user.profile.xp = Math.max(user.profile.xp || 0, Math.floor(body.xp));
  }
  if (typeof body.level === 'number' && Number.isFinite(body.level) && body.level >= 1) {
    user.profile.level = Math.min(99, Math.max(user.profile.level || 1, Math.floor(body.level)));
  }
  if (typeof body.currentStreak === 'number' && body.currentStreak >= 0) {
    user.profile.currentStreak = Math.floor(body.currentStreak);
  }
  if (typeof body.bestStreak === 'number' && body.bestStreak >= 0) {
    user.profile.bestStreak = Math.max(user.profile.bestStreak || 0, Math.floor(body.bestStreak));
  }
  if (typeof body.lastPlayedDate === 'string') {
    user.profile.lastPlayedDate = body.lastPlayedDate.slice(0, 20);
  }
  if (typeof body.dailyQuestDate === 'string') {
    user.profile.dailyQuestDate = body.dailyQuestDate.slice(0, 20);
  }
  if (Array.isArray(body.dailyQuests)) {
    user.profile.dailyQuests = body.dailyQuests.slice(0, 6);
  }
  if (body.defeatedBots && typeof body.defeatedBots === 'object') {
    user.profile.defeatedBots = { ...(user.profile.defeatedBots || {}), ...body.defeatedBots };
  }
  if (typeof body.avatarUrl === 'string' && body.avatarUrl.length <= 220_000) {
    if (body.avatarUrl === '' || body.avatarUrl.startsWith('data:image/') || body.avatarUrl.startsWith('/src/assets/images/')) {
      user.profile.avatarUrl = body.avatarUrl;
    }
  }
  if (typeof body.avatarPresetId === 'string') {
    user.profile.avatarPresetId = body.avatarPresetId.slice(0, 40);
  }
  if (typeof body.avatarFrame === 'string' && ['none', 'gold', 'emerald', 'crimson', 'astral'].includes(body.avatarFrame)) {
    user.profile.avatarFrame = body.avatarFrame as UserProfile['avatarFrame'];
  }
  saveStore();
  res.json({ user: user.profile });
});

app.get('/api/games', (_req, res) => {
  res.json({ games: store.games.slice(0, 100) });
});

app.post('/api/games', (req, res) => {
  const g = req.body as GameSummary;
  if (!g || !g.id || !g.pgn) return res.status(400).json({ error: 'Invalid game payload.' });
  const existingIdx = store.games.findIndex((item) => item.id === g.id);
  if (existingIdx >= 0) store.games[existingIdx] = g;
  else store.games.unshift(g);
  store.games = store.games.slice(0, 300);

  // Update signed-in user record if present
  const user = getAuthUser(req);
  if (user && g.result !== '*') {
    const won =
      (g.playerColor === 'w' && g.result === '1-0') || (g.playerColor === 'b' && g.result === '0-1');
    const drew = g.result === '1/2-1/2';
    if (won) user.profile.wins++;
    else if (drew) user.profile.draws++;
    else user.profile.losses++;
  }
  saveStore();
  res.json({ ok: true, game: g });
});

app.post('/api/tournaments', (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 60);
  if (!name) return res.status(400).json({ error: 'Tournament name is required.' });
  const format = (['Arena', 'Swiss', 'Round Robin', 'Knockout', 'Daily'].includes(req.body?.format)
    ? req.body.format
    : 'Arena') as TournamentEntry['format'];
  const entry: TournamentEntry = {
    id: makeSafeId('trn'),
    name,
    format,
    timeControl: String(req.body?.timeControl || '5+0 Blitz').slice(0, 24),
    variant: (req.body?.variant || 'standard') as ChessVariant,
    players: [],
    maxPlayers: Math.max(4, Math.min(256, Number(req.body?.maxPlayers) || 32)),
    status: 'upcoming',
    startsAt: Date.now() + 1_800_000,
    rated: Boolean(req.body?.rated ?? true),
    createdBy: String(req.body?.createdBy || 'Player').slice(0, 24),
  };
  store.tournaments.unshift(entry);
  saveStore();
  res.json({ tournament: entry });
});

app.post('/api/tournaments/:id/join', (req, res) => {
  const t = store.tournaments.find((x) => x.id === req.params.id);
  if (!t) return res.status(404).json({ error: 'Tournament not found.' });
  const username = String(req.body?.username || 'Guest').slice(0, 24);
  const rating = Number(req.body?.rating) || 1200;
  if (!t.players.some((p) => p.username === username)) {
    if (t.players.length >= t.maxPlayers) return res.status(400).json({ error: 'Tournament is full.' });
    t.players.push({ username, rating, score: 0, streak: 0 });
    saveStore();
  }
  res.json({ tournament: t });
});

app.post('/api/tournaments/:id/leave', (req, res) => {
  const t = store.tournaments.find((x) => x.id === req.params.id);
  if (!t) return res.status(404).json({ error: 'Tournament not found.' });
  const username = String(req.body?.username || '').slice(0, 24);
  t.players = t.players.filter((p) => p.username !== username);
  saveStore();
  res.json({ tournament: t });
});

app.post('/api/clubs', (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 48);
  const tagline = String(req.body?.tagline || '').trim().slice(0, 100);
  const description = String(req.body?.description || '').trim().slice(0, 400);
  const creator = String(req.body?.username || 'Player').slice(0, 24);
  if (!name) return res.status(400).json({ error: 'Club name is required.' });
  const club: ClubEntry = {
    id: makeSafeId('club'),
    name,
    tagline: tagline || 'Chess study and camaraderie',
    description: description || 'Open club for Chronicle players.',
    isPrivate: Boolean(req.body?.isPrivate),
    members: [{ username: creator, role: 'admin', rating: Number(req.body?.rating) || 1200 }],
    messages: [],
    createdAt: Date.now(),
  };
  store.clubs.unshift(club);
  saveStore();
  res.json({ club });
});

app.post('/api/clubs/:id/join', (req, res) => {
  const club = store.clubs.find((c) => c.id === req.params.id);
  if (!club) return res.status(404).json({ error: 'Club not found.' });
  const username = String(req.body?.username || 'Guest').slice(0, 24);
  const rating = Number(req.body?.rating) || 1200;
  if (!club.members.some((m) => m.username === username)) {
    club.members.push({ username, role: 'member', rating });
    saveStore();
  }
  res.json({ club });
});

app.post('/api/clubs/:id/message', (req, res) => {
  const club = store.clubs.find((c) => c.id === req.params.id);
  if (!club) return res.status(404).json({ error: 'Club not found.' });
  const text = String(req.body?.text || '').trim().slice(0, 400);
  const author = String(req.body?.author || 'Guest').slice(0, 24);
  if (!text) return res.status(400).json({ error: 'Message cannot be empty.' });
  club.messages.push({ id: makeSafeId('msg'), author, text, createdAt: Date.now() });
  club.messages = club.messages.slice(-80);
  saveStore();
  res.json({ club });
});

app.post('/api/clubs/:id/vote', (req, res) => {
  const club = store.clubs.find((c) => c.id === req.params.id);
  if (!club || !club.voteChess) return res.status(404).json({ error: 'Vote chess not active.' });
  const san = String(req.body?.san || '').trim();
  const username = String(req.body?.username || 'Guest').slice(0, 24);
  try {
    const chess = new Chess(club.voteChess.fen);
    chess.move(san); // verify legal move
  } catch {
    return res.status(400).json({ error: 'Illegal move for current Vote Chess position.' });
  }
  // Remove previous vote by same user
  for (const key of Object.keys(club.voteChess.votes)) {
    club.voteChess.votes[key] = club.voteChess.votes[key].filter((u) => u !== username);
    if (club.voteChess.votes[key].length === 0) delete club.voteChess.votes[key];
  }
  if (!club.voteChess.votes[san]) club.voteChess.votes[san] = [];
  club.voteChess.votes[san].push(username);
  saveStore();
  res.json({ club });
});

app.post('/api/community', (req, res) => {
  const title = String(req.body?.title || '').trim().slice(0, 90);
  const body = String(req.body?.body || '').trim().slice(0, 1200);
  const author = String(req.body?.author || 'Guest').slice(0, 24);
  const category = (['Discussion', 'Study', 'Tournament', 'Blog'].includes(req.body?.category)
    ? req.body.category
    : 'Discussion') as CommunityPost['category'];
  if (!title || !body) return res.status(400).json({ error: 'Title and message are required.' });
  const post: CommunityPost = {
    id: makeSafeId('post'),
    author,
    title,
    body,
    category,
    fen: typeof req.body?.fen === 'string' ? req.body.fen.slice(0, 100) : undefined,
    likes: 0,
    likedBy: [],
    replies: [],
    createdAt: Date.now(),
  };
  store.posts.unshift(post);
  store.posts = store.posts.slice(0, 100);
  saveStore();
  res.json({ post });
});

app.post('/api/community/:id/like', (req, res) => {
  const post = store.posts.find((p) => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  const username = String(req.body?.username || 'Guest').slice(0, 24);
  if (post.likedBy.includes(username)) {
    post.likedBy = post.likedBy.filter((u) => u !== username);
  } else {
    post.likedBy.push(username);
  }
  post.likes = post.likedBy.length;
  saveStore();
  res.json({ post });
});

app.post('/api/community/:id/reply', (req, res) => {
  const post = store.posts.find((p) => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  const text = String(req.body?.text || '').trim().slice(0, 500);
  const author = String(req.body?.author || 'Guest').slice(0, 24);
  if (!text) return res.status(400).json({ error: 'Reply cannot be empty.' });
  post.replies.push({ id: makeSafeId('rep'), author, text, createdAt: Date.now() });
  saveStore();
  res.json({ post });
});

app.post('/api/collections', (req, res) => {
  const name = String(req.body?.name || '').trim().slice(0, 60);
  const description = String(req.body?.description || '').trim().slice(0, 240);
  const owner = String(req.body?.owner || 'Guest').slice(0, 24);
  if (!name) return res.status(400).json({ error: 'Collection name is required.' });
  const col: GameCollection = {
    id: makeSafeId('col'),
    name,
    description,
    isPublic: Boolean(req.body?.isPublic ?? true),
    owner,
    items: [],
    createdAt: Date.now(),
  };
  store.collections.unshift(col);
  saveStore();
  res.json({ collection: col });
});

app.post('/api/collections/:id/items', (req, res) => {
  const col = store.collections.find((c) => c.id === req.params.id);
  if (!col) return res.status(404).json({ error: 'Collection not found.' });
  const fen = String(req.body?.fen || '').trim();
  try {
    new Chess(fen);
  } catch {
    return res.status(400).json({ error: 'Invalid FEN position.' });
  }
  const item = {
    id: makeSafeId('ci'),
    label: String(req.body?.label || 'Saved Position').slice(0, 80),
    fen,
    pgn: typeof req.body?.pgn === 'string' ? req.body.pgn.slice(0, 4000) : undefined,
    note: typeof req.body?.note === 'string' ? req.body.note.slice(0, 400) : undefined,
    addedAt: Date.now(),
  };
  col.items.unshift(item);
  saveStore();
  res.json({ collection: col });
});

// =========================================================================
// HTTP + WebSocket Server-Authoritative Multiplayer Engine
// =========================================================================
const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });
server.on('upgrade', (req, socket, head) => {
  const urlPath = (req.url || '').split('?')[0];
  if (urlPath === '/ws') {
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  }
});

interface PlayerSlot {
  socket: WebSocket;
  username: string;
  rating: number;
  clientId: string;
  avatarUrl?: string;
  avatarFrame?: string;
}

interface MatchRoom {
  code: string;
  chess: Chess;
  variant: ChessVariant;
  timeControlLabel: string;
  initialMs: number;
  incrementMs: number;
  white: PlayerSlot | null;
  black: PlayerSlot | null;
  whiteMs: number;
  blackMs: number;
  lastMoveAt: number;
  checksDelivered: { w: number; b: number };
  result: '1-0' | '0-1' | '1/2-1/2' | null;
  reason: string;
  drawOfferedBy: PieceColor | null;
  chat: Array<{ id: string; author: string; text: string; createdAt: number }>;
  moves: Array<{ san: string; from: string; to: string; color: PieceColor; fenAfter: string; clockMs: number }>;
}

const rooms = new Map<string, MatchRoom>();
const queue: Array<{
  socket: WebSocket;
  clientId: string;
  username: string;
  rating: number;
  avatarUrl?: string;
  avatarFrame?: string;
  timeControlLabel: string;
  initialMs: number;
  incrementMs: number;
  variant: ChessVariant;
}> = [];
const lastEmojiAt = new WeakMap<WebSocket, number>();

function sanitizeAvatarUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  if (raw.length > 220_000) return '';
  if (raw === '' || raw.startsWith('data:image/') || raw.startsWith('/src/assets/images/')) return raw;
  return '';
}

function serializeRoom(room: MatchRoom) {
  return {
    code: room.code,
    fen: room.chess.fen(),
    pgn: room.chess.pgn(),
    turn: room.chess.turn(),
    variant: room.variant,
    timeControlLabel: room.timeControlLabel,
    white: room.white
      ? {
          username: room.white.username,
          rating: room.white.rating,
          clientId: room.white.clientId,
          avatarUrl: room.white.avatarUrl || '',
          avatarFrame: room.white.avatarFrame || 'gold',
        }
      : null,
    black: room.black
      ? {
          username: room.black.username,
          rating: room.black.rating,
          clientId: room.black.clientId,
          avatarUrl: room.black.avatarUrl || '',
          avatarFrame: room.black.avatarFrame || 'gold',
        }
      : null,
    whiteMs: Math.max(0, Math.round(room.whiteMs)),
    blackMs: Math.max(0, Math.round(room.blackMs)),
    checksDelivered: room.checksDelivered,
    result: room.result,
    reason: room.reason,
    drawOfferedBy: room.drawOfferedBy,
    chat: room.chat,
    moves: room.moves,
  };
}

function sendJson(ws: WebSocket, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: MatchRoom, payload: unknown) {
  if (room.white) sendJson(room.white.socket, payload);
  if (room.black) sendJson(room.black.socket, payload);
}

function broadcastPresence() {
  const count = Math.max(1, wss.clients.size);
  const liveGames = [...rooms.values()].filter((r) => !r.result && r.white && r.black).length;
  for (const client of wss.clients) {
    sendJson(client, { type: 'presence', onlineCount: count, liveGamesCount: liveGames });
  }
}

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(code) ? makeRoomCode() : code;
}

function createRoom(
  variant: ChessVariant,
  timeControlLabel: string,
  initialMs: number,
  incrementMs: number,
  code = makeRoomCode()
): MatchRoom {
  const startFen = createInitialFenForVariant(variant);
  const room: MatchRoom = {
    code,
    chess: new Chess(startFen),
    variant,
    timeControlLabel,
    initialMs,
    incrementMs,
    white: null,
    black: null,
    whiteMs: initialMs,
    blackMs: initialMs,
    lastMoveAt: Date.now(),
    checksDelivered: { w: 0, b: 0 },
    result: null,
    reason: '',
    drawOfferedBy: null,
    chat: [],
    moves: [],
  };
  rooms.set(code, room);
  return room;
}

function removeFromQueue(socket: WebSocket) {
  const idx = queue.findIndex((q) => q.socket === socket);
  if (idx >= 0) queue.splice(idx, 1);
}

// Server clock timeout monitor (real server-side authoritative clocks)
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (room.result || !room.white || !room.black || room.moves.length === 0) continue;
    const elapsed = now - room.lastMoveAt;
    const turn = room.chess.turn();
    if (turn === 'w' && room.whiteMs - elapsed <= 0) {
      room.whiteMs = 0;
      room.result = '0-1';
      room.reason = 'White ran out of time';
      broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
    } else if (turn === 'b' && room.blackMs - elapsed <= 0) {
      room.blackMs = 0;
      room.result = '1-0';
      room.reason = 'Black ran out of time';
      broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
    }
  }
}, 500);

wss.on('connection', (socket) => {
  let boundRoomCode: string | null = null;
  let boundClientId: string = crypto.randomBytes(6).toString('hex');
  sendJson(socket, { type: 'welcome', clientId: boundClientId });
  broadcastPresence();

  socket.on('message', (raw) => {
    let msg: Record<string, any>;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.type === 'match:find') {
      removeFromQueue(socket);
      const clientId = String(msg.clientId || boundClientId);
      boundClientId = clientId;
      const username = String(msg.username || 'Player').slice(0, 24);
      const rating = Number(msg.rating) || 1200;
      const timeControlLabel = String(msg.timeControlLabel || '10+0 Rapid');
      const initialMs = Math.max(30_000, Number(msg.initialMs) || 600_000);
      const incrementMs = Math.max(0, Number(msg.incrementMs) || 0);
      const variant = (msg.variant || 'standard') as ChessVariant;

      // Try to pair with another waiting player with matching time control and variant
      const opponentIdx = queue.findIndex(
        (q) => q.socket !== socket && q.timeControlLabel === timeControlLabel && q.variant === variant
      );
      const avatarUrl = sanitizeAvatarUrl(msg.avatarUrl);
      const avatarFrame = typeof msg.avatarFrame === 'string' ? msg.avatarFrame.slice(0, 20) : 'gold';
      if (opponentIdx >= 0) {
        const opp = queue.splice(opponentIdx, 1)[0];
        const room = createRoom(variant, timeControlLabel, initialMs, incrementMs);
        const firstIsWhite = Math.random() < 0.5;
        if (firstIsWhite) {
          room.white = { socket, username, rating, clientId, avatarUrl, avatarFrame };
          room.black = {
            socket: opp.socket,
            username: opp.username,
            rating: opp.rating,
            clientId: opp.clientId,
            avatarUrl: opp.avatarUrl,
            avatarFrame: opp.avatarFrame,
          };
        } else {
          room.white = {
            socket: opp.socket,
            username: opp.username,
            rating: opp.rating,
            clientId: opp.clientId,
            avatarUrl: opp.avatarUrl,
            avatarFrame: opp.avatarFrame,
          };
          room.black = { socket, username, rating, clientId, avatarUrl, avatarFrame };
        }
        room.lastMoveAt = Date.now();
        boundRoomCode = room.code;
        broadcastRoom(room, { type: 'match:found', room: serializeRoom(room) });
        broadcastPresence();
      } else {
        queue.push({
          socket,
          clientId,
          username,
          rating,
          avatarUrl,
          avatarFrame,
          timeControlLabel,
          initialMs,
          incrementMs,
          variant,
        });
        sendJson(socket, { type: 'match:queued', position: queue.length });
      }
      return;
    }

    if (msg.type === 'match:cancel') {
      removeFromQueue(socket);
      sendJson(socket, { type: 'match:cancelled' });
      return;
    }

    if (msg.type === 'room:create') {
      removeFromQueue(socket);
      const clientId = String(msg.clientId || boundClientId);
      boundClientId = clientId;
      const username = String(msg.username || 'Host').slice(0, 24);
      const rating = Number(msg.rating) || 1200;
      const avatarUrl = sanitizeAvatarUrl(msg.avatarUrl);
      const avatarFrame = typeof msg.avatarFrame === 'string' ? msg.avatarFrame.slice(0, 20) : 'gold';
      const variant = (msg.variant || 'standard') as ChessVariant;
      const timeControlLabel = String(msg.timeControlLabel || '10+0 Rapid');
      const initialMs = Math.max(30_000, Number(msg.initialMs) || 600_000);
      const incrementMs = Math.max(0, Number(msg.incrementMs) || 0);
      const room = createRoom(variant, timeControlLabel, initialMs, incrementMs);
      const hostColor: PieceColor = msg.preferredColor === 'b' ? 'b' : 'w';
      if (hostColor === 'w') room.white = { socket, username, rating, clientId, avatarUrl, avatarFrame };
      else room.black = { socket, username, rating, clientId, avatarUrl, avatarFrame };
      boundRoomCode = room.code;
      sendJson(socket, { type: 'room:state', room: serializeRoom(room) });
      broadcastPresence();
      return;
    }

    if (msg.type === 'room:join') {
      removeFromQueue(socket);
      const code = String(msg.code || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        sendJson(socket, { type: 'error', message: `Room ${code} was not found.` });
        return;
      }
      const clientId = String(msg.clientId || boundClientId);
      boundClientId = clientId;
      const username = String(msg.username || 'Guest').slice(0, 24);
      const rating = Number(msg.rating) || 1200;
      const avatarUrl = sanitizeAvatarUrl(msg.avatarUrl);
      const avatarFrame = typeof msg.avatarFrame === 'string' ? msg.avatarFrame.slice(0, 20) : 'gold';

      // Reconnect existing slot if clientId matches
      if (room.white?.clientId === clientId) {
        room.white.socket = socket;
        if (avatarUrl) room.white.avatarUrl = avatarUrl;
        room.white.avatarFrame = avatarFrame;
      } else if (room.black?.clientId === clientId) {
        room.black.socket = socket;
        if (avatarUrl) room.black.avatarUrl = avatarUrl;
        room.black.avatarFrame = avatarFrame;
      } else if (!room.white) {
        room.white = { socket, username, rating, clientId, avatarUrl, avatarFrame };
      } else if (!room.black) {
        room.black = { socket, username, rating, clientId, avatarUrl, avatarFrame };
      } else {
        sendJson(socket, { type: 'error', message: 'This room is already full.' });
        return;
      }
      if (room.white && room.black && room.moves.length === 0) {
        room.lastMoveAt = Date.now();
      }
      boundRoomCode = room.code;
      broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
      broadcastPresence();
      return;
    }

    const code = String(msg.code || boundRoomCode || '').toUpperCase();
    const room = rooms.get(code);
    if (!room) return;

    if (msg.type === 'game:move') {
      if (room.result || !room.white || !room.black) return;
      const turn = room.chess.turn();
      const activeSlot = turn === 'w' ? room.white : room.black;
      if (activeSlot.socket !== socket) {
        sendJson(socket, { type: 'error', message: 'It is not your turn.' });
        return;
      }
      const now = Date.now();
      if (room.moves.length > 0) {
        const elapsed = now - room.lastMoveAt;
        if (turn === 'w') room.whiteMs = Math.max(0, room.whiteMs - elapsed);
        else room.blackMs = Math.max(0, room.blackMs - elapsed);
      }

      let mv;
      try {
        mv = room.chess.move({
          from: String(msg.from),
          to: String(msg.to),
          promotion: msg.promotion ? String(msg.promotion) : undefined,
        });
      } catch {
        sendJson(socket, { type: 'error', message: 'Illegal move rejected by server.' });
        return;
      }
      if (!mv) return;

      // Apply increment
      if (turn === 'w') room.whiteMs += room.incrementMs;
      else room.blackMs += room.incrementMs;
      room.lastMoveAt = now;
      room.drawOfferedBy = null;

      if (room.chess.inCheck()) {
        room.checksDelivered[turn]++;
      }

      room.moves.push({
        san: mv.san,
        from: mv.from,
        to: mv.to,
        color: turn,
        fenAfter: room.chess.fen(),
        clockMs: turn === 'w' ? room.whiteMs : room.blackMs,
      });

      const outcome = evaluateGameOutcome(room.chess, room.variant, room.checksDelivered);
      if (outcome.result) {
        room.result = outcome.result;
        room.reason = outcome.reason;
      }

      broadcastRoom(room, { type: 'room:state', room: serializeRoom(room), lastMove: mv });
      return;
    }

    if (msg.type === 'game:resign') {
      if (room.result) return;
      const isWhite = room.white?.socket === socket;
      const isBlack = room.black?.socket === socket;
      if (!isWhite && !isBlack) return;
      room.result = isWhite ? '0-1' : '1-0';
      room.reason = `${isWhite ? 'White' : 'Black'} resigned`;
      broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
      return;
    }

    if (msg.type === 'game:drawOffer') {
      if (room.result) return;
      const color: PieceColor | null =
        room.white?.socket === socket ? 'w' : room.black?.socket === socket ? 'b' : null;
      if (!color) return;
      room.drawOfferedBy = color;
      broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
      return;
    }

    if (msg.type === 'game:drawRespond') {
      if (room.result || !room.drawOfferedBy) return;
      const accept = Boolean(msg.accept);
      if (accept) {
        room.result = '1/2-1/2';
        room.reason = 'Draw by agreement';
      }
      room.drawOfferedBy = null;
      broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
      return;
    }

    if (msg.type === 'game:chat') {
      const text = String(msg.text || '').trim().slice(0, 260);
      if (!text) return;
      const author =
        room.white?.socket === socket
          ? room.white.username
          : room.black?.socket === socket
            ? room.black.username
            : 'Spectator';
      room.chat.push({ id: makeSafeId('chat'), author, text, createdAt: Date.now() });
      room.chat = room.chat.slice(-60);
      broadcastRoom(room, { type: 'room:state', room: serializeRoom(room) });
      return;
    }

    if (msg.type === 'game:emoji') {
      const now = Date.now();
      const last = lastEmojiAt.get(socket) || 0;
      if (now - last < 450) return;
      lastEmojiAt.set(socket, now);
      const allowed = new Set(['🔥', '👏', '😮', '😄', '👑', '🤔', '🤝', '💥', '⚡', '🎯']);
      const emoji = String(msg.emoji || '');
      if (!allowed.has(emoji)) return;
      const senderColor: PieceColor | null =
        room.white?.socket === socket ? 'w' : room.black?.socket === socket ? 'b' : null;
      if (!senderColor) return;
      const sender = senderColor === 'w' ? room.white! : room.black!;
      broadcastRoom(room, {
        type: 'game:emoji',
        emoji,
        senderClientId: sender.clientId,
        senderColor,
        senderName: sender.username,
        timestamp: now,
      });
    }
  });

  socket.on('close', () => {
    removeFromQueue(socket);
    broadcastPresence();
  });
});

// =========================================================================
// Vite Dev Middleware / Static Production Mount
// =========================================================================
async function start() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: {
          server,
          path: '/__vite_ws',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Chronicle: Realms of Chess server listening on http://localhost:${PORT}`);
  });
}

start();
