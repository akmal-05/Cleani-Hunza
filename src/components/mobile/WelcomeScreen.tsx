import React from 'react';
import { Camera, MapPin, Award, ArrowRight } from 'lucide-react';
import { HunzaIllustration } from '../HunzaIllustration';
import { CountUpNumber } from '../MotionPrimitives';
import { StoreStats } from '../../utils/storeLogic';
import { useLanguage } from '../../i18n/translations';

interface WelcomeScreenProps {
  stats: StoreStats;
  headerPhoto?: string;
  onGoReport: () => void;
  onGoSpots: () => void;
  onGoRewards: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  stats,
  headerPhoto,
  onGoReport,
  onGoSpots,
  onGoRewards,
}) => {
  const { t, isRtl } = useLanguage();

  return (
    <div className="animate-screen-in flex flex-col">
      <div className="relative">
        <HunzaIllustration variant="welcome" photoUrl={headerPhoto} />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#17332B]/80 via-[#17332B]/35 to-transparent px-5 pb-4 pt-10 text-white">
          <p className="text-xs font-medium tracking-wide text-white/90">
            {t.regionSubtitle}
          </p>
          <h2 className="font-display text-2xl font-bold leading-tight">
            {t.appName}
          </h2>
          <p className="text-sm text-white/95 mt-0.5">
            {t.tagline}
          </p>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div className="grid grid-cols-3 gap-2.5 rounded-2xl bg-white p-3.5 border border-[#17332B]/8 shadow-xs animate-card-up">
          <div className="text-center">
            <p className="font-display text-xl font-bold text-[#17332B]">
              <CountUpNumber value={stats.cleanedCount} />
            </p>
            <p className="text-[11px] text-[#17332B]/70 mt-0.5">{t.cleaned}</p>
          </div>
          <div className="text-center border-x border-[#17332B]/10">
            <p className="font-display text-xl font-bold text-[#DC2626]">
              <CountUpNumber value={stats.notCleanedCount} />
            </p>
            <p className="text-[11px] text-[#17332B]/70 mt-0.5">{t.needHelp}</p>
          </div>
          <div className="text-center">
            <p className="font-display text-xl font-bold text-[#0F766E]">
              <CountUpNumber value={stats.volunteersCount} />
            </p>
            <p className="text-[11px] text-[#17332B]/70 mt-0.5">{t.volunteers}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onGoReport}
          className="w-full min-h-[56px] rounded-2xl bg-[#0F766E] px-4 py-3.5 text-white font-semibold text-base flex items-center justify-between shadow-sm hover:bg-[#0D665F] active:scale-[0.99] transition-all"
        >
          <span className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 shrink-0">
              <Camera className="h-6 w-6" aria-hidden="true" />
            </span>
            <span>{t.reportLitterSpot}</span>
          </span>
          <ArrowRight className={`h-5 w-5 shrink-0 ${isRtl ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>

        <div className="grid grid-cols-2 gap-3 animate-card-up" style={{ animationDelay: '60ms' }}>
          <button
            type="button"
            onClick={onGoSpots}
            className="min-h-[76px] rounded-2xl bg-white border border-[#17332B]/10 p-3.5 text-start hover:border-[#0F766E]/40 transition-colors"
          >
            <MapPin className="h-6 w-6 text-[#0F766E] mb-1.5" aria-hidden="true" />
            <p className="font-display text-sm font-semibold text-[#17332B]">{t.browseSpots}</p>
            <p className="text-xs text-[#17332B]/65">{t.joinCleanup}</p>
          </button>

          <button
            type="button"
            onClick={onGoRewards}
            className="min-h-[76px] rounded-2xl bg-white border border-[#17332B]/10 p-3.5 text-start hover:border-[#0F766E]/40 transition-colors"
          >
            <Award className="h-6 w-6 text-[#0F766E] mb-1.5" aria-hidden="true" />
            <p className="font-display text-sm font-semibold text-[#17332B]">{t.rewards}</p>
            <p className="text-xs text-[#17332B]/65">{t.badgesAndPoints}</p>
          </button>
        </div>

        <div className="rounded-2xl bg-white/80 border border-[#17332B]/8 p-3.5 text-xs text-[#17332B]/75 leading-relaxed">
          {t.welcomeNotePrefix}{' '}
          <strong className="font-semibold text-[#17332B]">{t.pointsUnit}</strong>{' '}
          {t.welcomeNoteSuffix}
        </div>
      </div>
    </div>
  );
};
