import React, { useRef, useState } from 'react';
import {
  Sparkles,
  Crown,
  Flame,
  Upload,
  CheckCircle2,
  Swords,
  Coins,
  Lock,
} from 'lucide-react';
import type { AvatarFrame, GameSummary, UserProfile, UserSettings } from '../types/chess';
import { BOTS } from '../chess/bots';
import {
  AVATAR_FRAMES,
  AVATAR_PRESETS,
  computeLevelState,
  ensureProfileProgression,
} from '../chess/progression';
import { getNextRankTier, getRankProgressPercent, getRankTier, isBotUnlocked } from '../chess/ranking';
import { AvatarBadge } from './AvatarBadge';

// =========================================================================
// PROFILE, RANK PROGRESS, QUESTS, 50-BOT LADDER, AVATAR GALLERY & ARCHIVE
// =========================================================================
export const ProfileView: React.FC<{
  profile: UserProfile;
  settings: UserSettings;
  games: GameSummary[];
  initialSubTab?: 'overview' | 'quests' | 'avatar' | 'archive' | 'settings';
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  onAnalyzeGame: (game: GameSummary) => void;
  onClaimQuest: (questId: string) => void;
  onUpdateAvatar: (patch: { avatarUrl: string; avatarPresetId: string; avatarFrame: AvatarFrame }) => void;
  onChallengeBot?: (botId: string) => void;
}> = ({
  profile,
  settings,
  games,
  initialSubTab = 'overview',
  onUpdateSettings,
  onAnalyzeGame,
  onClaimQuest,
  onUpdateAvatar,
  onChallengeBot,
}) => {
  const safeProfile = ensureProfileProgression(profile);
  const levelInfo = computeLevelState(safeProfile.xp);
  const rankTier = getRankTier(safeProfile.ratings.rapid);
  const nextRank = getNextRankTier(safeProfile.ratings.rapid);
  const rankPct = getRankProgressPercent(safeProfile.ratings.rapid);

  const [subTab, setSubTab] = useState<'overview' | 'quests' | 'avatar' | 'archive' | 'settings'>(initialSubTab);
  const [uploadStatus, setUploadStatus] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const defeatedCount = BOTS.filter((b) => (safeProfile.defeatedBots[b.id] || 0) > 0).length;
  const claimableCount = safeProfile.dailyQuests.filter((q) => q.progress >= q.target && !q.claimed).length;

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setUploadStatus('Please choose an image file (JPG, PNG, or WebP).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 192;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setUploadStatus('Could not process image in this browser.');
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        if (dataUrl.length > 200_000) {
          setUploadStatus('Image is too large after compression. Try another photo.');
          return;
        }
        onUpdateAvatar({
          avatarUrl: dataUrl,
          avatarPresetId: 'custom',
          avatarFrame: safeProfile.avatarFrame,
        });
        setUploadStatus('Profile picture updated from gallery!');
      };
      img.onerror = () => setUploadStatus('Unable to read that image file.');
      img.src = String(reader.result || '');
    };
    reader.onerror = () => setUploadStatus('Unable to load that file.');
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="h-full overflow-y-auto p-5 lg:p-9 anim-view-enter">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="border-b border-[#ede9df]/10 pb-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setSubTab('avatar')}
                className="cursor-pointer transition-transform hover:scale-105"
                title="Upload photo from gallery or customize avatar"
              >
                <AvatarBadge
                  src={safeProfile.avatarUrl}
                  name={safeProfile.username}
                  frame={safeProfile.avatarFrame}
                  size="lg"
                />
              </button>
              <div>
                <h2 className="font-display text-3xl text-[#ede9df]">{safeProfile.username}</h2>
                <div className="text-xs text-[#a5abb8] mt-1 font-mono-num flex flex-wrap items-center gap-2">
                  <span style={{ color: rankTier.color }} className="font-bold">
                    {rankTier.glyph} {rankTier.name} ({safeProfile.ratings.rapid} Elo)
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#f0cf7d]">
                    <Coins className="w-3.5 h-3.5" />
                    {safeProfile.chronicleCoins} Gold
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-[#ede9df]">
                    <Flame className="w-3.5 h-3.5 text-[#e87846]" />
                    {safeProfile.currentStreak}d
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{safeProfile.wins}W / {safeProfile.losses}L / {safeProfile.draws}D</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap p-1 rounded-lg bg-[#161923] gap-0.5">
              {([
                { id: 'overview', label: 'Overview' },
                { id: 'quests', label: claimableCount > 0 ? `Quests (${claimableCount})` : 'Quests & Ranks' },
                { id: 'avatar', label: 'Profile Photo' },
                { id: 'archive', label: 'Archive' },
                { id: 'settings', label: 'Settings' },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                    subTab === t.id ? 'bg-[#c8a256] text-[#111318]' : 'text-[#989eab] hover:text-[#ede9df]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono-num text-[#989eab]">
                <span>Rank Progress: {rankTier.name}</span>
                <span style={{ color: rankTier.color }}>
                  {nextRank ? `${safeProfile.ratings.rapid} / ${nextRank.minRating} Elo (${nextRank.name})` : 'Apex Grandmaster'}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#1a1e2a] overflow-hidden">
                <div
                  className="h-full rounded-full transition-transform duration-300 origin-left"
                  style={{ backgroundColor: rankTier.color, transform: `scaleX(${Math.max(0.02, rankPct / 100)})` }}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-mono-num text-[#989eab]">
                <span>XP Level {levelInfo.level} ({levelInfo.title})</span>
                <span className="text-[#c8a256]">{levelInfo.currentLevelXp} / {levelInfo.nextLevelXp} XP</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#1a1e2a] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#c8a256] to-[#f0cf7d] transition-transform duration-300 origin-left"
                  style={{ transform: `scaleX(${Math.max(0.02, levelInfo.percent / 100)})` }}
                />
              </div>
            </div>
          </div>
        </div>

        {subTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Ranked Elo', val: safeProfile.ratings.rapid },
                { label: 'Gold Coins', val: safeProfile.chronicleCoins },
                { label: 'Bots Crowned', val: `${defeatedCount}/50` },
                { label: 'Campaign Level', val: `${Math.min(100, safeProfile.campaignLevelReached || 1)}/100` },
              ].map((stat) => (
                <div key={stat.label} className="p-4 rounded-xl bg-[#141720] border border-[#ede9df]/10">
                  <div className="text-xs text-[#989eab]">{stat.label}</div>
                  <div className="font-mono-num text-2xl font-bold text-[#ede9df] mt-1">{stat.val}</div>
                </div>
              ))}
            </div>

            <div className="p-5 rounded-xl bg-[#141720] border border-[#ede9df]/10 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-[#ede9df]">Rank Progression: {rankTier.name}</div>
                <p className="text-xs text-[#989eab] max-w-xl">{rankTier.description}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSubTab('quests')}
                  className="px-4 py-2 rounded-lg bg-[#c8a256] hover:bg-[#dbb669] text-[#111318] text-xs font-semibold cursor-pointer"
                >
                  Quests & 50-Bot Ladder
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('avatar')}
                  className="px-4 py-2 rounded-lg bg-[#1d2230] hover:bg-[#272e40] text-[#ede9df] text-xs font-medium cursor-pointer flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Photo from Gallery</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {subTab === 'quests' && (
          <div className="space-y-8">
            <div className="space-y-3">
              <div className="flex items-end justify-between">
                <h3 className="font-display text-xl text-[#ede9df]">Daily Quests</h3>
                <span className="text-xs text-[#989eab] font-mono-num">Earns XP + Gold Coins</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {safeProfile.dailyQuests.map((q) => {
                  const done = q.progress >= q.target;
                  const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
                  return (
                    <div
                      key={q.id}
                      className={`p-5 rounded-xl border flex flex-col justify-between gap-4 ${
                        q.claimed
                          ? 'bg-[#12151d] border-[#57b887]/35'
                          : done
                            ? 'bg-[#1b202e] border-[#c8a256]'
                            : 'bg-[#141720] border-[#ede9df]/10'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-xs font-mono-num">
                          <span className="text-[#f0cf7d]">+{q.coinReward}g · +{q.xpReward} XP</span>
                          <span className="text-[#989eab]">{q.progress} / {q.target}</span>
                        </div>
                        <div className="text-sm font-semibold text-[#ede9df]">{q.title}</div>
                        <div className="h-1.5 w-full rounded-full bg-[#0e1118] overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-transform duration-300 origin-left ${done ? 'bg-[#57b887]' : 'bg-[#c8a256]'}`}
                            style={{ transform: `scaleX(${Math.max(0.02, pct / 100)})` }}
                          />
                        </div>
                      </div>
                      {q.claimed ? (
                        <div className="flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-[#6ed4a2]">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Claimed</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!done}
                          onClick={() => onClaimQuest(q.id)}
                          className={`w-full py-2 rounded-lg text-xs font-semibold ${
                            done ? 'bg-[#c8a256] hover:bg-[#dbb669] text-[#111318] cursor-pointer' : 'bg-[#1a1f2c] text-[#6d7485] cursor-not-allowed'
                          }`}
                        >
                          {done ? 'Claim Reward' : 'In Progress'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-end justify-between">
                <h3 className="font-display text-xl text-[#ede9df]">50-Bot Ranked Ladder</h3>
                <span className="text-xs text-[#989eab] font-mono-num">{defeatedCount} / 50 crowned</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 max-h-[520px] overflow-y-auto pr-1">
                {BOTS.map((bot) => {
                  const wins = safeProfile.defeatedBots[bot.id] || 0;
                  const unlocked = isBotUnlocked(bot, safeProfile);
                  return (
                    <div
                      key={bot.id}
                      className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 ${
                        !unlocked
                          ? 'bg-[#0f1219] border-[#ede9df]/6 opacity-60'
                          : wins > 0
                            ? 'bg-[#181d29] border-[#c8a256]/45'
                            : 'bg-[#141720] border-[#ede9df]/10'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <AvatarBadge
                          src={bot.avatarUrl}
                          name={bot.name}
                          glyph={bot.emblemGlyph}
                          accentColor={bot.accentColor}
                          frame={wins > 0 ? 'gold' : 'none'}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#ede9df] truncate flex items-center gap-1">
                            {!unlocked && <Lock className="w-3 h-3 shrink-0" />}
                            {wins > 0 && <Crown className="w-3 h-3 text-[#f0cf7d] shrink-0" />}
                            <span className="truncate">#{bot.rankNumber} {bot.name}</span>
                          </div>
                          <div className="text-[11px] font-mono-num" style={{ color: bot.tierColor }}>
                            {bot.rating} · {bot.openingName}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onChallengeBot?.(bot.id)}
                        className={`w-full py-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 ${
                          unlocked
                            ? 'bg-[#202636] hover:bg-[#c8a256] text-[#ede9df] hover:text-[#111318] cursor-pointer'
                            : 'bg-[#151822] text-[#6d7485] cursor-not-allowed'
                        }`}
                      >
                        <Swords className="w-3 h-3" />
                        <span>{!unlocked ? 'Locked' : wins > 0 ? `Rematch (${wins}★)` : `Challenge (+${bot.coinReward}g)`}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {subTab === 'avatar' && (
          <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-6">
            <div className="p-6 rounded-xl bg-[#141720] border border-[#ede9df]/10 flex flex-col items-center text-center gap-4 h-fit">
              <AvatarBadge
                src={safeProfile.avatarUrl}
                name={safeProfile.username}
                frame={safeProfile.avatarFrame}
                size="xl"
              />
              <div>
                <div className="font-display text-xl text-[#ede9df]">{safeProfile.username}</div>
                <div className="text-xs font-mono-num mt-0.5" style={{ color: rankTier.color }}>
                  {rankTier.glyph} {rankTier.name} · {safeProfile.ratings.rapid} Elo
                </div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-3 rounded-xl bg-[#c8a256] hover:bg-[#e3be6c] text-[#111318] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Choose Photo from Gallery</span>
              </button>
              <p className="text-[11px] text-[#8f96a6] leading-relaxed">
                Select any photo from your device gallery. It is cropped square and saved directly in your browser.
              </p>
              {uploadStatus && <div className="text-xs text-[#c8a256]">{uploadStatus}</div>}
            </div>

            <div className="space-y-6">
              <div className="p-5 rounded-xl bg-[#141720] border border-[#ede9df]/10 space-y-3">
                <h3 className="text-sm font-semibold text-[#ede9df]">Portrait Frame</h3>
                <div className="flex flex-wrap gap-3">
                  {AVATAR_FRAMES.map((frame) => {
                    const active = safeProfile.avatarFrame === frame.id;
                    return (
                      <button
                        key={frame.id}
                        type="button"
                        onClick={() =>
                          onUpdateAvatar({
                            avatarUrl: safeProfile.avatarUrl,
                            avatarPresetId: safeProfile.avatarPresetId,
                            avatarFrame: frame.id,
                          })
                        }
                        className={`px-3.5 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 cursor-pointer ${
                          active ? 'bg-[#1f2433] border-[#c8a256] text-[#ede9df]' : 'bg-[#10131a] border-[#ede9df]/10 text-[#989eab] hover:text-[#ede9df]'
                        }`}
                      >
                        <AvatarBadge src={safeProfile.avatarUrl} name={safeProfile.username} frame={frame.id} size="xs" />
                        <span>{frame.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-5 rounded-xl bg-[#141720] border border-[#ede9df]/10 space-y-3">
                <h3 className="text-sm font-semibold text-[#ede9df]">Illustrated Portraits & Crests</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {AVATAR_PRESETS.map((preset) => {
                    const selected =
                      safeProfile.avatarPresetId === preset.id ||
                      (Boolean(preset.url) && safeProfile.avatarUrl === preset.url);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          onUpdateAvatar({
                            avatarUrl: preset.url || '',
                            avatarPresetId: preset.id,
                            avatarFrame: safeProfile.avatarFrame,
                          });
                          setUploadStatus(`Equipped ${preset.label}.`);
                        }}
                        className={`p-3 rounded-xl border flex items-center gap-3 text-left cursor-pointer ${
                          selected ? 'bg-[#1e2332] border-[#c8a256]' : 'bg-[#10131a] border-[#ede9df]/10 hover:border-[#ede9df]/25'
                        }`}
                      >
                        <AvatarBadge
                          src={preset.url}
                          name={preset.label}
                          glyph={preset.glyph}
                          accentColor={preset.accent}
                          frame={selected ? safeProfile.avatarFrame : 'none'}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#ede9df] truncate">{preset.label}</div>
                          <div className="text-[11px] text-[#8f96a6]">{selected ? 'Equipped' : preset.url ? 'Portrait' : 'Crest'}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {subTab === 'archive' && (
          <div className="rounded-xl bg-[#141720] border border-[#ede9df]/10 overflow-hidden">
            {games.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#8f96a6]">
                No completed games recorded yet. Finish a match to analyze it here.
              </div>
            ) : (
              <div className="divide-y divide-[#ede9df]/8">
                {games.map((g) => (
                  <div key={g.id} className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[#1a1e2a]">
                    <div>
                      <div className="text-sm font-semibold text-[#ede9df]">
                        {g.whiteName} vs {g.blackName}
                      </div>
                      <div className="text-xs text-[#989eab] font-mono-num">
                        {g.result} · {g.opening} ({g.eco}) · {g.timeControl}
                        {typeof g.eloDelta === 'number' && ` · ${g.eloDelta >= 0 ? `+${g.eloDelta}` : g.eloDelta} Elo`}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAnalyzeGame(g)}
                      className="px-3 py-1.5 rounded-lg bg-[#c8a256] text-[#111318] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Analyze</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {subTab === 'settings' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="p-5 rounded-xl bg-[#141720] border border-[#ede9df]/10 space-y-4">
              <h3 className="text-sm font-semibold text-[#ede9df]">Board & Graphics</h3>
              <label className="flex items-center justify-between text-xs text-[#c7cbd6]">
                <span>Global View Mode</span>
                <select
                  value={settings.renderMode}
                  onChange={(e) => onUpdateSettings({ renderMode: e.target.value as '3d' | '2d' })}
                  className="bg-[#1b202e] border border-[#ede9df]/12 rounded px-2 py-1 text-xs text-[#ede9df]"
                >
                  <option value="3d">3D WebGL Everywhere</option>
                  <option value="2d">2D Classic Everywhere</option>
                </select>
              </label>
              <label className="flex items-center justify-between text-xs text-[#c7cbd6]">
                <span>Animation Style</span>
                <select
                  value={settings.animationIntensity}
                  onChange={(e) => onUpdateSettings({ animationIntensity: e.target.value as UserSettings['animationIntensity'] })}
                  className="bg-[#1b202e] border border-[#ede9df]/12 rounded px-2 py-1 text-xs text-[#ede9df]"
                >
                  <option value="competitive">Competitive (Fast)</option>
                  <option value="classic">Classic</option>
                  <option value="cinematic">Cinematic</option>
                  <option value="spectator">Spectator</option>
                </select>
              </label>
              <label className="flex items-center justify-between text-xs text-[#c7cbd6]">
                <span>Ambient World Effects</span>
                <input
                  type="checkbox"
                  checked={settings.ambientEffects}
                  onChange={(e) => onUpdateSettings({ ambientEffects: e.target.checked })}
                  className="accent-[#c8a256]"
                />
              </label>
            </div>

            <div className="p-5 rounded-xl bg-[#141720] border border-[#ede9df]/10 space-y-4">
              <h3 className="text-sm font-semibold text-[#ede9df]">Gameplay, Audio & Accessibility</h3>
              <label className="flex items-center justify-between text-xs text-[#c7cbd6]">
                <span>Sound Effects</span>
                <input
                  type="checkbox"
                  checked={settings.soundEnabled}
                  onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
                  className="accent-[#c8a256]"
                />
              </label>
              <label className="flex items-center justify-between text-xs text-[#c7cbd6]">
                <span>Show Legal Move Highlights</span>
                <input
                  type="checkbox"
                  checked={settings.showLegalMoves}
                  onChange={(e) => onUpdateSettings({ showLegalMoves: e.target.checked })}
                  className="accent-[#c8a256]"
                />
              </label>
              <label className="flex items-center justify-between text-xs text-[#c7cbd6]">
                <span>Auto-Queen Promotions</span>
                <input
                  type="checkbox"
                  checked={settings.autoQueen}
                  onChange={(e) => onUpdateSettings({ autoQueen: e.target.checked })}
                  className="accent-[#c8a256]"
                />
              </label>
              <label className="flex items-center justify-between text-xs text-[#c7cbd6]">
                <span>Reduced Motion</span>
                <input
                  type="checkbox"
                  checked={settings.reducedMotion}
                  onChange={(e) => onUpdateSettings({ reducedMotion: e.target.checked })}
                  className="accent-[#c8a256]"
                />
              </label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
