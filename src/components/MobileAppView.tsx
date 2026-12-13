import React, { useEffect, useRef, useState } from 'react';
import { Award, Camera, Home, MapPin, RefreshCw, WifiOff } from 'lucide-react';
import { AppDataStore, GeoPin, Report, Volunteer } from '../types';
import { StoreStats } from '../utils/storeLogic';
import { WelcomeScreen } from './mobile/WelcomeScreen';
import { ReportScreen } from './mobile/ReportScreen';
import { SpotsListScreen } from './mobile/SpotsListScreen';
import { SpotDetailScreen } from './mobile/SpotDetailScreen';
import { VolunteerAuthScreen } from './mobile/VolunteerAuthScreen';
import { RewardsScreen } from './mobile/RewardsScreen';
import { useLanguage } from '../i18n/translations';

export type MobileRoute =
  | 'welcome'
  | 'report'
  | 'spots'
  | 'spot_detail'
  | 'auth'
  | 'rewards';

interface MobileAppViewProps {
  store: AppDataStore;
  stats: StoreStats;
  activeVolunteer: Volunteer | null;
  onSelectVolunteer: (id: string | null) => void;
  onSubmitReport: (input: {
    spot: string;
    village: string;
    landmark?: string;
    location?: GeoPin;
    note: string;
    beforePhoto: string;
  }) => Report;
  onSubmitAfterPhoto: (reportId: string, volunteerId: string, afterPhoto: string) => void;
  onRegisterVolunteer: (input: {
    firstName: string;
    phone: string;
    village: string;
    smsCode: string;
    profilePhoto?: string;
    isUnder18: boolean;
    parentPermission: boolean;
  }) => { error?: string; volunteer?: Volunteer };
  isOnline: boolean;
  offlineQueueCount: number;
  isFlushingQueue: boolean;
  onFlushOfflineQueue: () => void;
  externalRouteRequest?: { route: MobileRoute; nonce: number } | null;
}

