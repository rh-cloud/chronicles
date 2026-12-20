import type { BotDefinition, BotEvalBias, RankTierId } from '../types/chess';
import { getRankTier } from './ranking';

interface BotSeed {
  id: string;
  name: string;
  rating: number;
  personality: BotDefinition['personality'];
  openingName: string;
  openingBook: string[];
  strategyNote: string;
  description: string;
  greeting: string;
  env: string;
  set: string;
  glyph: string;
  accent: string;
  avatarUrl?: string;
}

const ARCHETYPE_BIAS: Record<BotDefinition['personality'], BotEvalBias> = {
  Unpredictable: { captureHunger: 14, aggression: 10, kingSafety: 2, centerControl: 4, development: 3 },
  Defensive: { captureHunger: 4, aggression: -6, kingSafety: 24, centerControl: 10, development: 12 },
  Aggressive: { captureHunger: 12, aggression: 24, kingSafety: -4, centerControl: 10, development: 14 },
  Positional: { captureHunger: 2, aggression: 0, kingSafety: 16, centerControl: 22, development: 18 },
  Tactical: { captureHunger: 16, aggression: 18, kingSafety: 8, centerControl: 14, development: 16 },
  Balanced: { captureHunger: 8, aggression: 6, kingSafety: 14, centerControl: 16, development: 16 },
  Gambiteer: { captureHunger: 6, aggression: 28, kingSafety: -6, centerControl: 18, development: 22 },
  Endgame: { captureHunger: 10, aggression: -4, kingSafety: 18, centerControl: 18, development: 10 },
};

const TIER_LINES: Record<RankTierId, BotDefinition['reactionLines']> = {
  bronze: {
    greeting: ['Ready to practice! Have fun!', 'May our pawns march boldly!'],
    capture: ['Ooh, I captured one!', 'Look at that move!'],
    playerCapture: ['Hey, my piece!', 'Whoa, nice catch!'],
    check: ['Check! Watch your king!', 'Gotcha—Check!'],
    playerCheck: ['Eek! Check!', 'Gotta move my king!'],
    victory: ['Yay! Rematch anytime!'],
    defeat: ['Awesome game! You are climbing fast!'],
  },
  iron: {
    greeting: ['Guard the center and let us duel.', 'Raise your shield!'],
    capture: ['A clean strike!', 'One step closer.'],
    playerCapture: ['Good eyes on that square.', 'Fair exchange!'],
    check: ['Check—mind your king safety.', 'Forward! Check!'],
    playerCheck: ['Ah, slipped past my guard!', 'Nicely spotted!'],
    victory: ['Keep training and you will break my line!'],
    defeat: ['Well fought. My garrison yields!'],
  },
  silver: {
    greeting: ['Focus on every diagonal.', 'A tidy game awaits us.'],
    capture: ['Material claimed.', 'Noted in my ledger.'],
    playerCapture: ['Sharp tactic.', 'Well calculated.'],
    check: ['Check. Protect your crown.', 'Mind the pin.'],
    playerCheck: ['Oh! I missed that fork!', 'Clever check.'],
    victory: ['Review your tactics and challenge me again.'],
    defeat: ['Your tactical sight grows sharper!'],
  },
  emerald: {
    greeting: ['Let open files decide our fate.', 'Ready for real pressure?'],
    capture: ['Taken cleanly.', 'The initiative is mine.'],
    playerCapture: ['A punch right through!', 'Strong reply.'],
    check: ['Check—keep up if you can!', 'No breathing room.'],
    playerCheck: ['Whoa, strong counterattack!', 'Impressive find!'],
    victory: ['The citadel holds strong today.'],
    defeat: ['Clean conversion. You earned this win!'],
  },
  gold: {
    greeting: ['Welcome to Class C chess. Play accurately.', 'Every tempo counts now.'],
    capture: ['That blunder costs you.', 'Material advantage secured.'],
    playerCapture: ['Respect. I felt that shot.', 'A sharp tactic!'],
    check: ['Check. Feel the pressure.', 'Your king is exposed.'],
    playerCheck: ['Brilliant eye for geometry!', 'Touché!'],
    victory: ['Analyze the turning point and come back sharper.'],
    defeat: ['Well played! You belong in higher ranks.'],
  },
  platinum: {
    greeting: ['Structures speak louder than threats.', 'Bring your opening prep.'],
    capture: ['Calculated trade.', 'A structural concession.'],
    playerCapture: ['Bold sacrifice or clean shot?', 'You found counterplay.'],
    check: ['Check. Narrow escape routes.', 'Precision strikes.'],
    playerCheck: ['Rare oversight by me!', 'Sharp calculation.'],
    victory: ['Strong positional control wins every time.'],
    defeat: ['Superb technique. You outplayed my plan!'],
  },
  sapphire: {
    greeting: ['Club expert arena. Zero free pieces here.', 'Let endgame technique judge us.'],
    capture: ['Crucial material shift.', 'Exact calculation.'],
    playerCapture: ['Top-notch tactical sight!', 'Well earned piece.'],
    check: ['Check. Every defense tested.', 'Closing the net.'],
    playerCheck: ['Surgical counter-strike!', 'Respect!'],
    victory: ['Patience and prophylaxis prevail.'],
    defeat: ['Expert-level precision. Well deserved!'],
  },
  candidate: {
    greeting: ['Candidate Master standard. Show your preparation.', 'Precision or defeat.'],
    capture: ['Decisive advantage.', 'Relentless pressure.'],
    playerCapture: ['Masterful find!', 'That changes the eval!'],
    check: ['Check. Calculated force.', 'No escape squares left.'],
    playerCheck: ['You play like a master!', 'Dangerous line!'],
    victory: ['That was a masterclass in conversion.'],
    defeat: ['Extraordinary game. You have earned CM respect.'],
  },
  master: {
    greeting: ['International Master court. Every pawn is sacred.', 'Show me greatness.'],
    capture: ['Ruthless conversion.', 'Clinical.'],
    playerCapture: ['A grand idea!', 'Remarkable tactical depth.'],
    check: ['Check. The endgame looms.', 'Inevitable tension.'],
    playerCheck: ['Staggering precision!', 'You pierced the fortress!'],
    victory: ['A lesson in discipline. Return stronger.'],
    defeat: ['Astounding play. Your name belongs on the scroll.'],
  },
  grandmaster: {
    greeting: ['History watches this board.', 'No mercy. No oversight.'],
    capture: ['Decisive.', 'The stars align.'],
    playerCapture: ['Worthy of the Chronicle.', 'An unforgettable blow.'],
    check: ['Check. Your reign trembles.', 'Absolute pressure.'],
    playerCheck: ['Formidable!', 'You challenge the throne itself!'],
    victory: ['The throne remains unbroken.'],
    defeat: ['Impossible… you have conquered the Chronicle!'],
  },
};

