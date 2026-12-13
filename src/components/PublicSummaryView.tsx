import React from 'react';
import { Download, Shield } from 'lucide-react';
import { StoreStats } from '../utils/storeLogic';
import { HunzaIllustration } from './HunzaIllustration';
import { CountUpNumber } from './MotionPrimitives';
import { buildPublicSummaryPdfBlob } from '../utils/pdfExport';
import { useLanguage } from '../i18n/translations';

interface PublicSummaryViewProps {
  stats: StoreStats;
  headerPhoto?: string;
}

/**
 * Public Summary view — strictly anonymous aggregate statistics.
 * Contains zero volunteer names or phone numbers.
 */
export const PublicSummaryView: React.FC<PublicSummaryViewProps> = ({
  stats,
  headerPhoto,
}) => {
  const { t, isRtl } = useLanguage();

  const handleDownloadPdf = () => {
    const dateStr = new Date().toISOString().slice(0, 10);
    const blob = buildPublicSummaryPdfBlob(stats, dateStr);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `clean-hunza-summary-${dateStr}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const maxOpen = Math.max(
    1,
    ...stats.spotsNeedingHelpByVillage.map((v) => v.totalOpen)
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 space-y-6 animate-screen-in">
      {/* Public Header Banner */}
      <div className="overflow-hidden rounded-3xl bg-white border border-[#17332B]/10 shadow-xs">
        <div className="relative">
          <HunzaIllustration variant="public" photoUrl={headerPhoto} />
          <div className="absolute inset-0 bg-gradient-to-t from-[#17332B]/85 via-[#17332B]/30 to-transparent flex flex-wrap items-end justify-between gap-4 p-6 text-white">
            <div>
              <p className="text-xs font-medium text-white/90">
                {t.publicOpenLabel}
              </p>
              <h1 className="font-display text-2xl md:text-3xl font-bold mt-0.5">
                {t.publicTitle}
              </h1>
              <p className="text-sm text-white/90 mt-1">
                {t.tagline}
              </p>
            </div>

            <button
              type="button"
              onClick={handleDownloadPdf}
              className="min-h-[48px] inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-[#17332B] hover:bg-[#EEF4F2] transition-colors shadow-sm whitespace-nowrap"
            >
              <Download className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
              <span>{t.downloadPdf}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Aggregate Totals & Cleanup Rate */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
        {/* Cleanup Rate Card */}
        <div className="md:col-span-5 rounded-2xl bg-white border border-[#17332B]/10 p-6 flex flex-col justify-between space-y-4 shadow-2xs">
          <div>
            <p className="text-sm font-medium text-[#17332B]/70">{t.overallCleanupRate}</p>
            <p className="font-display text-5xl font-bold text-[#0F766E] mt-2">
              <CountUpNumber value={stats.cleanupRatePercent} suffix="%" />
            </p>
          </div>
          <div className="space-y-2">
            <div className="h-3.5 w-full overflow-hidden rounded-full bg-[#EEF4F2]">
              <div
                className={`h-full rounded-full bg-[#0F766E] transition-transform duration-500 ${
                  isRtl ? 'origin-right' : 'origin-left'
                }`}
                style={{
                  transform: `scaleX(${Math.max(0.02, stats.cleanupRatePercent / 100)})`,
                }}
              />
            </div>
            <p className="text-xs text-[#17332B]/70">
              <span className="font-mono-num font-semibold">{stats.cleanedCount}</span>{' '}
              {t.cleanedOutOf}{' '}
              <span className="font-mono-num font-semibold">{stats.totalReports}</span>
            </p>
          </div>
        </div>

        {/* 4 Metric Tiles */}
        <div className="md:col-span-7 grid grid-cols-2 gap-4">
          <div className="rounded-2xl bg-white border border-[#17332B]/10 p-5 shadow-2xs">
            <p className="text-xs font-medium text-[#17332B]/70">{t.totalReportedSpots}</p>
            <p className="mt-2 font-display text-3xl font-bold text-[#17332B]">
              <CountUpNumber value={stats.totalReports} />
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#BBF7D0] p-5 shadow-2xs">
            <p className="text-xs font-medium text-[#15803D]">{t.spotsCleaned}</p>
            <p className="mt-2 font-display text-3xl font-bold text-[#16A34A]">
              <CountUpNumber value={stats.cleanedCount} />
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#FECACA] p-5 shadow-2xs">
            <p className="text-xs font-medium text-[#DC2626]">{t.notCleanedYet}</p>
            <p className="mt-2 font-display text-3xl font-bold text-[#DC2626]">
              <CountUpNumber value={stats.notCleanedCount} />
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#FDE68A] p-5 shadow-2xs">
            <p className="text-xs font-medium text-[#B45309]">{t.waitingApproval}</p>
            <p className="mt-2 font-display text-3xl font-bold text-[#D97706]">
              <CountUpNumber value={stats.waitingApprovalCount} />
            </p>
          </div>
        </div>
      </div>

      {/* Spots Needing Help by Village */}
      <section
        aria-label={t.spotsNeedingHelp}
        className="rounded-2xl bg-white border border-[#17332B]/10 p-6 space-y-4 shadow-2xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#17332B]">
              {t.spotsNeedingHelp}
            </h2>
            <p className="text-xs text-[#17332B]/65">
              {t.spotsNeedingHelpSub}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs text-[#17332B]/70">
            <Shield className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
            <span>{t.privacyNotice}</span>
          </span>
        </div>

        {stats.spotsNeedingHelpByVillage.length === 0 ? (
          <p className="rounded-xl bg-[#F0FDF4] p-5 text-sm text-[#15803D]">
            {t.allVillagesClean}
          </p>
        ) : (
          <div className="space-y-3.5">
            {stats.spotsNeedingHelpByVillage.map((row) => {
              const barScale = Math.max(0.05, row.totalOpen / maxOpen);
              return (
                <div key={row.village} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="font-semibold text-[#17332B]">{row.village}</span>
                    <span className="text-xs text-[#17332B]/80">
                      <span className="text-[#DC2626] font-semibold">
                        <span className="font-mono-num">{row.notCleaned}</span> {t.notCleaned}
                      </span>
                      {row.waiting > 0 && (
                        <>
                          {' · '}
                          <span className="text-[#B45309] font-semibold">
                            <span className="font-mono-num">{row.waiting}</span> {t.waitingApproval}
                          </span>
                        </>
                      )}
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-[#EEF4F2]">
                    <div
                      className={`h-full rounded-full bg-[#DC2626] transition-transform duration-500 ${
                        isRtl ? 'origin-right' : 'origin-left'
                      }`}
                      style={{ transform: `scaleX(${barScale})` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