export const MobileAppView: React.FC<MobileAppViewProps> = ({
  store,
  stats,
  activeVolunteer,
  onSelectVolunteer,
  onSubmitReport,
  onSubmitAfterPhoto,
  onRegisterVolunteer,
  isOnline,
  offlineQueueCount,
  isFlushingQueue,
  onFlushOfflineQueue,
  externalRouteRequest,
}) => {
  const { t } = useLanguage();
  const [route, setRoute] = useState<MobileRoute>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      return 'report';
    }
    return 'welcome';
  });
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [returnRouteAfterAuth, setReturnRouteAfterAuth] = useState<MobileRoute>('rewards');
  const routeRef = useRef<MobileRoute>(route);
  routeRef.current = route;

  useEffect(() => {
    if (!externalRouteRequest) return;
    if (externalRouteRequest.route === 'auth' && routeRef.current !== 'auth') {
      setReturnRouteAfterAuth(routeRef.current);
    }
    setRoute(externalRouteRequest.route);
  }, [externalRouteRequest]);

  useEffect(() => {
    if (selectedReportId && !store.reports.some((r) => r.id === selectedReportId)) {
      setSelectedReportId(null);
      if (route === 'spot_detail') setRoute('spots');
    }
  }, [store.reports, selectedReportId, route]);

  const openAuthFrom = (from: MobileRoute) => {
    setReturnRouteAfterAuth(from);
    setRoute('auth');
  };

  const selectedReport = store.reports.find((r) => r.id === selectedReportId);

  const isNavActive = (tab: 'welcome' | 'report' | 'spots' | 'rewards') => {
    if (tab === 'spots' && route === 'spot_detail') return true;
    return route === tab;
  };

  return (
    <div className="flex flex-col items-center justify-start py-2 sm:py-5 px-2">
      <div className="w-full max-w-[396px] rounded-[28px] sm:rounded-[40px] border-[5px] sm:border-[8px] border-[#17332B] bg-[#EEF4F2] shadow-xl overflow-hidden flex flex-col h-[calc(100dvh-84px)] min-h-[540px] max-h-[760px]">

        {/* Offline / Upload Queue Banner */}
        {(!isOnline || offlineQueueCount > 0) && (
          <div
            role="status"
            aria-live="polite"
            className={`shrink-0 px-3 py-2 border-b text-xs flex items-center justify-between gap-2 ${
              !isOnline
                ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                : 'bg-[#F0F9FF] border-[#BAE6FD] text-[#0369A1]'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {!isOnline ? (
                <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <RefreshCw
                  className={`h-3.5 w-3.5 shrink-0 ${isFlushingQueue ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
              )}
              <span className="font-medium leading-snug truncate">
                {!isOnline
                  ? offlineQueueCount > 0
                    ? `${offlineQueueCount} ${t.queuedCountLabel} · ${t.offlineBanner}`
                    : t.offlineBanner
                  : `${offlineQueueCount} ${t.queuedCountLabel}`}
              </span>
            </div>

            {isOnline && offlineQueueCount > 0 && (
              <button
                type="button"
                disabled={isFlushingQueue}
                onClick={onFlushOfflineQueue}
                className="shrink-0 rounded-lg bg-[#0369A1] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#075985] disabled:opacity-60"
              >
                {t.uploadNowBtn}
              </button>
            )}
          </div>
        )}

        {/* Scrollable Screen Area */}
        <div className="flex-1 overflow-y-auto phone-scroll">
          {route === 'welcome' && (
            <WelcomeScreen
              stats={stats}
              headerPhoto={store.headerPhotos?.welcome}
              onGoReport={() => setRoute('report')}
              onGoSpots={() => setRoute('spots')}
              onGoRewards={() => setRoute('rewards')}
            />
          )}

          {route === 'report' && (
            <ReportScreen
              places={store.places}
              reports={store.reports}
              headerPhoto={store.headerPhotos?.report}
              activeVolunteer={activeVolunteer}
              onSubmitReport={onSubmitReport}
              onOpenRegister={() => openAuthFrom('report')}
              onViewSpots={() => setRoute('spots')}
              onSelectExistingSpot={(id) => {
                setSelectedReportId(id);
                setRoute('spot_detail');
              }}
            />
          )}

          {route === 'spots' && (
            <SpotsListScreen
              reports={store.reports}
              activeVolunteer={activeVolunteer}
              onSelectReport={(id) => {
                setSelectedReportId(id);
                setRoute('spot_detail');
              }}
            />
          )}

          {route === 'spot_detail' && (
            <SpotDetailScreen
              report={selectedReport}
              activeVolunteer={activeVolunteer}
              volunteers={store.volunteers}
              onBack={() => setRoute('spots')}
              onSubmitAfterPhoto={onSubmitAfterPhoto}
              onOpenAuth={() => openAuthFrom('spot_detail')}
            />
          )}

          {route === 'auth' && (
            <VolunteerAuthScreen
              volunteers={store.volunteers}
              activeVolunteer={activeVolunteer}
              onSelectExistingVolunteer={(id) => onSelectVolunteer(id)}
              onRegisterVolunteer={onRegisterVolunteer}
              onDone={() => setRoute(returnRouteAfterAuth)}
            />
          )}

          {route === 'rewards' && (
            <RewardsScreen
              volunteers={store.volunteers}
              activeVolunteer={activeVolunteer}
              onOpenAuth={() => openAuthFrom('rewards')}
            />
          )}
        </div>

        {/* Fixed Bottom Tab Bar */}
        <nav
          aria-label="Mobile app navigation"
          className="shrink-0 h-16 bg-white border-t border-[#17332B]/10 grid grid-cols-4 items-center px-1"
        >
          {(
            [
              { id: 'welcome', label: t.navHome, Icon: Home },
              { id: 'report', label: t.navReport, Icon: Camera },
              { id: 'spots', label: t.navSpots, Icon: MapPin },
              { id: 'rewards', label: t.navRewards, Icon: Award },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = isNavActive(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => setRoute(id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                  active ? 'text-[#0F766E]' : 'text-[#17332B]/60 hover:text-[#17332B]'
                }`}
              >
                <Icon className="h-6 w-6" strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
                <span className="text-[11px] font-semibold">{label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
