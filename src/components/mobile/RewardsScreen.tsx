import React, { useState } from 'react';
import { Award, Check, Flame, Share2, ShieldCheck, Trophy, X } from 'lucide-react';
import { Volunteer } from '../../types';
import { computeLeaderboard, getVolunteerBadges } from '../../utils/storeLogic';
import { CountUpNumber } from '../MotionPrimitives';
import { useLanguage } from '../../i18n/translations';

interface RewardsScreenProps {
  volunteers: Volunteer[];
  activeVolunteer: Volunteer | null;
  onOpenAuth: () => void;
}

const STREAK_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export const RewardsScreen: React.FC<RewardsScreenProps> = ({
  volunteers,
  activeVolunteer,
  onOpenAuth,
}) => {
  const { t } = useLanguage();
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const leaderboard = computeLeaderboard(volunteers);
  const displayedVolunteer = activeVolunteer || volunteers.find((v) => v.id === 'vol-karim') || volunteers[0];
  const badges = getVolunteerBadges(displayedVolunteer?.cleanupsCount || 0);
  const earnedBadges = badges.filter((b) => b.earned);
  const streakCount = displayedVolunteer?.streakDays || 0;

  const localizeBadgeName = (id: string, fallback: string) =>
    id === 'lake_guardian' ? t.lakeGuardian : id === 'hunza_hero' ? t.hunzaHero : fallback;

  const handleCopyShare = async () => {
    const badgeNames =
      earnedBadges.length > 0
        ? earnedBadges.map((b) => localizeBadgeName(b.id, b.name)).join(' & ')
        : t.appName;
    const text = `${displayedVolunteer?.firstName} · ${displayedVolunteer?.points} ${t.ptsShort} (${displayedVolunteer?.cleanupsCount} ${t.cleanupsProgress}) · ${badgeNames}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
    }
  };

  return (
    <div className="animate-screen-in p-4 space-y-4">
      <div className="rounded-2xl bg-white border border-[#17332B]/10 p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {displayedVolunteer?.profilePhoto ? (
              <img
                src={displayedVolunteer.profilePhoto}
                alt={displayedVolunteer.firstName}
                className="h-12 w-12 rounded-full object-cover border-2 border-[#0F766E]/25 shrink-0"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#0F766E] text-white font-display text-lg font-bold">
                {displayedVolunteer?.firstName.slice(0, 1) || 'V'}
              </div>
            )}
            <div className="min-w-0">
              <p className="font-display text-base font-bold text-[#17332B] truncate">
                {displayedVolunteer?.firstName}
              </p>
              <p className="text-xs text-[#17332B]/65 truncate">
                {activeVolunteer ? t.signedIn : t.previewing} · {displayedVolunteer?.village}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAuth}
            className="min-h-[38px] shrink-0 rounded-xl border border-[#0F766E]/30 px-3 py-1.5 text-xs font-semibold text-[#0F766E] hover:bg-[#0F766E]/5"
          >
            {activeVolunteer ? t.switchBtn : t.signIn}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <div className="rounded-xl bg-[#EEF4F2] p-3">
            <p className="text-xs text-[#17332B]/70">{t.points}</p>
            <p className="font-display text-2xl font-bold text-[#0F766E]">
              <CountUpNumber value={displayedVolunteer?.points || 0} />
            </p>
          </div>
          <div className="rounded-xl bg-[#EEF4F2] p-3">
            <p className="text-xs text-[#17332B]/70">{t.cleanups}</p>
            <p className="font-display text-2xl font-bold text-[#17332B]">
              <CountUpNumber value={displayedVolunteer?.cleanupsCount || 0} />
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-[#17332B]/10 p-4 shadow-xs space-y-3 animate-card-up">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-[#D97706]" aria-hidden="true" />
            <h3 className="font-display text-sm font-bold text-[#17332B]">{t.dailyStreak}</h3>
          </div>
          <span className="text-xs font-semibold text-[#0F766E] font-mono-num">
            {streakCount} / 7 {t.daysUnit}
          </span>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {STREAK_LABELS.map((day, idx) => {
            const filled = idx < streakCount;
            return (
              <div key={idx} className="flex flex-col items-center gap-1">
                <div
                  style={{ animationDelay: `${idx * 70}ms` }}
                  className={`h-9 w-9 rounded-full flex items-center justify-center text-xs font-semibold transition-colors ${
                    filled
                      ? 'bg-[#0F766E] text-white animate-streak-fill'
                      : 'bg-[#EEF4F2] text-[#17332B]/45 border border-[#17332B]/10'
                  }`}
                >
                  {filled ? <Check className="h-4 w-4" aria-hidden="true" /> : day}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-[#17332B]/10 p-4 shadow-xs space-y-3 animate-card-up">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold text-[#17332B]">{t.badges}</h3>
          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0D665F]"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.shareMyBadge}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`rounded-xl border p-3 transition-all ${
                badge.earned
                  ? 'border-[#0F766E]/35 bg-[#F0FDF9] animate-badge-pop'
                  : 'border-[#17332B]/10 bg-[#EEF4F2]/50 opacity-75'
              }`}
            >
              <div className="flex items-center gap-2 mb-1.5">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    badge.earned ? 'bg-[#0F766E] text-white' : 'bg-[#17332B]/10 text-[#17332B]/50'
                  }`}
                >
                  {badge.id === 'lake_guardian' ? (
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <Award className="h-5 w-5" aria-hidden="true" />
                  )}
                </div>
                <span className="font-display text-xs font-bold text-[#17332B] leading-tight">
                  {localizeBadgeName(badge.id, badge.name)}
                </span>
              </div>
              <p className="text-[11px] text-[#17332B]/70 leading-snug">
                {badge.earned
                  ? t.unlocked
                  : `${displayedVolunteer?.cleanupsCount || 0} / ${badge.requiredCleanups} ${t.cleanupsProgress}`}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-[#17332B]/10 p-4 shadow-xs space-y-2.5 animate-card-up">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
          <h3 className="font-display text-sm font-bold text-[#17332B]">
            {t.monthlyLeaderboard}
          </h3>
        </div>
        <div className="divide-y divide-[#17332B]/8">
          {leaderboard.slice(0, 8).map((entry, idx) => (
            <div
              key={entry.id}
              className={`flex items-center justify-between py-2 text-sm ${
                entry.id === displayedVolunteer?.id ? 'font-semibold text-[#0F766E]' : 'text-[#17332B]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-5 text-xs font-mono-num text-[#17332B]/55">
                  #{idx + 1}
                </span>
                <span className="truncate">{entry.firstName}</span>
              </div>
              <span className="font-mono-num text-xs font-semibold shrink-0">
                {entry.points} {t.ptsShort}
              </span>
            </div>
          ))}
        </div>
      </div>

      {shareOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.shareBadgeTitle}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#17332B]/50 p-4"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl space-y-4 animate-badge-pop">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-base font-bold text-[#17332B]">
                {t.shareBadgeTitle}
              </h4>
              <button
                type="button"
                aria-label={t.cancel}
                onClick={() => setShareOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-[#EEF4F2]"
              >
                <X className="h-5 w-5 text-[#17332B]" />
              </button>
            </div>
            <div className="rounded-2xl bg-[#0F766E] p-5 text-white text-center space-y-2">
              <Award className="h-10 w-10 mx-auto text-[#FEF3C7]" aria-hidden="true" />
              <p className="font-display text-lg font-bold">
                {displayedVolunteer?.firstName}
              </p>
              <p className="text-sm text-white/90">
                {earnedBadges.length > 0
                  ? earnedBadges.map((b) => localizeBadgeName(b.id, b.name)).join(' · ')
                  : t.appName}
              </p>
              <p className="font-mono-num text-xs text-white/80">
                {displayedVolunteer?.points} {t.ptsShort} · {displayedVolunteer?.cleanupsCount} {t.cleanupsProgress}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyShare}
              className="w-full min-h-[44px] rounded-xl bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0D665F]"
            >
              {copied ? t.copiedShareText : t.copyShareText}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
