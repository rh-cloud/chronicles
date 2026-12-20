import React, { useMemo, useState } from 'react';
import { Search, Heart, Check, Coins, Lock, ShoppingBag } from 'lucide-react';
import { PIECE_COLLECTIONS } from '../three/catalog';
import { ENVIRONMENTS } from '../three/environments';
import { getItemShopPrice, STARTER_OWNED_IDS } from '../chess/progression';
import type { UserProfile, UserSettings } from '../types/chess';
import { PieceShowcase3D } from './PieceShowcase3D';
import { ChessBoard3D } from './ChessBoard3D';
import { ChessBoard2D } from './ChessBoard2D';

interface StoreViewProps {
  settings: UserSettings;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  profile: UserProfile;
  onBuyCosmetic: (id: string, price: number, name: string) => void;
  onToggleWishlist: (id: string) => void;
}

const BOARD_2D_THEMES: Array<{ id: UserSettings['boardColorTheme2D']; label: string; desc: string; price: number }> = [
  { id: 'walnut', label: 'Royal Walnut', desc: 'Warm hand-rubbed walnut & cream parchment squares.', price: 0 },
  { id: 'obsidian', label: 'Obsidian Slate', desc: 'Deep graphite slate paired with silver mist tiles.', price: 0 },
  { id: 'emerald', label: 'Emerald Tournament', desc: 'Classic tournament green & linen ivory.', price: 150 },
  { id: 'marble', label: 'Carrara Marble', desc: 'Polished white stone & cool slate veining.', price: 220 },
  { id: 'highcontrast', label: 'Imperial Contrast', desc: 'Crisp maximum-visibility black & pearl tiles.', price: 180 },
];

