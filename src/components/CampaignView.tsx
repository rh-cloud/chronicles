import React, { useState } from 'react';
import {
  Crown,
  Infinity as InfinityIcon,
  Lock,
  Star,
  Coins,
  Clock,
  Flame,
  Swords,
} from 'lucide-react';
import type { CampaignLevel, UserProfile } from '../types/chess';
import { CAMPAIGN_LEVELS, CAMPAIGN_REALMS, buildEndlessLevel } from '../chess/campaign';
import { getBotById } from '../chess/bots';
import { TIME_CONTROLS } from '../types/chess';
import { AvatarBadge } from './AvatarBadge';

interface CampaignViewProps {
  profile: UserProfile;
  onStartLevel: (level: CampaignLevel, isEndless: boolean) => void;
}

export const CampaignView: React.FC<CampaignViewProps> = ({ profile, onStartLevel }) => {
  const reached = Math.max(1, profile.campaignLevelReached || 1);
  const initialRealm = Math.min(9, Math.floor((Math.min(reached, 100) - 1) / 10));
  const [selectedRealm, setSelectedRealm] = useState(initialRealm);

  const realmLevels = CAMPAIGN_LEVELS.filter((l) => l.realmIndex === selectedRealm);
  const totalStars = Object.values(profile.campaignStars || {}).reduce((acc, s) => acc + s, 0);
  const endlessFloor = Math.max(1, profile.endlessFloor || 1);
  const nextEndless = buildEndlessLevel(endlessFloor);
  const endlessBot = getBotById(nextEndless.botId);
  const endlessClock = TIME_CONTROLS.find((t) => t.id === nextEndless.timeControlId)?.label || '3+2 Blitz';

  return (
    <div className="h-full overflow-y-auto p-5 lg:p-9 anim-view-enter">
      <div className="max-w-6xl mx-auto space-y-7">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#ede9df]/10 pb-5">
          <div>
            <h2 className="font-display text-3xl text-[#ede9df]">100-Level Campaign & Endless Ascent</h2>
            <p className="text-sm text-[#989eab] mt-1">
              Conquer 10 realms of escalating time-bound matches to earn Gold Coins, XP, stars, and unlock Endless Ascent.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-mono-num">
            <span className="inline-flex items-center gap-1.5 text-[#f0cf7d]">
              <Star className="w-4 h-4 fill-[#f0cf7d]" />
              {totalStars} / 300 Stars
            </span>
            <span aria-hidden="true" className="text-[#4a5163]">·</span>
            <span className="text-[#ede9df]">Level {Math.min(100, reached)} / 100</span>
            <span aria-hidden="true" className="text-[#4a5163]">·</span>
            <span className="inline-flex items-center gap-1 text-[#c8a256]">
              <Coins className="w-4 h-4" />
              {profile.chronicleCoins}
            </span>
          </div>
        </div>

        {/* Endless Ascent Hero Banner */}
        <div className="p-5 lg:p-6 rounded-2xl bg-gradient-to-r from-[#1d192b] via-[#171b29] to-[#1e1a13] border border-[#c8a256]/40 flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-xl bg-[#c8a256]/15 border border-[#c8a256]/50 flex items-center justify-center shrink-0">
              <InfinityIcon className="w-7 h-7 text-[#f0cf7d]" />
            </div>
            <div className="min-w-0">
              <div className="text-xs text-[#f0cf7d] font-mono-num flex flex-wrap items-center gap-2">
                <span>ENDLESS ASCENT</span>
                <span aria-hidden="true">·</span>
                <span>Floor {endlessFloor}</span>
                <span aria-hidden="true">·</span>
                <span>Best {profile.bestEndlessFloor || 0}</span>
                {(profile.endlessStreak || 0) > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-[#f08c55]">
                      <Flame className="w-3.5 h-3.5" />
                      {profile.endlessStreak} streak
                    </span>
                  </>
                )}
              </div>
              <h3 className="font-display text-2xl text-[#f2eee4] mt-0.5">
                Next Challenger: {endlessBot.name} ({endlessBot.rating})
              </h3>
              <p className="text-xs text-[#b8bcc7] mt-0.5">
                {endlessClock} · Jackpot +{nextEndless.coinReward} Gold & +{nextEndless.xpReward} XP (multiplied by win streak!)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onStartLevel(nextEndless, true)}
            className="px-6 py-3 rounded-xl bg-[#c8a256] hover:bg-[#e3be6c] text-[#111318] font-bold text-sm flex items-center gap-2 cursor-pointer transition-transform hover:scale-[1.02] whitespace-nowrap"
          >
            <Swords className="w-4 h-4" />
            <span>Play Floor {endlessFloor}</span>
          </button>
        </div>

        {/* Realm Selector (10 Realms × 10 Levels = 100 Levels) */}
        <div className="space-y-3">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {CAMPAIGN_REALMS.map((r) => {
              const unlocked = reached >= r.startLevel;
              const active = selectedRealm === r.index;
              return (
                <button
                  key={r.index}
                  type="button"
                  onClick={() => setSelectedRealm(r.index)}
                  className={`px-3.5 py-2 rounded-xl border text-left shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#c8a256] border-[#c8a256] text-[#111318]'
                      : unlocked
                        ? 'bg-[#161a24] border-[#ede9df]/12 text-[#ede9df] hover:border-[#c8a256]/50'
                        : 'bg-[#10131b] border-[#ede9df]/6 text-[#687082]'
                  }`}
                >
                  <div className="text-[10px] font-mono-num uppercase opacity-80">
                    Lv {r.startLevel}–{r.endLevel}
                  </div>
                  <div className="text-xs font-semibold whitespace-nowrap">{r.name}</div>
                </button>
              );
            })}
          </div>

          {/* 10 Levels Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
            {realmLevels.map((lvl) => {
              const bot = getBotById(lvl.botId);
              const unlocked = lvl.level <= reached;
              const stars = profile.campaignStars?.[lvl.level] || 0;
              const clock = TIME_CONTROLS.find((t) => t.id === lvl.timeControlId)?.label || '10+0';

              return (
                <button
                  key={lvl.level}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => onStartLevel(lvl, false)}
                  className={`p-4 rounded-xl border text-left flex flex-col justify-between gap-3 transition-all ${
                    !unlocked
                      ? 'bg-[#0f1219] border-[#ede9df]/6 opacity-60 cursor-not-allowed'
                      : lvl.isBoss
                        ? 'bg-gradient-to-b from-[#251f18] to-[#141720] border-[#c8a256]/65 hover:border-[#f0cf7d] cursor-pointer hover:-translate-y-0.5'
                        : stars > 0
                          ? 'bg-[#161c26] border-[#57b887]/40 hover:border-[#6ed4a2] cursor-pointer hover:-translate-y-0.5'
                          : 'bg-[#141822] border-[#ede9df]/12 hover:border-[#c8a256]/60 cursor-pointer hover:-translate-y-0.5'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span
                        className={`font-mono-num text-xs font-bold ${
                          lvl.isBoss ? 'text-[#f0cf7d]' : unlocked ? 'text-[#c8a256]' : 'text-[#687082]'
                        }`}
                      >
                        LV.{lvl.level}
                      </span>
                      {unlocked ? (
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3].map((s) => (
                            <Star
                              key={s}
                              className={`w-3.5 h-3.5 ${
                                stars >= s ? 'fill-[#f0cf7d] text-[#f0cf7d]' : 'text-[#31384a]'
                              }`}
                            />
                          ))}
                        </div>
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-[#586074]" />
                      )}
                    </div>

                    <div className="flex items-center gap-2.5">
                      <AvatarBadge
                        src={bot.avatarUrl}
                        name={bot.name}
                        glyph={bot.emblemGlyph}
                        accentColor={bot.accentColor}
                        frame={lvl.isBoss ? 'gold' : 'none'}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#ede9df] truncate">
                          {lvl.isBoss && <Crown className="w-3 h-3 inline mr-1 text-[#f0cf7d]" />}
                          {bot.name}
                        </div>
                        <div className="text-[11px] font-mono-num text-[#989eab]">{bot.rating} Elo</div>
                      </div>
                    </div>

                    <div className="text-[11px] text-[#a5abb8] line-clamp-2">{lvl.title}</div>
                  </div>

                  <div className="pt-2 border-t border-[#ede9df]/8 flex items-center justify-between text-[11px] font-mono-num">
                    <span className="inline-flex items-center gap-1 text-[#989eab]">
                      <Clock className="w-3 h-3" />
                      {clock.split(' ')[0]}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#f0cf7d]">
                      <Coins className="w-3 h-3" />
                      +{lvl.coinReward}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