const SEEDS: BotSeed[] = [
  // === TIER 1: BRONZE PAWN (250 - 470) ===
  { id: 'b01', name: 'Pip the Page', rating: 250, personality: 'Unpredictable', openingName: 'Pawn March', openingBook: ['e4', 'd4', 'a4', 'h4'], strategyNote: 'Moves randomly and hangs pieces early—ideal for your very first victory.', description: 'A cheerful squire still learning how knights jump.', greeting: 'Hi! Remember to watch out for free pieces!', env: 'royal-medieval-kingdom', set: 'wooden-heritage', glyph: '♙', accent: '#b67d52' },
  { id: 'b02', name: 'Bramble Miller', rating: 310, personality: 'Unpredictable', openingName: 'Flank Wandering', openingBook: ['g3', 'b3', 'e3', 'd3'], strategyNote: 'Slow pawn pushes leave the center wide open for development.', description: 'Likes pushing side pawns while humming tunes.', greeting: 'Do pawns get tired? Mine love walking!', env: 'emerald-forest-glade', set: 'wooden-heritage', glyph: '♙', accent: '#a87d56' },
  { id: 'b03', name: 'Mina Candlewick', rating: 360, personality: 'Defensive', openingName: 'Cautious Opening', openingBook: ['e3', 'd3', 'Nf3', 'Be2'], strategyNote: 'Tucks pieces back timidly, inviting strong central attacks.', description: 'Holds her pieces close around her king.', greeting: 'Let us keep our kings nice and cozy!', env: 'dark-academia-library', set: 'royal-classic', glyph: '♙', accent: '#9e8462' },
  { id: 'b04', name: 'Alden the Squire', rating: 410, personality: 'Aggressive', openingName: 'Wayward Queen Try', openingBook: ['e4', 'Qh5', 'Bc4'], strategyNote: 'Brings the queen out early—develop with tempo to push it back.', description: 'Loves daring queen raids and quick threats.', greeting: 'Watch out, my queen is coming!', env: 'royal-medieval-kingdom', set: 'wooden-heritage', glyph: '♙', accent: '#c48358' },
  { id: 'b05', name: 'Toby Hearthstone', rating: 460, personality: 'Balanced', openingName: 'Symmetric E4', openingBook: ['e4', 'e5', 'Nf3', 'Nc6'], strategyNote: 'Copies basic moves until a free capture appears.', description: 'Your friendly tavern regular ready to test your fundamentals.', greeting: 'Winner buys the apple cider!', env: 'autumn-woodland-shrine', set: 'wooden-heritage', glyph: '♙', accent: '#b67d52' },

  // === TIER 2: IRON KNIGHT (510 - 760) ===
  { id: 'b06', name: 'Garrick Watch', rating: 510, personality: 'Defensive', openingName: 'Solid Guard', openingBook: ['d4', 'd5', 'c3', 'e3'], strategyNote: 'Builds simple pawn chains and waits for impatient sacrifices.', description: 'A gate sentry who values safe squares above flash.', greeting: 'None pass easily through the iron gate.', env: 'royal-medieval-kingdom', set: 'iron-legion', glyph: '♘', accent: '#8e99aa' },
  { id: 'b07', name: 'Nora Swift', rating: 570, personality: 'Aggressive', openingName: 'Early Knight Raid', openingBook: ['e4', 'Nf3', 'Ng5', 'Nc3'], strategyNote: 'Sends knights hunting toward f7/f2 immediately.', description: 'Loves hopping knights forward before castling.', greeting: 'Knights move faster than rumors!', env: 'emerald-forest-glade', set: 'royal-classic', glyph: '♘', accent: '#94a3b8' },
  { id: 'b08', name: 'Bram Ironfoot', rating: 630, personality: 'Positional', openingName: 'Center Clamp', openingBook: ['d4', 'Nf3', 'e3', 'Bd3'], strategyNote: 'Develops reliably but misses tactical forks.', description: 'Forge-trained beginner favoring sturdy center pawns.', greeting: 'Solid steel, solid pawns.', env: 'volcanic-forge-citadel', set: 'iron-legion', glyph: '♘', accent: '#9aa4b2' },
  { id: 'b09', name: 'Lyra Archivist', rating: 700, personality: 'Balanced', openingName: 'Italian Basics', openingBook: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'], strategyNote: 'Studies classical openings and castles reliably.', description: 'Pores over dusty chess manuals between matches.', greeting: 'May your openings be clean and principled.', env: 'dark-academia-library', set: 'royal-classic', glyph: '♘', accent: '#7fa4bc' },
  { id: 'b10', name: 'Kestrel Scout', rating: 760, personality: 'Gambiteer', openingName: 'Scandinavian Dash', openingBook: ['e4', 'd5', 'exd5', 'Qxd5'], strategyNote: 'Triggers early central trades to open lines fast.', description: 'Fast, fearless, and always looking for open diagonals.', greeting: 'Strike first, think second!', env: 'stormy-medieval-coast', set: 'viking-warriors', glyph: '♘', accent: '#a0afc2' },

  // === TIER 3: SILVER BISHOP (810 - 1060) ===
  { id: 'b11', name: 'Brother Cedric', rating: 810, personality: 'Defensive', openingName: 'London System', openingBook: ['d4', 'Bf4', 'e3', 'Nf3', 'c3'], strategyNote: 'Deploys the classic London pyramid to blunt early traps.', description: 'Methodical monk specializing in calm, sturdy setups.', greeting: 'Patience turns weak squares into victories.', env: 'marble-royal-hall', set: 'ivory-heritage', glyph: '♗', accent: '#cbd5e1' },
  { id: 'b12', name: 'Sora Windchime', rating: 870, personality: 'Positional', openingName: 'Bishop Pair', openingBook: ['e4', 'c6', 'd4', 'd5'], strategyNote: 'Prefers the Caro-Kann shell and long bishop diagonals.', description: 'Trades knights early to unleash twin bishops.', greeting: 'Clear the fog and see the diagonal.', env: 'cherry-blossom-garden', set: 'japanese-samurai', glyph: '♗', accent: '#d8b4be' },
  { id: 'b13', name: 'Captain Vaelen', rating: 940, personality: 'Aggressive', openingName: 'Vienna Gambit', openingBook: ['e4', 'e5', 'Nc3', 'Nf6', 'f4'], strategyNote: 'Rips open the f-file targeting your castled king.', description: 'Corsair captain hunting checks with wild bravado.', greeting: 'Raise the banners! Hesitation sinks ships.', env: 'stormy-medieval-coast', set: 'viking-warriors', glyph: '♗', accent: '#c98264' },
  { id: 'b14', name: 'Orin Compass', rating: 1000, personality: 'Tactical', openingName: 'Scotch Game', openingBook: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'], strategyNote: 'Immediately challenges the center to create tactical skirmishes.', description: 'Loves forks, skewers, and open tactical brawls.', greeting: 'One careless pin changes everything!', env: 'sunset-desert-dunes', set: 'royal-classic', glyph: '♗', accent: '#d4b47c' },
  { id: 'b15', name: 'Elara Choir', rating: 1060, personality: 'Endgame', openingName: 'Queen’s Gambit Declined', openingBook: ['d4', 'd5', 'c4', 'e6', 'Nc3'], strategyNote: 'Seeks calm queen trades to out-grind you in pawn endings.', description: 'Delights in simplifying directly into crisp endgames.', greeting: 'When the queens leave, truth appears.', env: 'marble-royal-hall', set: 'marble-sculptures', glyph: '♗', accent: '#cbd5e1' },

  // === TIER 4: EMERALD ROOK (1110 - 1360) ===
  { id: 'b16', name: 'Thane Borin', rating: 1110, personality: 'Defensive', openingName: 'Slav Fortress', openingBook: ['d4', 'd5', 'c4', 'c6', 'Nf3'], strategyNote: 'Locks down c5/d5 tightly and punishes over-extension.', description: 'Stout defender built like an impenetrable stone keep.', greeting: 'Break my pawn chain if you can.', env: 'frozen-northern-citadel', set: 'viking-warriors', glyph: '♖', accent: '#56c28c' },
  { id: 'b17', name: 'Vexia Ember', rating: 1170, personality: 'Gambiteer', openingName: 'King’s Gambit', openingBook: ['e4', 'e5', 'f4', 'exf4', 'Nf3'], strategyNote: 'Trades pawns freely for furious kingside initiative.', description: 'Thrives in wild fireworks and burning open files.', greeting: 'Take my pawn—if you dare survive the flames.', env: 'volcanic-forge-citadel', set: 'obsidian-collection', glyph: '♖', accent: '#df7b54' },
  { id: 'b18', name: 'Dorian Ledger', rating: 1240, personality: 'Positional', openingName: 'French Defense', openingBook: ['e4', 'e6', 'd4', 'd5', 'e5'], strategyNote: 'Builds locked pawn chains and pressures the base.', description: 'Calculated strategist who dismantles pawn weaknesses.', greeting: 'Every pawn push leaves a shadow behind.', env: 'dark-academia-library', set: 'wooden-heritage', glyph: '♖', accent: '#5ea882' },
  { id: 'b19', name: 'Kenshin Takeda', rating: 1310, personality: 'Positional', openingName: 'Ruy Lopez', openingBook: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6'], strategyNote: 'Classical harmony, patient rook lifts, crisp exchanges.', description: 'Disciplined master balancing attack and restraint.', greeting: 'Balance the center first. Victory follows clarity.', env: 'cherry-blossom-garden', set: 'japanese-samurai', glyph: '♖', accent: '#d08b9b', avatarUrl: '/src/assets/images/avatar_samurai_bot_1797749126917.jpg' },
  { id: 'b20', name: 'Rhea Rookwood', rating: 1360, personality: 'Endgame', openingName: 'Petroff Defense', openingBook: ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5'], strategyNote: 'Neutralizes tricks quickly to win with active rooks.', description: 'Obsessed with 7th-rank rook domination.', greeting: 'Rooks belong on open highways.', env: 'emerald-forest-glade', set: 'jade-dynasty', glyph: '♖', accent: '#56c28c' },

  // === TIER 5: GOLD TACTICIAN (1400 - 1570) ===
  { id: 'b21', name: 'Marquis Valen', rating: 1400, personality: 'Tactical', openingName: 'Sicilian Dragon', openingBook: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'g6'], strategyNote: 'Fianchettoes the dark-squared bishop to laser the queenside.', description: 'Class C duelist who springs razor-sharp discovered attacks.', greeting: 'My dragon bishop sees across the board.', env: 'marble-royal-hall', set: 'royal-classic', glyph: '♕', accent: '#e0b85a' },
  { id: 'b22', name: 'Helios Scribe', rating: 1440, personality: 'Balanced', openingName: 'Queen’s Gambit', openingBook: ['d4', 'd5', 'c4', 'e6', 'Nf3', 'Nf6'], strategyNote: 'Combines solid central space with sudden tactical strikes.', description: 'Patient, accurate, and quick to capitalize on blunders.', greeting: 'Let classical science decide this match.', env: 'pharaohs-golden-palace', set: 'egyptian-pharaohs', glyph: '♕', accent: '#d8aa45' },
  { id: 'b23', name: 'Kaelen Storm', rating: 1490, personality: 'Aggressive', openingName: 'King’s Indian', openingBook: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7'], strategyNote: 'Launches thunderous kingside pawn storms with f5/g5.', description: 'Counter-attacker who turns quiet centers into blizzards.', greeting: 'When the storm hits, run your king.', env: 'stormy-medieval-coast', set: 'viking-warriors', glyph: '♕', accent: '#e0b85a' },
  { id: 'b24', name: 'Zara Miraj', rating: 1530, personality: 'Gambiteer', openingName: 'Evans Gambit', openingBook: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4'], strategyNote: 'Throws a wing pawn forward for rapid piece velocity.', description: 'Dazzling gambiteer thriving in complex lines.', greeting: 'Tempo is worth more than gold.', env: 'sunset-desert-dunes', set: 'egyptian-pharaohs', glyph: '♕', accent: '#e8b648' },
  { id: 'b25', name: 'Amenhotep IV', rating: 1570, personality: 'Tactical', openingName: 'Italian Giuoco Piano', openingBook: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3'], strategyNote: 'Builds golden geometry before unleashing forks and skewers.', description: 'Solar court tactician wielding lethal foresight.', greeting: 'Step inside the solar court and test your sight.', env: 'pharaohs-golden-palace', set: 'egyptian-pharaohs', glyph: '♕', accent: '#d4a942', avatarUrl: '/src/assets/images/avatar_pharaoh_bot_1797749125003.jpg' },

  // === TIER 6: PLATINUM STRATEGIST (1610 - 1770) ===
  { id: 'b26', name: 'Isolde Vane', rating: 1610, personality: 'Positional', openingName: 'Catalan Opening', openingBook: ['d4', 'Nf6', 'c4', 'e6', 'g3', 'd5', 'Bg2'], strategyNote: 'Squeezes queenside light squares patiently all game.', description: 'Positional specialist turning small edges into wins.', greeting: 'One misplaced pawn is enough.', env: 'crystal-cavern-keep', set: 'crystal-monarchs', glyph: '♕', accent: '#7dd3fc' },
  { id: 'b27', name: 'Corvus Night', rating: 1650, personality: 'Tactical', openingName: 'Sicilian Najdorf', openingBook: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'], strategyNote: 'Sharp counter-punches against any premature central push.', description: 'Calculates deep tactical forks across chaotic boards.', greeting: 'Welcome to the deepest waters of the Sicilian.', env: 'obsidian-volcanic-lair', set: 'obsidian-collection', glyph: '♕', accent: '#70b8f0' },
  { id: 'b28', name: 'Serena Vale', rating: 1690, personality: 'Defensive', openingName: 'Caro-Kann Classical', openingBook: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4'], strategyNote: 'Rock-solid shell waiting to punish over-aggression.', description: 'Almost impossible to crack without deep planning.', greeting: 'Throw everything you have at the wall.', env: 'marble-royal-hall', set: 'marble-sculptures', glyph: '♕', accent: '#89d6fc' },
  { id: 'b29', name: 'Tiberius Ward', rating: 1730, personality: 'Endgame', openingName: 'Queen’s Gambit Exchange', openingBook: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'cxd5'], strategyNote: 'Minority attack on the queenside leading to ruthless endgames.', description: 'Grinds half-point advantages into clean victories.', greeting: 'Let us see your endgame technique.', env: 'roman-marble-colosseum', set: 'roman-emperors', glyph: '♕', accent: '#7dd3fc' },
  { id: 'b30', name: 'Renji Kuro', rating: 1770, personality: 'Balanced', openingName: 'Ruy Lopez Marshall', openingBook: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6'], strategyNote: 'Seamless shift from calm prophylaxis into explosive tactics.', description: 'Adaptable strategist who mirrors and exploits your flaws.', greeting: 'Show me your strongest idea.', env: 'cherry-blossom-garden', set: 'japanese-samurai', glyph: '♕', accent: '#82c8eb' },

  // === TIER 7: SAPPHIRE EXPERT (1810 - 1970) ===
  { id: 'b31', name: 'Astrid Frostholm', rating: 1810, personality: 'Defensive', openingName: 'Slav Chebanenko', openingBook: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'a6'], strategyNote: 'Icy prophylactic precision with near-zero tactical oversights.', description: 'Citadel guardian who freezes every attacking plan.', greeting: 'Every pawn matters when winter settles on the board.', env: 'frozen-northern-citadel', set: 'ice-kingdom', glyph: '♔', accent: '#7cb5d9', avatarUrl: '/src/assets/images/avatar_frostholm_bot_1797749126884.jpg' },
  { id: 'b32', name: 'Viktor Hale', rating: 1850, personality: 'Aggressive', openingName: 'Open Sicilian Attack', openingBook: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4'], strategyNote: 'Aggressive opposite-side castling attacks.', description: 'Relentless club expert playing strictly for checkmate.', greeting: 'Your king will not rest tonight.', env: 'stormy-medieval-coast', set: 'crimson-crusaders', glyph: '♔', accent: '#60a5fa' },
  { id: 'b33', name: 'Nadia Orlov', rating: 1890, personality: 'Positional', openingName: 'Nimzo-Indian', openingBook: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'], strategyNote: 'Pins knights expertly to ruin opponent pawn structure.', description: 'Positional artist who controls key central squares.', greeting: 'Notice the hole you left on c4.', env: 'marble-royal-hall', set: 'obsidian-collection', glyph: '♔', accent: '#6daef8' },
  { id: 'b34', name: 'Gideon Brass', rating: 1930, personality: 'Tactical', openingName: 'Grunfeld Defense', openingBook: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5'], strategyNote: 'Allows center expansion only to shatter it tactically.', description: 'Sharp dynamic expert fueled by concrete calculation.', greeting: 'Build your center—I will demolish it.', env: 'steampunk-clocktower', set: 'steampunk-automatons', glyph: '♔', accent: '#79a8e8' },
  { id: 'b35', name: 'Sylvia Crest', rating: 1970, personality: 'Endgame', openingName: 'English Opening', openingBook: ['c4', 'e5', 'Nc3', 'Nf6', 'g3', 'd5'], strategyNote: 'Steers slowly into technical knight-vs-bishop endgames.', description: 'Calm technician with surgical endgame vision.', greeting: 'Small edges compound into inevitable wins.', env: 'crystal-cavern-keep', set: 'crystal-monarchs', glyph: '♔', accent: '#60a5fa' },

  // === TIER 8: CANDIDATE MASTER (2010 - 2170) ===
  { id: 'b36', name: 'Lord Draven', rating: 2010, personality: 'Aggressive', openingName: 'Ruy Lopez Open', openingBook: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O'], strategyNote: 'Dynamic piece pressure on both wings simultaneously.', description: 'Candidate Master wielding fiery tactical initiative.', greeting: 'One inaccuracy opens the gates.', env: 'volcanic-forge-citadel', set: 'draconic-dynasty', glyph: '♔', accent: '#c084fc' },
  { id: 'b37', name: 'Priya Menon', rating: 2050, personality: 'Positional', openingName: 'Queen’s Indian', openingBook: ['d4', 'Nf6', 'c4', 'e6', 'Nf3', 'b6'], strategyNote: 'Neutralizes aggression through prophylactic piece placement.', description: 'Serene strategist who suffocates counterplay quietly.', greeting: 'Deny every wish of your opponent.', env: 'celestial-star-temple', set: 'jade-dynasty', glyph: '♔', accent: '#b482f5' },
  { id: 'b38', name: 'Dante Sterling', rating: 2090, personality: 'Gambiteer', openingName: 'Benko Gambit', openingBook: ['d4', 'Nf6', 'c4', 'c5', 'd5', 'b5'], strategyNote: 'Sacrifices pawns for relentless long-term queenside files.', description: 'Fearless master of positional compensation.', greeting: 'Count activity, not pawns.', env: 'obsidian-volcanic-lair', set: 'obsidian-collection', glyph: '♔', accent: '#c988fa' },
  { id: 'b39', name: 'Freya Lind', rating: 2130, personality: 'Tactical', openingName: 'Sicilian Sveshnikov', openingBook: ['e4', 'c5', 'Nf3', 'Nc6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'e5'], strategyNote: 'Accepts structural flaws to gain explosive piece activity.', description: 'Razor-sharp calculator thriving on dynamic imbalances.', greeting: 'Every check threatens a decisive blow.', env: 'frozen-northern-citadel', set: 'ice-kingdom', glyph: '♔', accent: '#a877ea' },
  { id: 'b40', name: 'Magister Aurelian', rating: 2170, personality: 'Balanced', openingName: 'Berlin Wall', openingBook: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6', 'O-O', 'Nxe4'], strategyNote: 'Near-master precision across opening, middlegame, and endgame.', description: 'Balanced CM blending deep sight with steel nerves.', greeting: 'Let precision speak. No room for guesswork.', env: 'marble-royal-hall', set: 'obsidian-collection', glyph: '♔', accent: '#c084fc' },

  // === TIER 9: INTERNATIONAL MASTER (2210 - 2430) ===
  { id: 'b41', name: 'Valerius Rex', rating: 2210, personality: 'Tactical', openingName: 'King’s Indian Classical', openingBook: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'e4', 'd6'], strategyNote: 'Calculates multi-move tactical motifs accurately.', description: 'FIDE-master strength with crushing sacrificial vision.', greeting: 'Show your true strength or step aside.', env: 'roman-marble-colosseum', set: 'roman-emperors', glyph: '♔', accent: '#fb7185' },
  { id: 'b42', name: 'Mireille Noir', rating: 2260, personality: 'Positional', openingName: 'Catalan Closed', openingBook: ['d4', 'd5', 'c4', 'e6', 'Nf3', 'Nf6', 'g3'], strategyNote: 'Long-range strategic squeezing with minimal counterplay.', description: 'Grinds relentlessly until cracks appear.', greeting: 'There is no hurry when fate is sealed.', env: 'dark-academia-library', set: 'obsidian-collection', glyph: '♔', accent: '#f4677c' },
  { id: 'b43', name: 'Kael Solaris', rating: 2320, personality: 'Aggressive', openingName: 'Sicilian Dragon Attack', openingBook: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'g6', 'Be3'], strategyNote: 'Launches immediate h4-h5 attacks against castled kings.', description: 'International attacker armed with blistering initiative.', greeting: 'First to strike claims the crown.', env: 'pharaohs-golden-palace', set: 'egyptian-pharaohs', glyph: '♔', accent: '#fa6b7f' },
  { id: 'b44', name: 'Yuki Shirai', rating: 2380, personality: 'Endgame', openingName: 'Petroff Classical', openingBook: ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5', 'd6', 'Nf3', 'Nxe4'], strategyNote: 'Ice-cold accuracy through every simplified ending.', description: 'IM endgame virtuoso with clinical calculation.', greeting: 'Every single tempo will be measured.', env: 'cherry-blossom-garden', set: 'japanese-samurai', glyph: '♔', accent: '#f2788a' },
  { id: 'b45', name: 'Archon Voss', rating: 2430, personality: 'Balanced', openingName: 'Queen’s Gambit Semi-Slav', openingBook: ['d4', 'd5', 'c4', 'c6', 'Nf3', 'Nf6', 'Nc3', 'e6'], strategyNote: 'Deep theory and zero unforced tactical blunders.', description: 'Gatekeeper to the Grandmaster inner sanctum.', greeting: 'Only grandmasters pass this threshold.', env: 'celestial-star-temple', set: 'eternal-champions', glyph: '♔', accent: '#fb7185' },

  // === TIER 10: GRANDMASTER (2480 - 2650) ===
  { id: 'b46', name: 'GM Helena Krov', rating: 2480, personality: 'Positional', openingName: 'QGD Tartakower', openingBook: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7'], strategyNote: 'Grandmaster prophylaxis and harmonic piece coordination.', description: 'Disciplined GM turning microscopic leads into victories.', greeting: 'Let us conduct a study in perfection.', env: 'marble-royal-hall', set: 'eternal-champions', glyph: '👑', accent: '#f5d061' },
  { id: 'b47', name: 'GM Rafe Ignis', rating: 2520, personality: 'Aggressive', openingName: 'Sicilian Najdorf English', openingBook: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Be3'], strategyNote: 'Blistering concrete calculation and mating attacks.', description: 'Super-tactical GM who turns equality into chaos.', greeting: 'Survive twenty moves and earn my respect.', env: 'volcanic-forge-citadel', set: 'draconic-dynasty', glyph: '👑', accent: '#f5c450' },
  { id: 'b48', name: 'GM Tenzin Dorje', rating: 2560, personality: 'Defensive', openingName: 'Caro-Kann Modern', openingBook: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Bf5'], strategyNote: 'Impenetrable defense paired with surgical counterattacks.', description: 'Unshakeable GM with fortress-level calculation.', greeting: 'Stillness conquers storm.', env: 'celestial-star-temple', set: 'crystal-monarchs', glyph: '👑', accent: '#f2cb57' },
  { id: 'b49', name: 'GM Orpheus Vance', rating: 2600, personality: 'Balanced', openingName: 'Ruy Lopez Breyer', openingBook: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7'], strategyNote: 'Deep multi-phase search with master-level quiescence.', description: 'Second only to the Sovereign across all realms.', greeting: 'Bring everything you have mastered.', env: 'marble-royal-hall', set: 'eternal-champions', glyph: '👑', accent: '#f5d061' },
  { id: 'b50', name: 'Chronicle Sovereign', rating: 2650, personality: 'Tactical', openingName: 'Sovereign Repertoire', openingBook: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3'], strategyNote: 'Apex engine tactician executing full alpha-beta + quiescence search.', description: 'Supreme ruler of all 50 ranks and 100 levels.', greeting: 'No mercy, no oversight. Let history remember.', env: 'celestial-star-temple', set: 'eternal-champions', glyph: '👑', accent: '#ffe078', avatarUrl: '/src/assets/images/avatar_sovereign_bot_1797749126770.jpg' },
];

export const BOTS: BotDefinition[] = SEEDS.map((s, idx) => {
  const rankNumber = idx + 1;
  const tierInfo = getRankTier(s.rating);
  // Smoothly scale engine depth & randomness across all 50 bots
  const searchDepth =
    s.rating < 1050 ? 1 : s.rating < 1800 ? 2 : s.rating < 2450 ? 3 : 4;
  const randomness =
    s.rating >= 2500
      ? 0
      : Math.max(0.01, Math.min(0.88, Number((((2520 - s.rating) / 2600) * 0.86).toFixed(2))));
  const coinReward = Math.round(25 + Math.pow(rankNumber, 1.38) * 3.1);

  return {
    id: s.id,
    rankNumber,
    name: s.name,
    rating: s.rating,
    tier: tierInfo.id,
    tierLabel: tierInfo.name,
    tierColor: tierInfo.color,
    personality: s.personality,
    openingName: s.openingName,
    openingBook: s.openingBook,
    strategyNote: s.strategyNote,
    description: s.description,
    greeting: s.greeting,
    searchDepth,
    randomness,
    evalBias: ARCHETYPE_BIAS[s.personality],
    coinReward,
    accentColor: s.accent,
    recommendedEnvId: s.env,
    recommendedPieceSetId: s.set,
    avatarUrl: s.avatarUrl,
    emblemGlyph: s.glyph,
    reactionLines: TIER_LINES[tierInfo.id],
  };
});

export function getBotById(id?: string): BotDefinition {
  return BOTS.find((b) => b.id === id) || BOTS[0];
}