export const StoreView: React.FC<StoreViewProps> = ({
  settings,
  onUpdateSettings,
  profile,
  onBuyCosmetic,
  onToggleWishlist,
}) => {
  const [category, setCategory] = useState<'pieces' | 'environments' | 'themes2d'>(
    settings.renderMode === '2d' ? 'themes2d' : 'pieces'
  );
  const [filterMode, setFilterMode] = useState<'all' | 'owned' | 'locked' | 'saved'>('all');
  const [query, setQuery] = useState('');
  const [previewSide, setPreviewSide] = useState<'both' | 'w' | 'b'>('both');
  const [selectedPieceId, setSelectedPieceId] = useState(settings.whitePieceSetId);
  const [selectedEnvId, setSelectedEnvId] = useState(settings.environmentId);
  const [selected2DTheme, setSelected2DTheme] = useState<UserSettings['boardColorTheme2D']>(settings.boardColorTheme2D);

  const ownedSet = useMemo(
    () => new Set([...STARTER_OWNED_IDS, ...(profile.ownedCosmetics || [])]),
    [profile.ownedCosmetics]
  );

  const pieceItems = useMemo(
    () =>
      PIECE_COLLECTIONS.map((p, idx) => ({
        ...p,
        shopPrice: getItemShopPrice(p.id, p.priceCoins, idx),
        owned: ownedSet.has(p.id),
      })),
    [ownedSet]
  );

  const envItems = useMemo(
    () =>
      ENVIRONMENTS.map((e, idx) => ({
        ...e,
        shopPrice: getItemShopPrice(e.id, e.priceCoins, idx + 2),
        owned: ownedSet.has(e.id),
      })),
    [ownedSet]
  );

  const theme2DItems = useMemo(
    () =>
      BOARD_2D_THEMES.map((t) => ({
        ...t,
        idKey: `theme2d-${t.id}`,
        owned: t.price === 0 || ownedSet.has(`theme2d-${t.id}`),
      })),
    [ownedSet]
  );

  const filteredPieces = useMemo(() => {
    const q = query.toLowerCase();
    return pieceItems.filter((p) => {
      if (filterMode === 'owned' && !p.owned) return false;
      if (filterMode === 'locked' && p.owned) return false;
      if (filterMode === 'saved' && !profile.wishlist.includes(p.id)) return false;
      return !q || p.name.toLowerCase().includes(q) || p.archetype.toLowerCase().includes(q) || p.tagline.toLowerCase().includes(q);
    });
  }, [pieceItems, query, filterMode, profile.wishlist]);

  const filteredEnvs = useMemo(() => {
    const q = query.toLowerCase();
    return envItems.filter((e) => {
      if (filterMode === 'owned' && !e.owned) return false;
      if (filterMode === 'locked' && e.owned) return false;
      if (filterMode === 'saved' && !profile.wishlist.includes(e.id)) return false;
      return !q || e.name.toLowerCase().includes(q) || e.biome.toLowerCase().includes(q) || e.tagline.toLowerCase().includes(q);
    });
  }, [envItems, query, filterMode, profile.wishlist]);

  const activePiece = pieceItems.find((p) => p.id === selectedPieceId) || pieceItems[0];
  const activeEnv = envItems.find((e) => e.id === selectedEnvId) || envItems[0];
  const activeTheme2D = theme2DItems.find((t) => t.id === selected2DTheme) || theme2DItems[0];

  const canAfford = (price: number) => profile.chronicleCoins >= price;

  const currentItemId =
    category === 'pieces' ? activePiece.id : category === 'environments' ? activeEnv.id : activeTheme2D.idKey;
  const currentItemPrice =
    category === 'pieces' ? activePiece.shopPrice : category === 'environments' ? activeEnv.shopPrice : activeTheme2D.price;
  const currentItemOwned =
    category === 'pieces' ? activePiece.owned : category === 'environments' ? activeEnv.owned : activeTheme2D.owned;
  const currentItemName =
    category === 'pieces' ? activePiece.name : category === 'environments' ? activeEnv.name : activeTheme2D.label;

  return (
    <div className="flex flex-col lg:flex-row h-full overflow-y-auto lg:overflow-hidden anim-view-enter">
      {/* LEFT: Live Inspector Viewport (respects global 3D/2D switch!) */}
      <div className="flex-none lg:flex-1 flex flex-col bg-[#0a0c10] min-h-[280px] lg:min-h-0 overflow-hidden relative">
        <div className="flex-1 relative flex items-center justify-center p-3 sm:p-4 lg:p-6 min-h-[240px]">
          {settings.renderMode === '3d' && category !== 'themes2d' ? (
            category === 'pieces' ? (
              <PieceShowcase3D collectionId={activePiece.id} side={previewSide} className="w-full h-full" />
            ) : (
              <ChessBoard3D
                fen="rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1"
                orientation="w"
                selectedSquare={null}
                legalTargets={[]}
                lastMove={{ from: 'e2', to: 'e4' }}
                onSquareClick={() => {}}
                whitePieceSetId={settings.whitePieceSetId}
                blackPieceSetId={settings.blackPieceSetId}
                environmentId={activeEnv.id}
                cameraPreset="cinematic"
                animationIntensity="cinematic"
                graphicsQuality={settings.graphicsQuality}
                showLegalMoves={false}
                showLastMove
                showCoordinates
                ambientEffects
                brightness={settings.brightness}
                pieceScale={1}
                reducedMotion={settings.reducedMotion}
                autoOrbitPreview
                interactive={false}
                className="w-full h-full"
              />
            )
          ) : (
            <div className="flex flex-col items-center gap-3 w-full max-w-[460px]">
              <ChessBoard2D
                fen="r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4"
                orientation="w"
                selectedSquare={null}
                legalTargets={[]}
                lastMove={{ from: 'f1', to: 'c4' }}
                onSquareClick={() => {}}
                showLegalMoves={false}
                showLastMove
                showCoordinates
                theme={category === 'themes2d' ? activeTheme2D.id : settings.boardColorTheme2D}
                reducedMotion={settings.reducedMotion}
              />
              {settings.renderMode === '2d' && category !== 'themes2d' && (
                <div className="text-[11px] text-[#989eab]">
                  Viewing in 2D mode · Switch to 3D on Home to inspect sculptural 3D shaders.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Inspection & Purchase Bar */}
        <div className="p-4 lg:p-5 bg-[#11141c] border-t border-[#ede9df]/10 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs text-[#c8a256] flex items-center gap-2 font-mono-num">
              <span>
                {category === 'pieces'
                  ? `${activePiece.archetype} · ${activePiece.crownStyle}`
                  : category === 'environments'
                    ? `${activeEnv.biome} · ${activeEnv.particle}`
                    : '2D Board Theme'}
              </span>
              <span aria-hidden="true">·</span>
              {currentItemOwned ? (
                <span className="text-[#6ed4a2]">Owned</span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[#f0cf7d]">
                  <Coins className="w-3.5 h-3.5" />
                  {currentItemPrice} Gold
                </span>
              )}
            </div>
            <div className="font-display text-xl text-[#ede9df] truncate">{currentItemName}</div>
            <p className="text-xs text-[#989eab] mt-0.5 max-w-xl">
              {category === 'pieces'
                ? activePiece.tagline
                : category === 'environments'
                  ? activeEnv.tagline
                  : activeTheme2D.desc}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {category === 'pieces' && settings.renderMode === '3d' && (
              <div className="flex rounded-lg bg-[#1a1e2a] p-0.5">
                {(['both', 'w', 'b'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setPreviewSide(s)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md capitalize cursor-pointer transition-colors ${
                      previewSide === s ? 'bg-[#c8a256] text-[#111318]' : 'text-[#989eab] hover:text-[#ede9df]'
                    }`}
                  >
                    {s === 'both' ? 'Both' : s === 'w' ? 'White' : 'Black'}
                  </button>
                ))}
              </div>
            )}

            {!currentItemOwned ? (
              <button
                type="button"
                disabled={!canAfford(currentItemPrice)}
                onClick={() => onBuyCosmetic(currentItemId, currentItemPrice, currentItemName)}
                className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors ${
                  canAfford(currentItemPrice)
                    ? 'bg-[#c8a256] hover:bg-[#e0bb68] text-[#111318] cursor-pointer'
                    : 'bg-[#1f2432] text-[#7a8294] border border-[#ede9df]/10 cursor-not-allowed'
                }`}
              >
                <Coins className="w-4 h-4" />
                <span>
                  {canAfford(currentItemPrice)
                    ? `Buy · ${currentItemPrice} Gold`
                    : `Need ${currentItemPrice - profile.chronicleCoins} more Gold`}
                </span>
              </button>
            ) : category === 'pieces' ? (
              <>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ whitePieceSetId: activePiece.id })}
                  className="px-3.5 py-2 rounded-lg bg-[#ede9df] hover:bg-white text-[#111318] text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  {settings.whitePieceSetId === activePiece.id && <Check className="w-3.5 h-3.5" />}
                  <span>Equip White</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ blackPieceSetId: activePiece.id })}
                  className="px-3.5 py-2 rounded-lg bg-[#242938] hover:bg-[#2f3548] text-[#ede9df] text-xs font-semibold border border-[#c8a256]/40 flex items-center gap-1 cursor-pointer transition-colors"
                >
                  {settings.blackPieceSetId === activePiece.id && <Check className="w-3.5 h-3.5" />}
                  <span>Equip Black</span>
                </button>
              </>
            ) : category === 'environments' ? (
              <button
                type="button"
                onClick={() => onUpdateSettings({ environmentId: activeEnv.id })}
                className="px-4 py-2 rounded-lg bg-[#c8a256] hover:bg-[#dbb669] text-[#111318] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {settings.environmentId === activeEnv.id && <Check className="w-3.5 h-3.5" />}
                <span>{settings.environmentId === activeEnv.id ? 'Equipped Realm' : 'Equip Environment'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onUpdateSettings({ boardColorTheme2D: activeTheme2D.id })}
                className="px-4 py-2 rounded-lg bg-[#c8a256] hover:bg-[#dbb669] text-[#111318] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {settings.boardColorTheme2D === activeTheme2D.id && <Check className="w-3.5 h-3.5" />}
                <span>{settings.boardColorTheme2D === activeTheme2D.id ? 'Equipped Theme' : 'Equip 2D Theme'}</span>
              </button>
            )}

            {category !== 'themes2d' && (
              <button
                type="button"
                onClick={() => onToggleWishlist(currentItemId)}
                title="Favorite"
                className="p-2 rounded-lg bg-[#1c202c] border border-[#ede9df]/12 text-[#ede9df] cursor-pointer hover:border-[#c8a256]/50 transition-colors"
              >
                <Heart
                  className={`w-4 h-4 ${profile.wishlist.includes(currentItemId) ? 'fill-[#e06c5b] text-[#e06c5b]' : ''}`}
                />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT: Gold Coin Shop Browser */}
      <aside className="w-full lg:w-[378px] shrink-0 bg-[#12151e] border-t lg:border-t-0 lg:border-l border-[#ede9df]/10 flex flex-col max-h-[420px] lg:max-h-full overflow-hidden">
        <div className="p-4 border-b border-[#ede9df]/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg text-[#ede9df] flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-[#c8a256]" />
              <span>Gold Coin Shop</span>
            </h2>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1e1b14] border border-[#c8a256]/40 text-xs font-mono-num font-bold text-[#f0cf7d]">
              <Coins className="w-3.5 h-3.5" />
              {profile.chronicleCoins}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#1a1e2a]">
            <button
              type="button"
              onClick={() => setCategory('pieces')}
              className={`py-1.5 text-[11px] font-semibold rounded-md cursor-pointer transition-colors ${
                category === 'pieces' ? 'bg-[#c8a256] text-[#111318]' : 'text-[#989eab] hover:text-[#ede9df]'
              }`}
            >
              50 Sets
            </button>
            <button
              type="button"
              onClick={() => setCategory('environments')}
              className={`py-1.5 text-[11px] font-semibold rounded-md cursor-pointer transition-colors ${
                category === 'environments' ? 'bg-[#c8a256] text-[#111318]' : 'text-[#989eab] hover:text-[#ede9df]'
              }`}
            >
              50 Realms
            </button>
            <button
              type="button"
              onClick={() => setCategory('themes2d')}
              className={`py-1.5 text-[11px] font-semibold rounded-md cursor-pointer transition-colors ${
                category === 'themes2d' ? 'bg-[#c8a256] text-[#111318]' : 'text-[#989eab] hover:text-[#ede9df]'
              }`}
            >
              2D Boards
            </button>
          </div>

          {category !== 'themes2d' && (
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#787f8f] absolute left-2.5 top-2.5" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search shop…"
                  className="w-full bg-[#1a1e2a] border border-[#ede9df]/12 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-[#ede9df] focus:outline-none focus:border-[#c8a256]"
                />
              </div>
              <select
                value={filterMode}
                onChange={(e) => setFilterMode(e.target.value as typeof filterMode)}
                className="bg-[#1a1e2a] border border-[#ede9df]/12 rounded-lg px-2 py-1.5 text-xs text-[#ede9df]"
              >
                <option value="all">All</option>
                <option value="owned">Owned</option>
                <option value="locked">Unowned</option>
                <option value="saved">Saved</option>
              </select>
            </div>
          )}

          <p className="text-[11px] text-[#8f96a6]">
            Earn Gold Coins exclusively by playing — defeat ranked bots, conquer 100 levels, climb Endless Ascent, and claim daily quests.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {category === 'pieces' &&
            filteredPieces.map((p) => {
              const selected = p.id === activePiece.id;
              const equippedW = settings.whitePieceSetId === p.id;
              const equippedB = settings.blackPieceSetId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPieceId(p.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-all cursor-pointer flex items-center gap-3 ${
                    selected ? 'bg-[#1c2230] border-[#c8a256]' : 'bg-[#161923] border-[#ede9df]/8 hover:border-[#ede9df]/25'
                  }`}
                >
                  <div className="flex -space-x-2 shrink-0">
                    <span className="w-6 h-6 rounded-full border border-black/40" style={{ backgroundColor: p.white.primary }} />
                    <span className="w-6 h-6 rounded-full border border-[#c8a256]/40" style={{ backgroundColor: p.black.primary }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[#ede9df] truncate flex items-center gap-1.5">
                      {!p.owned && <Lock className="w-3 h-3 text-[#c8a256] shrink-0" />}
                      <span className="truncate">{p.name}</span>
                    </div>
                    <div className="text-[11px] text-[#8f96a6] truncate">{p.archetype} · {p.crownStyle}</div>
                  </div>
                  <span className={`text-[11px] font-mono-num shrink-0 font-semibold ${p.owned ? 'text-[#6ed4a2]' : 'text-[#f0cf7d]'}`}>
                    {equippedW && equippedB ? 'W & B' : equippedW ? 'White' : equippedB ? 'Black' : p.owned ? 'Owned' : `${p.shopPrice}g`}
                  </span>
                </button>
              );
            })}

          {category === 'environments' &&
            filteredEnvs.map((e) => {
              const selected = e.id === activeEnv.id;
              const equipped = settings.environmentId === e.id;
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => setSelectedEnvId(e.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-all cursor-pointer flex items-center gap-3 ${
                    selected ? 'bg-[#1c2230] border-[#c8a256]' : 'bg-[#161923] border-[#ede9df]/8 hover:border-[#ede9df]/25'
                  }`}
                >
                  <div
                    className="w-9 h-9 rounded-md shrink-0 border border-[#ede9df]/15"
                    style={{ background: `linear-gradient(135deg, ${e.skyTop} 0%, ${e.lightSq} 65%, ${e.darkSq} 100%)` }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[#ede9df] truncate flex items-center gap-1.5">
                      {!e.owned && <Lock className="w-3 h-3 text-[#c8a256] shrink-0" />}
                      <span className="truncate">{e.name}</span>
                    </div>
                    <div className="text-[11px] text-[#8f96a6] truncate">{e.biome} · {e.particle}</div>
                  </div>
                  <span className={`text-[11px] font-mono-num shrink-0 font-semibold ${e.owned ? 'text-[#6ed4a2]' : 'text-[#f0cf7d]'}`}>
                    {equipped ? 'Active' : e.owned ? 'Owned' : `${e.shopPrice}g`}
                  </span>
                </button>
              );
            })}

          {category === 'themes2d' &&
            theme2DItems.map((t) => {
              const selected = t.id === activeTheme2D.id;
              const equipped = settings.boardColorTheme2D === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelected2DTheme(t.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-all cursor-pointer flex items-center gap-3 ${
                    selected ? 'bg-[#1c2230] border-[#c8a256]' : 'bg-[#161923] border-[#ede9df]/8 hover:border-[#ede9df]/25'
                  }`}
                >
                  <div className="w-9 h-9 rounded-md shrink-0 border border-[#ede9df]/15 grid grid-cols-2 grid-rows-2 overflow-hidden">
                    <div className={t.id === 'emerald' ? 'bg-[#dde4ce]' : t.id === 'marble' ? 'bg-[#f6f4ef]' : t.id === 'obsidian' ? 'bg-[#c2cad6]' : t.id === 'highcontrast' ? 'bg-white' : 'bg-[#e1cda7]'} />
                    <div className={t.id === 'emerald' ? 'bg-[#42694d]' : t.id === 'marble' ? 'bg-[#5c626d]' : t.id === 'obsidian' ? 'bg-[#2f3647]' : t.id === 'highcontrast' ? 'bg-[#181e2a]' : 'bg-[#7c5534]'} />
                    <div className={t.id === 'emerald' ? 'bg-[#42694d]' : t.id === 'marble' ? 'bg-[#5c626d]' : t.id === 'obsidian' ? 'bg-[#2f3647]' : t.id === 'highcontrast' ? 'bg-[#181e2a]' : 'bg-[#7c5534]'} />
                    <div className={t.id === 'emerald' ? 'bg-[#dde4ce]' : t.id === 'marble' ? 'bg-[#f6f4ef]' : t.id === 'obsidian' ? 'bg-[#c2cad6]' : t.id === 'highcontrast' ? 'bg-white' : 'bg-[#e1cda7]'} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[#ede9df] truncate flex items-center gap-1.5">
                      {!t.owned && <Lock className="w-3 h-3 text-[#c8a256] shrink-0" />}
                      <span className="truncate">{t.label}</span>
                    </div>
                    <div className="text-[11px] text-[#8f96a6] truncate">{t.desc}</div>
                  </div>
                  <span className={`text-[11px] font-mono-num shrink-0 font-semibold ${t.owned ? 'text-[#6ed4a2]' : 'text-[#f0cf7d]'}`}>
                    {equipped ? 'Active' : t.owned ? 'Owned' : `${t.price}g`}
                  </span>
                </button>
              );
            })}
        </div>
      </aside>
    </div>
  );
};
