import React, { useState } from 'react';
import { ChevronRight, MapPin } from 'lucide-react';
import { Report, ReportStatus, Volunteer } from '../../types';
import { StatusLabel, WaitingToUploadBadge, getStatusSurfaceClass } from '../MotionPrimitives';
import { VillageSelect } from '../VillageSelect';
import { useLanguage } from '../../i18n/translations';

interface SpotsListScreenProps {
  reports: Report[];
  activeVolunteer: Volunteer | null;
  onSelectReport: (reportId: string) => void;
}

export const SpotsListScreen: React.FC<SpotsListScreenProps> = ({
  reports,
  activeVolunteer,
  onSelectReport,
}) => {
  const { t, isRtl } = useLanguage();
  const [scope, setScope] = useState<'all' | 'my_village'>('all');
  const [selectedMyVillage, setSelectedMyVillage] = useState<string>(
    activeVolunteer?.village || 'Aliabad'
  );
  const [statusFilter, setStatusFilter] = useState<'all' | ReportStatus>('all');

  const effectiveVillage = activeVolunteer?.village || selectedMyVillage;

  const filtered = reports.filter((r) => {
    if (scope === 'my_village' && r.village !== effectiveVillage) return false;
    if (statusFilter !== 'all' && r.status !== statusFilter) return false;
    return true;
  });

  return (
    <div className="animate-screen-in p-4 space-y-3.5">
      <div>
        <h2 className="font-display text-lg font-bold text-[#17332B]">{t.litterSpots}</h2>
        <p className="text-xs text-[#17332B]/70">{t.spotsSub}</p>
      </div>

      <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-white p-1 border border-[#17332B]/10">
        <button
          type="button"
          onClick={() => setScope('my_village')}
          className={`min-h-[44px] rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
            scope === 'my_village'
              ? 'bg-[#0F766E] text-white'
              : 'text-[#17332B]/75 hover:text-[#17332B]'
          }`}
        >
          {t.myVillage} ({effectiveVillage.split(' ')[0]})
        </button>
        <button
          type="button"
          onClick={() => setScope('all')}
          className={`min-h-[44px] rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
            scope === 'all'
              ? 'bg-[#0F766E] text-white'
              : 'text-[#17332B]/75 hover:text-[#17332B]'
          }`}
        >
          {t.allVillages} ({reports.length})
        </button>
      </div>

      {scope === 'my_village' && !activeVolunteer && (
        <VillageSelect
          id="my-village-picker"
          value={selectedMyVillage}
          onChange={setSelectedMyVillage}
        />
      )}

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'all', label: t.all },
            { id: 'not_cleaned', label: t.notCleaned },
            { id: 'waiting_approval', label: t.waitingShort },
            { id: 'cleaned', label: t.cleaned },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-medium border transition-colors ${
              statusFilter === tab.id
                ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E]'
                : 'border-[#17332B]/12 bg-white text-[#17332B]/75 hover:border-[#17332B]/25'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#17332B]/10 p-6 text-center space-y-1.5">
          <p className="font-display text-sm font-semibold text-[#17332B]">
            {t.noSpotsMatch}
          </p>
          <p className="text-xs text-[#17332B]/65">{t.noSpotsHint}</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((report, idx) => (
            <button
              key={report.id}
              type="button"
              onClick={() => onSelectReport(report.id)}
              style={{ animationDelay: `${Math.min(idx, 8) * 35}ms` }}
              className="animate-card-up w-full text-start rounded-2xl bg-white border border-[#17332B]/10 p-3 flex items-center gap-3 hover:border-[#0F766E]/45 transition-colors shadow-2xs"
            >
              <img
                src={report.beforePhoto}
                alt={report.spot}
                className="h-16 w-20 shrink-0 rounded-xl object-cover bg-[#EEF4F2]"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-display text-sm font-semibold text-[#17332B] truncate">
                  {report.spot}
                </p>
                <p className="text-xs text-[#17332B]/65 flex items-center gap-1 truncate">
                  <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {report.village}
                    {report.landmark ? ` · ${report.landmark}` : ''}
                  </span>
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <div
                    className={`inline-flex rounded-lg border px-2 py-0.5 ${getStatusSurfaceClass(
                      report.status
                    )}`}
                  >
                    <StatusLabel status={report.status} compact />
                  </div>
                  {report.pendingUpload && <WaitingToUploadBadge compact />}
                </div>
              </div>
              <ChevronRight
                className={`h-4 w-4 shrink-0 text-[#17332B]/40 ${isRtl ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
