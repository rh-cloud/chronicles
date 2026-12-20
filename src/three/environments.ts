export type EnvironmentBiome =
  | 'castle'
  | 'colosseum'
  | 'temple'
  | 'desert'
  | 'nordic'
  | 'eastern'
  | 'garden'
  | 'gothic'
  | 'volcanic'
  | 'sky'
  | 'cosmic'
  | 'cyber'
  | 'atlantis'
  | 'jungle'
  | 'mountain'
  | 'library'
  | 'museum'
  | 'crystal'
  | 'prehistoric'
  | 'worldtree';

export type ParticleKind = 'dust' | 'snow' | 'rain' | 'embers' | 'petals' | 'sparks' | 'bubbles' | 'stars' | 'leaves' | 'none';

export interface EnvironmentSpec {
  id: string;
  name: string;
  biome: EnvironmentBiome;
  tier: 'Free' | 'Earnable' | 'Premium';
  priceCoins: number;
  tagline: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  keyColor: string;
  keyIntensity: number;
  hemiSky: string;
  hemiGround: string;
  rimColor: string;
  groundColor: string;
  lightSq: string;
  darkSq: string;
  frameColor: string;
  trimColor: string;
  boardRoughness: number;
  boardMetalness: number;
  particle: ParticleKind;
  particleColor: string;
  accentPropColor: string;
}

const env = (
  id: string,
  name: string,
  biome: EnvironmentBiome,
  tier: EnvironmentSpec['tier'],
  priceCoins: number,
  tagline: string,
  skyTop: string,
  skyHorizon: string,
  fogColor: string,
  groundColor: string,
  lightSq: string,
  darkSq: string,
  frameColor: string,
  trimColor: string,
  particle: ParticleKind,
  particleColor: string,
  accentPropColor: string,
  overrides?: Partial<EnvironmentSpec>
): EnvironmentSpec => ({
  id,
  name,
  biome,
  tier,
  priceCoins,
  tagline,
  skyTop,
  skyHorizon,
  fogColor,
  fogDensity: overrides?.fogDensity ?? 0.018,
  keyColor: overrides?.keyColor ?? '#ffe6c2',
  keyIntensity: overrides?.keyIntensity ?? 2.4,
  hemiSky: overrides?.hemiSky ?? '#a4b8d6',
  hemiGround: overrides?.hemiGround ?? '#4a3d31',
  rimColor: overrides?.rimColor ?? '#c4d8f2',
  groundColor,
  lightSq,
  darkSq,
  frameColor,
  trimColor,
  boardRoughness: overrides?.boardRoughness ?? 0.36,
  boardMetalness: overrides?.boardMetalness ?? 0.08,
  particle,
  particleColor,
  accentPropColor,
});

