import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  Globe,
  Menu,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  User,
  X,
} from 'lucide-react';
import { useCleanHunzaStore } from './hooks/useCleanHunzaStore';
import { computeStats } from './utils/storeLogic';
import { MobileAppView, MobileRoute } from './components/MobileAppView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { PublicSummaryView } from './components/PublicSummaryView';
import { useLanguage } from './i18n/translations';

type AppViewMode = 'mobile' | 'admin' | 'public';

export default function App() {
  const [viewMode, setViewMode] = useState<AppViewMode>('mobile');
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileRouteRequest, setMobileRouteRequest] = useState<{
    route: MobileRoute;
    nonce: number;
  } | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const { t, toggleLang } = useLanguage();
  const {
    store,
    activeVolunteer,
    setActiveVolunteerId,
    submitReport,
    submitAfterPhoto,
    approveReport,
    rejectReport,
    editReport,
    deleteReport,
    registerVolunteer,
    addPlace,
    editPlace,
    updateHeaderPhotos,
    resetDemo,
    syncSeedToCloud,
    isAdminUser,
    isCloudAdmin,
    authError,
    signInAdmin,
    signOutAdmin,
    cloudSeeded,
    cloudSyncing,
    cloudError,
    isOnline,
    offlineQueueCount,
    isFlushingQueue,
    flushOfflineQueue,
  } = useCleanHunzaStore();

  const stats = computeStats(store);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const handleResetClick = () => {
    setMenuOpen(false);
    void resetDemo();
  };

  const viewOptions = [
    { id: 'mobile', label: t.mobileApp, Icon: Smartphone },
    { id: 'admin', label: t.adminDashboard, Icon: ShieldCheck },
    { id: 'public', label: t.publicSummary, Icon: BarChart3 },
  ] as const;

  const activeViewLabel =
    viewOptions.find((v) => v.id === viewMode)?.label || t.mobileApp;

  return (
    <div className="min-h-screen bg-[#EEF4F2] text-[#17332B] flex flex-col">
      {/* Top Bar: Brand + Actions & Three-Lines View Menu */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#17332B]/10">
        <div className="mx-auto max-w-7xl px-3 sm:px-4 h-14 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand Title */}
          <button
            type="button"
            onClick={() => {
              setViewMode('mobile');
              setMobileRouteRequest({ route: 'welcome', nonce: Date.now() });
              setMenuOpen(false);
            }}
            className="flex items-center gap-2 text-start whitespace-nowrap shrink-0"
          >
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-[#0F766E]">
              {t.appName}
            </span>
            {viewMode !== 'mobile' && (
              <span className="hidden xs:inline sm:hidden text-xs font-medium text-[#17332B]/65">
                · {activeViewLabel}
              </span>
            )}
          </button>

          {/* Right Controls: Status, Language, Reset demo, Three-Lines Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <span className="hidden md:inline text-xs font-medium text-[#17332B]/65 whitespace-nowrap">
              {cloudSeeded ? t.cloudLive : t.sampleData}
            </span>

            <button
              type="button"
              onClick={toggleLang}
              aria-label={t.langSwitchAria}
              className="min-h-[38px] sm:min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#17332B]/15 bg-white px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-[#17332B] hover:bg-[#EEF4F2] transition-colors whitespace-nowrap shrink-0"
            >
              <Globe className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
              <span>{t.langSwitchLabel}</span>
            </button>

            <button
              type="button"
              onClick={handleResetClick}
              disabled={cloudSyncing}
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#17332B]/15 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#17332B] hover:bg-[#EEF4F2] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#0F766E]" aria-hidden="true" />
              <span>{t.resetDemo}</span>
            </button>

            {/* Three-Lines Dropdown Menu */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={t.menuToggleAria}
                className={`min-h-[38px] sm:min-h-[40px] min-w-[40px] inline-flex items-center justify-center gap-2 rounded-xl border px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  menuOpen
                    ? 'border-[#0F766E] bg-[#0F766E] text-white'
                    : 'border-[#17332B]/15 bg-white text-[#17332B] hover:bg-[#EEF4F2]'
                }`}
              >
                {menuOpen ? (
                  <X className="h-5 w-5 shrink-0" aria-hidden="true" />
                ) : (
                  <Menu className="h-5 w-5 shrink-0 text-[#0F766E]" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">{activeViewLabel}</span>
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label={t.viewMenuLabel}
                  className="absolute end-0 mt-2 w-64 rounded-2xl border border-[#17332B]/15 bg-white p-1.5 shadow-2xl z-50"
                >
                  <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#17332B]/50">
                    {t.viewMenuLabel}
                  </div>
                  <div className="space-y-1">
                    {viewOptions.map(({ id, label, Icon }) => {
                      const active = viewMode === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={active}
                          onClick={() => {
                            setViewMode(id);
                            setMenuOpen(false);
                          }}
                          className={`w-full min-h-[44px] rounded-xl px-3 py-2 text-start text-sm font-semibold flex items-center justify-between gap-2 transition-colors ${
                            active
                              ? 'bg-[#0F766E]/10 text-[#0F766E]'
                              : 'text-[#17332B] hover:bg-[#EEF4F2]'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span className="truncate">{label}</span>
                          </span>
                          {active && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>

                  {/* Volunteer Sign-In synced inside the unified dropdown */}
                  <div className="mt-1.5 pt-1.5 border-t border-[#17332B]/10">
                    <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#17332B]/50">
                      {t.volunteerAccountLabel}
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setViewMode('mobile');
                        setMobileRouteRequest({ route: 'auth', nonce: Date.now() });
                        setMenuOpen(false);
                      }}
                      className="w-full min-h-[44px] rounded-xl px-3 py-2 text-start text-sm font-semibold text-[#17332B] hover:bg-[#EEF4F2] flex items-center justify-between gap-2 transition-colors"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <User className="h-4 w-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {activeVolunteer
                            ? `${t.signedInAs} ${activeVolunteer.firstName}`
                            : t.signInMenuShort}
                        </span>
                      </span>
                      {activeVolunteer && (
                        <span className="text-xs font-semibold text-[#0F766E] shrink-0">
                          {t.switchBtn}
                        </span>
                      )}
                    </button>
                  </div>

                  <div className="sm:hidden mt-1.5 pt-1.5 border-t border-[#17332B]/10 space-y-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleResetClick}
                      disabled={cloudSyncing}
                      className="w-full min-h-[44px] rounded-xl px-3 py-2 text-start text-sm font-medium text-[#17332B] hover:bg-[#EEF4F2] flex items-center gap-2.5 disabled:opacity-60"
                    >
                      <RotateCcw className="h-4 w-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                      <span>{t.resetDemo}</span>
                    </button>
                    <p className="px-3 py-1 text-[11px] text-[#17332B]/55">
                      {cloudSeeded ? t.cloudLive : t.sampleData}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1">
        {viewMode === 'mobile' && (
          <MobileAppView
            store={store}
            stats={stats}
            activeVolunteer={activeVolunteer}
            onSelectVolunteer={setActiveVolunteerId}
            onSubmitReport={submitReport}
            onSubmitAfterPhoto={submitAfterPhoto}
            onRegisterVolunteer={registerVolunteer}
            isOnline={isOnline}
            offlineQueueCount={offlineQueueCount}
            isFlushingQueue={isFlushingQueue}
            onFlushOfflineQueue={() => void flushOfflineQueue()}
            externalRouteRequest={mobileRouteRequest}
          />
        )}

        {viewMode === 'admin' && (
          <AdminDashboardView
            store={store}
            stats={stats}
            isAdminUser={isAdminUser}
            isCloudAdmin={isCloudAdmin}
            authError={authError}
            cloudSeeded={cloudSeeded}
            cloudSyncing={cloudSyncing}
            cloudError={cloudError}
            onSignInAdmin={signInAdmin}
            onSignOutAdmin={signOutAdmin}
            onSyncSeedToCloud={syncSeedToCloud}
            onApproveReport={approveReport}
            onRejectReport={rejectReport}
            onEditReport={editReport}
            onDeleteReport={deleteReport}
            onAddReport={submitReport}
            onAddPlace={addPlace}
            onEditPlace={editPlace}
            onUpdateHeaderPhotos={updateHeaderPhotos}
          />
        )}

        {viewMode === 'public' && (
          <PublicSummaryView
            stats={stats}
            headerPhoto={store.headerPhotos?.public}
          />
        )}
      </main>
    </div>
  );
}