export const ENVIRONMENTS: EnvironmentSpec[] = [
  env('royal-medieval-kingdom', 'Royal Medieval Kingdom', 'castle', 'Free', 0, 'Sunlit stone ramparts, waving heraldic banners, and carved oak.', '#1c2638', '#4d4642', '#34353d', '#2b3328', '#d9ceb8', '#4f463e', '#2f251e', '#c8a256', 'dust', '#f2dfc0', '#8c2d2d'),
  env('crusader-fortress-battlefield', 'Crusader Fortress Battlefield', 'castle', 'Earnable', 400, 'Weathered limestone battlements overlooking a breezy ridge.', '#283344', '#6b645c', '#4f4c4a', '#4a453b', '#ded5c5', '#5d554c', '#3d3630', '#a89f91', 'dust', '#e8dfc8', '#9c3a2b'),
  env('ancient-roman-colosseum', 'Ancient Roman Colosseum', 'colosseum', 'Earnable', 550, 'Arched travertine colonnades bathed in late Mediterranean sun.', '#23344d', '#87694f', '#6b5747', '#66533f', '#e6dac5', '#6e5242', '#47362b', '#c9a35d', 'dust', '#f5dbb3', '#a33d2e'),
  env('ancient-greek-temple', 'Ancient Greek Temple', 'temple', 'Earnable', 600, 'Doric marble pillars beneath an Aegean twilight sky.', '#1b3554', '#7090ad', '#486580', '#636863', '#ebe7de', '#546675', '#d9d4ca', '#c9a857', 'leaves', '#9cb893', '#d6d2c7'),
  env('egyptian-desert-kingdom', 'Egyptian Desert Kingdom', 'desert', 'Earnable', 500, 'Monumental sandstone pylons framed by golden desert dunes.', '#263954', '#ad8352', '#8f6f48', '#8c6e45', '#e3cca0', '#735330', '#543c24', '#cfa146', 'dust', '#f5d79c', '#c7a054'),
  env('pharaohs-golden-palace', "Pharaoh's Golden Palace", 'desert', 'Free', 0, 'Lapis-inlaid columns, ceremonial braziers, and carved sandstone.', '#1d2438', '#7d5b34', '#4a3a29', '#4f3d28', '#e6cfa3', '#3b3347', '#2c221a', '#dfb354', 'embers', '#ffb85c', '#2c5c8a'),
  env('viking-northern-battlefield', 'Viking Northern Battlefield', 'nordic', 'Earnable', 550, 'Runestones and timber longhall posts under crisp fjord clouds.', '#1a2738', '#4f6578', '#3c4d5e', '#364042', '#cfd4d6', '#3d4d59', '#2b241e', '#8aa3b8', 'snow', '#e8f1f8', '#5e7385'),
  env('japanese-samurai-castle', 'Japanese Samurai Castle', 'eastern', 'Earnable', 600, 'Curved timber eaves, stone lanterns, and twilight maple mist.', '#1e2436', '#5e4c52', '#3d3640', '#2d332c', '#dfd5c3', '#423632', '#261e1a', '#b8423b', 'petals', '#e8b5c2', '#b33b36'),
  env('imperial-chinese-palace', 'Imperial Chinese Palace', 'eastern', 'Premium', 850, 'Vermilion colonnades and golden curved eaves in morning haze.', '#242c3e', '#755447', '#523e38', '#473d36', '#e0d5bd', '#5c2d2a', '#3b1c1a', '#d9ae52', 'petals', '#f2cbd4', '#9e2e29'),
  env('persian-royal-garden', 'Persian Royal Garden', 'garden', 'Earnable', 650, 'Reflective turquoise pools bordered by cypress trees.', '#1b3847', '#618f96', '#3d6169', '#31473b', '#e2e6de', '#2d6366', '#214042', '#cfa450', 'leaves', '#8fbf8c', '#3c8f8a'),
  env('arabian-desert-citadel', 'Arabian Desert Citadel', 'desert', 'Earnable', 620, 'Archways and brass lanterns glowing against indigo dunes.', '#141e36', '#694e45', '#3d3133', '#5c4636', '#e0d2ba', '#3e475c', '#2c2420', '#d6aa50', 'dust', '#f5cb87', '#32786a'),
  env('celtic-forest-kingdom', 'Celtic Forest Kingdom', 'garden', 'Earnable', 500, 'Moss-draped megaliths standing in an emerald oak grove.', '#182b27', '#446152', '#30473b', '#263829', '#cfd6c5', '#3b5241', '#2c241d', '#998b5b', 'leaves', '#82b578', '#4f7a52'),
  env('gothic-castle-ruins', 'Gothic Castle Ruins', 'gothic', 'Earnable', 650, 'Pointed arches and iron sconces under a silver overcast moon.', '#11141f', '#2e3447', '#202433', '#22242b', '#c7c5c2', '#2f323d', '#1d1f26', '#7e8394', 'rain', '#9eb4d4', '#4a4e5c'),
  env('dragon-fortress', 'Dragon Fortress', 'volcanic', 'Premium', 980, 'Jagged obsidian towers ringed by embers and molten fissures.', '#1a1114', '#54261e', '#361a17', '#241b1a', '#bfa99b', '#2d2326', '#1c1517', '#d96332', 'embers', '#ff7a33', '#bf411f'),
  env('frozen-northern-citadel', 'Frozen Northern Citadel', 'nordic', 'Free', 0, 'Glacial crystalline spires catching crisp polar twilight.', '#122138', '#527fa6', '#335370', '#8fa8bf', '#dcecf7', '#456a8a', '#263d52', '#a8d6f0', 'snow', '#eef7ff', '#7cbce0'),
  env('volcanic-kingdom', 'Volcanic Kingdom', 'volcanic', 'Premium', 900, 'Basalt causeways above softly glowing magma channels.', '#1c100f', '#6b2718', '#3d1912', '#1f1918', '#bfb0a3', '#291e1e', '#171111', '#eb6c2d', 'embers', '#ff8533', '#e04f1f'),
  env('floating-sky-islands', 'Floating Sky Islands', 'sky', 'Premium', 950, 'Sun-washed stone bastions drifting across cloudbanks.', '#1e4270', '#8db6db', '#6c96bd', '#466178', '#e8ecf0', '#587899', '#384c61', '#d6b669', 'dust', '#ffffff', '#6d915c'),
  env('celestial-star-temple', 'Celestial Star Temple', 'cosmic', 'Free', 0, 'Orrery rings and gilded marble suspended among starlight.', '#080b18', '#1d284a', '#121a33', '#151b2e', '#d9d5c9', '#253154', '#161d33', '#dfb966', 'stars', '#ffe8a8', '#c8a256'),
  env('moon-surface-colony', 'Moon Surface Colony', 'cosmic', 'Earnable', 700, 'Cratered regolith horizon framed by illuminated dome struts.', '#05070d', '#151a24', '#0e121a', '#595e66', '#d8dde3', '#49505c', '#2b3038', '#7fa1c7', 'stars', '#e0ebff', '#8c95a3'),
  env('interstellar-space-station', 'Interstellar Space Station', 'cyber', 'Premium', 880, 'Observation deck rings overlooking deep orbital void.', '#060a14', '#14223b', '#0d1729', '#1e2633', '#cfd6de', '#2d3b4d', '#1b222e', '#5fa4c7', 'stars', '#c7e2ff', '#4b8cb0'),
  env('alien-planet', 'Alien Planet', 'cosmic', 'Premium', 900, 'Twin-horizon basalt spires draped in jade atmospheric mist.', '#10242e', '#2d615e', '#1e4040', '#233633', '#cce0d8', '#2a4d4c', '#182b2b', '#63c4a4', 'sparks', '#7ce8c4', '#4ca68a'),
  env('cyberpunk-neon-city', 'Cyberpunk Neon City', 'cyber', 'Premium', 920, 'Sleek architectural monoliths reflecting rain-slicked dusk light.', '#0d111f', '#262b47', '#181c30', '#161924', '#c9cfd9', '#252c3d', '#141824', '#4d9eb5', 'rain', '#7cc7de', '#3d8ea6'),
  env('futuristic-military-base', 'Futuristic Military Base', 'cyber', 'Earnable', 680, 'Brushed steel hangars and tactical perimeter floodlights.', '#18202c', '#3c4b5e', '#27313d', '#2b3138', '#cfd4d9', '#3d4752', '#232930', '#c79244', 'dust', '#d0d9e0', '#637587'),
  env('abandoned-ancient-city', 'Abandoned Ancient City', 'temple', 'Earnable', 600, 'Overgrown stone monoliths bathed in quiet amber fog.', '#212b29', '#5c6656', '#3e473d', '#3b3d33', '#cfc9b8', '#4d4d42', '#33332b', '#8f9e73', 'leaves', '#9cb585', '#69705d'),
  env('underwater-atlantis', 'Underwater Atlantis', 'atlantis', 'Premium', 960, 'Sunbeams piercing sapphire currents around sunken arches.', '#072236', '#16526e', '#0e394f', '#183d4a', '#c9e0de', '#215461', '#15343d', '#c7a45a', 'bubbles', '#a6e0f0', '#3d8c99'),
  env('sunken-temple', 'Sunken Temple', 'atlantis', 'Earnable', 720, 'Teal kelp-wrapped colonnades resting on sandy shoals.', '#0a2936', '#1d595e', '#143d42', '#29403e', '#c7d9d1', '#27524f', '#1b3634', '#9e8f59', 'bubbles', '#8fd6c9', '#396e68'),
  env('tropical-jungle-ruins', 'Tropical Jungle Ruins', 'jungle', 'Earnable', 580, 'Canopy ferns and stepped mossy sandstone beneath humid rays.', '#183324', '#48734d', '#2e4f35', '#2a3d24', '#d9d0ba', '#3f573b', '#2b3826', '#bfa14f', 'leaves', '#7dbf6b', '#4d7a42'),
  env('ancient-mayan-city', 'Ancient Mayan City', 'jungle', 'Earnable', 620, 'Stepped limestone temples rising above misty palms.', '#1d362d', '#5d7a5e', '#3c5442', '#384733', '#ded4be', '#4a5743', '#30382b', '#478f72', 'dust', '#d6e3be', '#757d62'),
  env('aztec-pyramid', 'Aztec Pyramid', 'desert', 'Premium', 800, 'Sunlit carved terraces rising beside ceremonial braziers.', '#262b42', '#8f5d3e', '#5c4136', '#4a3d31', '#e0ccb0', '#4f3a30', '#30221c', '#d9a441', 'embers', '#ffa84a', '#b57b33'),
  env('himalayan-mountain-monastery', 'Himalayan Mountain Monastery', 'mountain', 'Earnable', 650, 'High-altitude stone courtyards framed by snow peaks.', '#1c2f4a', '#7c94ad', '#4e6378', '#5c5e61', '#e3dfd5', '#525c69', '#3d332c', '#bd5a3c', 'snow', '#eef3f7', '#a84b36'),
  env('cherry-blossom-garden', 'Cherry Blossom Garden', 'garden', 'Free', 0, 'Drifting sakura petals across tranquil stone walkways.', '#293247', '#8c7480', '#5e4e59', '#394534', '#ece4db', '#5c4b4c', '#3b2b2b', '#d998a8', 'petals', '#f5c4d0', '#e0a2b2'),
  env('enchanted-forest', 'Enchanted Forest', 'garden', 'Earnable', 700, 'Ancient mossy trunks illuminated by floating firefly motes.', '#102124', '#2e524c', '#1e3835', '#1d2e23', '#cfd9c9', '#2b473a', '#1d2e24', '#8cc799', 'sparks', '#a6f0b8', '#427053'),
  env('haunted-castle', 'Haunted Castle', 'gothic', 'Earnable', 680, 'Wrought-iron spires veiled in cool silver mist.', '#10121c', '#2b3042', '#1d212e', '#1e2026', '#bfc2c9', '#2c2f3b', '#191b22', '#7d8a9e', 'dust', '#b3bed1', '#404554'),
  env('dark-academia-library', 'Dark Academia Library', 'library', 'Free', 0, 'Mahogany bookcases, brass reading lamps, and hushed warmth.', '#171312', '#362a24', '#261e1a', '#241b16', '#decfaf', '#473021', '#2b1c12', '#c8a256', 'dust', '#f2dbb0', '#593d29'),
  env('golden-imperial-palace', 'Golden Imperial Palace', 'museum', 'Premium', 1100, 'Warm travertine gallery gleaming with brushed brass colonnades.', '#241f18', '#6b583d', '#473b29', '#382f22', '#ede1c5', '#5c482c', '#382b18', '#e3ba60', 'dust', '#ffebb3', '#c8a256'),
  env('royal-chess-museum', 'Royal Chess Museum', 'museum', 'Earnable', 600, 'Exhibition pedestals lit beneath serene gallery skylights.', '#1a1d24', '#383f4d', '#282d38', '#23262e', '#e5e2dc', '#393e4a', '#20242c', '#c8a256', 'dust', '#f0ede6', '#616878'),
  env('marble-royal-hall', 'Marble Royal Hall', 'museum', 'Free', 0, 'Classic neoclassical hall with inlaid monochrome stone.', '#161a24', '#394152', '#262b38', '#26282e', '#ebe9e4', '#2a2e38', '#1a1c22', '#c8a256', 'dust', '#f0ece1', '#9e9b93'),
  env('ancient-battlefield-at-sunrise', 'Ancient Battlefield at Sunrise', 'castle', 'Earnable', 640, 'Long golden shadows stretching across weathered siege stones.', '#292942', '#b57b52', '#755645', '#4f4635', '#dfd2ba', '#59483b', '#382c22', '#d9a452', 'dust', '#ffdaa3', '#8c3d2b'),
  env('stormy-medieval-coast', 'Stormy Medieval Coast', 'nordic', 'Earnable', 650, 'Rain-swept sea cliffs framing weathered slate battlements.', '#121b26', '#334659', '#23303d', '#232c33', '#c7cdd1', '#35434f', '#212930', '#7c92a6', 'rain', '#b3cde3', '#495b6b'),
  env('desert-oasis', 'Desert Oasis', 'desert', 'Earnable', 580, 'Palm-shaded turquoise spring surrounded by warm dunes.', '#203b54', '#9e8868', '#6b6352', '#8c724c', '#e6d8bd', '#3e6e68', '#4f3d28', '#c8a256', 'dust', '#f5e2ba', '#427345'),
  env('cretaceous-prehistoric-world', 'Cretaceous Prehistoric World', 'prehistoric', 'Earnable', 700, 'Tall volcanic ferns and amber twilight horizons.', '#242c33', '#755f47', '#4f4638', '#333b29', '#d6cbb5', '#454736', '#2b2b20', '#c28c4a', 'embers', '#f2ba77', '#4d6138'),
  env('dinosaur-valley', 'Dinosaur Valley', 'prehistoric', 'Earnable', 720, 'Basalt canyons rising out of misty primordial palms.', '#1c2b29', '#5c6b54', '#3d4a3b', '#313d2e', '#d9cfb8', '#404d3b', '#292e25', '#a67b46', 'leaves', '#9cb886', '#545c43'),
  env('ancient-stonehenge', 'Ancient Stonehenge', 'castle', 'Earnable', 560, 'Trilithon sarsen ring beneath an atmospheric dawn horizon.', '#1b2636', '#5e6b78', '#3e4954', '#364531', '#cfd1cb', '#4d524c', '#333632', '#9ea69c', 'dust', '#d9e0e6', '#696e68'),
  env('crystal-cavern', 'Crystal Cavern', 'crystal', 'Premium', 920, 'Faceted mineral spires glowing inside a deep stone grotto.', '#0d101f', '#2c3154', '#1b1e36', '#1c1d2b', '#d1d9ed', '#2e3559', '#191d33', '#7d9be0', 'sparks', '#a6c4ff', '#657ec9'),
  env('floating-cloud-kingdom', 'Floating Cloud Kingdom', 'sky', 'Premium', 980, 'Pearl terraces floating above sunlit golden cumulus seas.', '#274d7a', '#adc9e6', '#86a6c9', '#9ab4cf', '#eff2f5', '#6485a8', '#d9d4c7', '#d9b55c', 'dust', '#ffffff', '#e8e4dc'),
  env('sandstone-canyon', 'Sandstone Canyon', 'desert', 'Earnable', 580, 'Stratified terracotta arches carved by wind and time.', '#29334d', '#ad6c47', '#7a523c', '#73452c', '#e6cdb0', '#6e422e', '#45281b', '#d99e57', 'dust', '#f7cf9c', '#9c5636'),
  env('golden-desert-temple', 'Golden Desert Temple', 'desert', 'Premium', 850, 'Gilded obelisks catching blazing dusk light across flat dunes.', '#1f2338', '#a37b40', '#695331', '#755c37', '#ebd6a7', '#54432a', '#362a19', '#e6ba55', 'dust', '#ffe399', '#cfa042'),
  env('snow-covered-mountain-fortress', 'Snow-covered Mountain Fortress', 'nordic', 'Earnable', 680, 'Battlements dusted with fresh alpine powder.', '#192a42', '#708da8', '#496178', '#b0bec9', '#e8eff5', '#4b6378', '#2c3b47', '#b5d4eb', 'snow', '#ffffff', '#526575'),
  env('deep-ocean-kingdom', 'Deep Ocean Kingdom', 'atlantis', 'Premium', 960, 'Abyssal coral pillars lit by cool bioluminescent currents.', '#041221', '#0e3652', '#092336', '#0e2838', '#b5d3de', '#1a3f54', '#0e2430', '#58b8bd', 'bubbles', '#7ce0e6', '#2c788a'),
  env('legendary-world-tree-arena', 'Legendary World Tree Arena', 'worldtree', 'Premium', 1200, 'Colossal golden-barked boughs arching over an ancient sanctuary.', '#122424', '#4d6b56', '#2d4537', '#263626', '#e0dac8', '#33523f', '#24362a', '#d9b562', 'sparks', '#ffe49e', '#598256'),
];

export function getEnvironment(id: string): EnvironmentSpec {
  return ENVIRONMENTS.find((e) => e.id === id) || ENVIRONMENTS[0];
}
