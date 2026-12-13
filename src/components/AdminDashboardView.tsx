import React, { useState } from 'react';
import {
  Check,
  CloudUpload,
  Compass,
  Download,
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  Lock,
  LogOut,
  MapPin,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppDataStore,
  BadgeInfo,
  HeaderPhotos,
  Place,
  Report,
  ReportStatus,
} from '../types';
import { StoreStats, generateReportsCsv } from '../utils/storeLogic';
import {
  ApprovalCelebration,
  CountUpNumber,
  StatusLabel,
  WaitingToUploadBadge,
  getStatusSurfaceClass,
  usePrefersReducedMotion,
} from './MotionPrimitives';
import { VillageSelect } from './VillageSelect';
import { makeSampleScenePhoto, readAndResizeImageFile } from '../utils/imageHelpers';
import { useLanguage } from '../i18n/translations';

interface AdminDashboardViewProps {
  store: AppDataStore;
  stats: StoreStats;
  isAdminUser: boolean;
  isCloudAdmin?: boolean;
  authError?: string;
  cloudSeeded: boolean;
  cloudSyncing: boolean;
  cloudError?: string;
  onSignInAdmin: (adminId: string, passcode: string) => { error?: string };
  onSignOutAdmin: () => void;
  onSyncSeedToCloud: () => void;
  onApproveReport: (reportId: string) => {
    awardedVolunteerId?: string;
    unlockedBadge?: BadgeInfo;
  };
  onRejectReport: (reportId: string, reason: string) => void;
  onEditReport: (
    reportId: string,
    updates: Partial<Pick<Report, 'spot' | 'village' | 'landmark' | 'note' | 'status'>>
  ) => void;
  onDeleteReport: (reportId: string) => void;
  onAddReport: (input: {
    spot: string;
    village: string;
    landmark?: string;
    note: string;
    beforePhoto: string;
  }) => Report;
  onAddPlace: (input: { name: string; village: string }) => void;
  onEditPlace: (placeId: string, updates: { name: string; village: string }) => void;
  onUpdateHeaderPhotos: (updates: Partial<HeaderPhotos>) => void;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  store,
  stats,
  isAdminUser,
  isCloudAdmin = false,
  authError,
  cloudSeeded,
  cloudSyncing,
  cloudError,
  onSignInAdmin,
  onSignOutAdmin,
  onSyncSeedToCloud,
  onApproveReport,
  onRejectReport,
  onEditReport,
  onDeleteReport,
  onAddReport,
  onAddPlace,
  onEditPlace,
  onUpdateHeaderPhotos,
}) => {
  const { t, isRtl } = useLanguage();
  const reducedMotion = usePrefersReducedMotion();
  const [demoAdminId, setDemoAdminId] = useState('hunza-demo');
  const [demoAdminPin, setDemoAdminPin] = useState('1234');
  const [demoAuthError, setDemoAuthError] = useState('');
  const [celebrationMsg, setCelebrationMsg] = useState<string>('');
  const [approvedConfirmation, setApprovedConfirmation] = useState<{
    spot: string;
    village: string;
    volunteerName?: string;
    newPoints?: number;
    badgeName?: string;
  } | null>(null);
  const [editingReport, setEditingReport] = useState<Report | null>(null);
  const [editSpot, setEditSpot] = useState('');
  const [editVillage, setEditVillage] = useState('');
  const [editLandmark, setEditLandmark] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editStatus, setEditStatus] = useState<ReportStatus>('not_cleaned');

  const [rejectingReportId, setRejectingReportId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');

  const [showAddReport, setShowAddReport] = useState(false);
  const [newSpot, setNewSpot] = useState('');
  const [newVillage, setNewVillage] = useState('Aliabad');
  const [newLandmark, setNewLandmark] = useState('');
  const [newNote, setNewNote] = useState('');
  const [newPhoto, setNewPhoto] = useState('');

  const [placeName, setPlaceName] = useState('');
  const [placeVillage, setPlaceVillage] = useState('Aliabad');
  const [editingPlace, setEditingPlace] = useState<Place | null>(null);

  const [reportFilter, setReportFilter] = useState<'all' | ReportStatus>('all');

  const volunteerMap = new Map(store.volunteers.map((v) => [v.id, v]));
  const waitingReports = store.reports.filter((r) => r.status === 'waiting_approval');
  const filteredReports = store.reports.filter(
    (r) => reportFilter === 'all' || r.status === reportFilter
  );

  const maxNotCleaned = Math.max(
    1,
    ...stats.notCleanedByVillage.map((v) => v.count)
  );

  const handleApprove = (report: Report) => {
    if (rejectingReportId === report.id) {
      setRejectingReportId(null);
      setRejectReason('');
      setRejectError('');
    }
    const res = onApproveReport(report.id);
    const vol = res.awardedVolunteerId ? volunteerMap.get(res.awardedVolunteerId) : undefined;
    const newPoints = vol ? vol.points + 10 : undefined;
    const localizedBadge = res.unlockedBadge
      ? res.unlockedBadge.id === 'lake_guardian'
        ? t.lakeGuardian
        : res.unlockedBadge.id === 'hunza_hero'
        ? t.hunzaHero
        : res.unlockedBadge.name
      : undefined;
    const badgeText = localizedBadge ? ` · ${localizedBadge}!` : '';
    setCelebrationMsg(
      vol
        ? `${report.spot} → ${t.cleaned}. ${vol.firstName} +10 ${t.ptsShort} (${newPoints} ${t.ptsShort})${badgeText}`
        : `${report.spot} → ${t.cleaned}.`
    );
    setApprovedConfirmation({
      spot: report.spot,
      village: report.village,
      volunteerName: vol?.firstName,
      newPoints,
      badgeName: localizedBadge,
    });
  };

  const handleConfirmReject = (reportId: string) => {
    if (!rejectReason.trim()) {
      setRejectError(t.rejectionReasonRequired);
      return;
    }
    onRejectReport(reportId, rejectReason.trim());
    setRejectingReportId(null);
    setRejectReason('');
    setRejectError('');
  };

  const openEditModal = (r: Report) => {
    setEditingReport(r);
    setEditSpot(r.spot);
    setEditVillage(r.village);
    setEditLandmark(r.landmark || '');
    setEditNote(r.note);
    setEditStatus(r.status);
  };

  const saveEditReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReport || !editSpot.trim()) return;
    onEditReport(editingReport.id, {
      spot: editSpot.trim(),
      village: editVillage,
      landmark: editLandmark.trim() || undefined,
      note: editNote.trim(),
      status: editStatus,
    });
    setEditingReport(null);
  };

  const handleAddReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSpot.trim()) return;
    const photo =
      newPhoto ||
      makeSampleScenePhoto(
        newVillage === 'Attabad' ? 'lake_litter' : 'litter',
        `Before · ${newSpot.trim()}`
      );
    onAddReport({
      spot: newSpot.trim(),
      village: newVillage,
      landmark: newLandmark.trim() || undefined,
      note: newNote.trim() || 'Added by admin.',
      beforePhoto: photo,
    });
    setNewSpot('');
    setNewLandmark('');
    setNewNote('');
    setNewPhoto('');
    setShowAddReport(false);
  };

  const handleSavePlace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!placeName.trim()) return;
    if (editingPlace) {
      onEditPlace(editingPlace.id, { name: placeName, village: placeVillage });
      setEditingPlace(null);
    } else {
      onAddPlace({ name: placeName, village: placeVillage });
    }
    setPlaceName('');
  };

  const handleExportCsv = () => {
    const csv = generateReportsCsv(store);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'clean-hunza-reports.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleHeaderPhotoUpload = async (
    key: keyof HeaderPhotos,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const dataUrl = await readAndResizeImageFile(file, 960);
    onUpdateHeaderPhotos({ [key]: dataUrl });
  };

  const APPROVED_CONFETTI = [
    { color: '#0F766E', tx: '-72px', rot: '-210deg', left: '22%' },
    { color: '#16A34A', tx: '-34px', rot: '180deg', left: '34%' },
    { color: '#F59E0B', tx: '14px', rot: '-160deg', left: '46%' },
    { color: '#0284C7', tx: '48px', rot: '220deg', left: '58%' },
    { color: '#10B981', tx: '76px', rot: '-260deg', left: '72%' },
    { color: '#F97316', tx: '-46px', rot: '280deg', left: '40%' },
    { color: '#22C55E', tx: '28px', rot: '-190deg', left: '54%' },
  ];

  if (approvedConfirmation) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12 flex flex-col justify-center min-h-[520px] animate-screen-in">
        <div
          role="status"
          aria-live="polite"
          className="relative overflow-hidden rounded-3xl bg-white border border-[#BBF7D0] p-7 text-center space-y-4 shadow-sm animate-card-up"
        >
          {!reducedMotion && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
              {APPROVED_CONFETTI.map((piece, idx) => (
                <span
                  key={idx}
                  className="animate-confetti-piece absolute top-3 h-2.5 w-2 rounded-sm"
                  style={
                    {
                      backgroundColor: piece.color,
                      left: piece.left,
                      '--tx': piece.tx,
                      '--rot': piece.rot,
                      animationDelay: `${idx * 40}ms`,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          )}

          <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#16A34A] text-white shadow-sm animate-badge-pop">
            <svg
              viewBox="0 0 24 24"
              className="h-9 w-9"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path className="animate-tick-draw" d="M5 13l4 4L19 7" />
            </svg>
          </div>

          <div className="relative space-y-2">
            <h2 className="font-display text-2xl font-bold text-[#14532D]">
              {t.cleanupApproved}
            </h2>
            <p className="text-sm text-[#17332B]/80">
              <strong className="font-semibold text-[#17332B]">{approvedConfirmation.spot}</strong> ·{' '}
              {approvedConfirmation.village} {t.markedCleanedIn}{' '}
              <span className="font-semibold text-[#15803D]">{t.cleaned}</span>.
            </p>
            {approvedConfirmation.volunteerName && (
              <div className="inline-flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3.5 py-2 text-xs font-semibold text-[#15803D]">
                <span>
                  {approvedConfirmation.volunteerName} {t.earnedPointsMsg}
                  {approvedConfirmation.newPoints !== undefined
                    ? ` (${approvedConfirmation.newPoints} ${t.ptsShort})`
                    : ''}
                </span>
                {approvedConfirmation.badgeName && (
                  <span className="text-[#0F766E]">
                    · {approvedConfirmation.badgeName}!
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="relative pt-2">
            <button
              type="button"
              onClick={() => setApprovedConfirmation(null)}
              className="w-full min-h-[48px] rounded-xl bg-[#0F766E] px-4 py-3 text-sm font-semibold text-white hover:bg-[#0D665F] transition-colors"
            >
              {t.backToAdminDashboard}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-6 animate-screen-in">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#17332B]">
            {t.adminDashboard}
          </h1>
          <p className="text-sm text-[#17332B]/70">
            {t.adminSub}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={!isAdminUser}
            onClick={() => setShowAddReport(true)}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0D665F] transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{t.addReport}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-[#17332B]/15 bg-white px-4 py-2 text-sm font-semibold text-[#17332B] hover:bg-[#EEF4F2] transition-colors whitespace-nowrap"
          >
            <Download className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
            <span>{t.exportCsv}</span>
          </button>
        </div>
      </div>

      {/* Demo Admin Authentication Bar */}
      {isAdminUser ? (
        <div className="rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <ShieldCheck className="h-5 w-5 text-[#15803D] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#14532D] truncate">
                {t.demoAdminSignedInAs}
              </p>
              {(authError || cloudError) && (
                <p className="text-xs text-[#DC2626] mt-0.5">{authError || cloudError}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isCloudAdmin && !cloudSeeded && (
              <button
                type="button"
                onClick={onSyncSeedToCloud}
                disabled={cloudSyncing}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0D665F] disabled:opacity-60"
              >
                <CloudUpload className="h-4 w-4" aria-hidden="true" />
                <span>{cloudSyncing ? t.syncingCloud : t.loadSampleCloud}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setDemoAuthError('');
                onSignOutAdmin();
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#17332B]/15 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#17332B] hover:bg-[#EEF4F2]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.signOut}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-start gap-2.5 min-w-0">
              <Lock className="h-5 w-5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#92400E]">
                  {t.adminSignInRequired}
                </p>
                <p className="text-xs text-[#92400E]/80">{t.sampleData}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setDemoAdminId('hunza-demo');
                setDemoAdminPin('1234');
                setDemoAuthError('');
                onSignInAdmin('hunza-demo', '1234');
              }}
              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-[#0F766E] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#0D665F] transition-colors whitespace-nowrap"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>{t.demoAdminQuickBtn}</span>
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = onSignInAdmin(demoAdminId, demoAdminPin);
              if (res.error) {
                setDemoAuthError(t.demoAdminInvalid);
              } else {
                setDemoAuthError('');
              }
            }}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end pt-1 border-t border-[#FDE68A]"
          >
            <div className="sm:col-span-5">
              <label
                htmlFor="demo-admin-id"
                className="block text-xs font-medium text-[#17332B] mb-1"
              >
                {t.demoAdminIdLabel}
              </label>
              <input
                id="demo-admin-id"
                type="text"
                value={demoAdminId}
                onChange={(e) => {
                  setDemoAdminId(e.target.value);
                  setDemoAuthError('');
                }}
                placeholder="hunza-demo"
                className="w-full min-h-[42px] rounded-xl border border-[#17332B]/15 bg-white px-3 py-1.5 text-sm text-[#17332B] focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-4">
              <label
                htmlFor="demo-admin-pin"
                className="block text-xs font-medium text-[#17332B] mb-1"
              >
                {t.demoAdminPinLabel}
              </label>
              <input
                id="demo-admin-pin"
                type="text"
                inputMode="numeric"
                value={demoAdminPin}
                onChange={(e) => {
                  setDemoAdminPin(e.target.value);
                  setDemoAuthError('');
                }}
                placeholder="1234"
                className="w-full min-h-[42px] rounded-xl border border-[#17332B]/15 bg-white px-3 py-1.5 text-sm font-mono-num text-[#17332B] focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-xl border border-[#0F766E] bg-white px-4 py-1.5 text-sm font-semibold text-[#0F766E] hover:bg-[#0F766E]/10 transition-colors"
              >
                {t.adminSignInBtn}
              </button>
            </div>
          </form>

          {(demoAuthError || authError || cloudError) && (
            <p role="alert" className="text-xs font-medium text-[#DC2626]">
              {demoAuthError || authError || cloudError}
            </p>
          )}
        </div>
      )}

      {/* Approval Celebration Banner */}
      <ApprovalCelebration
        visible={Boolean(celebrationMsg)}
        message={celebrationMsg}
      />

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="rounded-2xl bg-white border border-[#17332B]/10 p-4 shadow-2xs">
          <p className="text-xs font-medium text-[#17332B]/70">{t.totalReports}</p>
          <p className="mt-1 font-display text-3xl font-bold text-[#17332B]">
            <CountUpNumber value={stats.totalReports} />
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#FECACA] p-4 shadow-2xs">
          <p className="text-xs font-medium text-[#DC2626]">{t.notCleaned}</p>
          <p className="mt-1 font-display text-3xl font-bold text-[#DC2626]">
            <CountUpNumber value={stats.notCleanedCount} />
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#FDE68A] p-4 shadow-2xs">
          <p className="text-xs font-medium text-[#B45309]">{t.waitingApproval}</p>
          <p className="mt-1 font-display text-3xl font-bold text-[#D97706]">
            <CountUpNumber value={stats.waitingApprovalCount} />
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#BBF7D0] p-4 shadow-2xs">
          <p className="text-xs font-medium text-[#15803D]">{t.cleaned}</p>
          <p className="mt-1 font-display text-3xl font-bold text-[#16A34A]">
            <CountUpNumber value={stats.cleanedCount} />
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#17332B]/10 p-4 shadow-2xs col-span-2 sm:col-span-1">
          <p className="text-xs font-medium text-[#17332B]/70">{t.volunteers}</p>
          <p className="mt-1 font-display text-3xl font-bold text-[#0F766E]">
            <CountUpNumber value={stats.volunteersCount} />
          </p>
        </div>
      </div>

      {/* Waiting Approval Section + Village Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Approval Queue */}
        <section
          aria-label={t.waitingApprovalQueue}
          className="lg:col-span-7 rounded-2xl bg-white border border-[#17332B]/10 p-5 space-y-4 shadow-2xs"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#17332B]">
              {t.waitingApprovalQueue} ({waitingReports.length})
            </h2>
            <span className="text-xs text-[#17332B]/65">
              {t.approveAwardsNote}
            </span>
          </div>

          {waitingReports.length === 0 ? (
            <div className="rounded-xl bg-[#EEF4F2]/70 p-6 text-center text-sm text-[#17332B]/70">
              {t.allReviewed}
            </div>
          ) : (
            <div className="space-y-4">
              {waitingReports.map((report) => {
                const vol = report.submittedByVolunteerId
                  ? volunteerMap.get(report.submittedByVolunteerId)
                  : undefined;
                const isRejecting = rejectingReportId === report.id;
                return (
                  <div
                    key={report.id}
                    className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB]/45 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <h3 className="font-display text-base font-bold text-[#17332B]">
                          {report.spot}
                        </h3>
                        <p className="text-xs text-[#17332B]/70">
                          {report.village} · {t.submittedBy}{' '}
                          <strong className="font-semibold text-[#17332B]">
                            {vol ? `${vol.firstName} (${vol.points} ${t.ptsShort})` : t.volunteers}
                          </strong>
                        </p>
                        {(report.landmark || report.location) && (
                          <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-[#17332B]/80">
                            {report.landmark && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-white/80 px-2 py-0.5 border border-[#17332B]/10">
                                <MapPin className="h-3 w-3 text-[#0F766E]" aria-hidden="true" />
                                {report.landmark}
                              </span>
                            )}
                            {report.location && (
                              <a
                                href={`https://www.google.com/maps?q=${report.location.lat},${report.location.lng}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-md bg-white/80 px-2 py-0.5 border border-[#0F766E]/25 text-[#0F766E] font-medium hover:underline"
                              >
                                <Compass className="h-3 w-3" aria-hidden="true" />
                                <span dir="ltr" className="font-mono-num">
                                  {report.location.lat.toFixed(4)}, {report.location.lng.toFixed(4)}
                                </span>
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                      <StatusLabel status={report.status} compact />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-[11px] font-semibold text-[#17332B]/65 mb-1">
                          {t.beforeLabel}
                        </p>
                        <img
                          src={report.beforePhoto}
                          alt={`${t.beforeLabel} · ${report.spot}`}
                          className="h-32 w-full rounded-xl object-cover border border-[#17332B]/10"
                        />
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold text-[#15803D] mb-1">
                          {t.afterLabel}
                        </p>
                        {report.afterPhoto ? (
                          <img
                            src={report.afterPhoto}
                            alt={`${t.afterLabel} · ${report.spot}`}
                            className="h-32 w-full rounded-xl object-cover border border-[#BBF7D0]"
                          />
                        ) : (
                          <div className="h-32 w-full rounded-xl bg-[#EEF4F2] flex items-center justify-center text-xs text-[#17332B]/60">
                            {t.noAfterPhoto}
                          </div>
                        )}
                      </div>
                    </div>

                    {isRejecting ? (
                      <div className="rounded-xl border border-[#FECACA] bg-white p-3 space-y-2.5">
                        <label
                          htmlFor={`reject-reason-${report.id}`}
                          className="block text-xs font-semibold text-[#991B1B]"
                        >
                          {t.rejectionReasonPrompt}
                        </label>
                        <input
                          id={`reject-reason-${report.id}`}
                          type="text"
                          value={rejectReason}
                          onChange={(e) => {
                            setRejectReason(e.target.value);
                            setRejectError('');
                          }}
                          placeholder={t.rejectionPlaceholder}
                          className="w-full min-h-[42px] rounded-xl border border-[#FECACA] px-3 py-2 text-sm text-[#17332B] focus:border-[#DC2626] focus:outline-none"
                        />
                        {rejectError && (
                          <p role="alert" className="text-xs font-medium text-[#DC2626]">
                            {rejectError}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleConfirmReject(report.id)}
                            className="min-h-[40px] flex-1 rounded-xl bg-[#DC2626] px-3 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C]"
                          >
                            {t.confirmReject}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingReportId(null);
                              setRejectReason('');
                              setRejectError('');
                            }}
                            className="min-h-[40px] rounded-xl border border-[#17332B]/15 px-3 py-2 text-xs font-semibold text-[#17332B]"
                          >
                            {t.cancel}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2.5 pt-1">
                        <button
                          type="button"
                          disabled={!isAdminUser}
                          onClick={() => handleApprove(report)}
                          className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#15803D] transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                          <span>{t.approve} {report.spot}</span>
                        </button>
                        <button
                          type="button"
                          disabled={!isAdminUser}
                          onClick={() => {
                            setRejectingReportId(report.id);
                            setRejectReason('');
                            setRejectError('');
                          }}
                          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#DC2626]/30 bg-white px-4 py-2 text-sm font-semibold text-[#DC2626] hover:bg-[#FEF2F2] transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                          <span>{t.reject}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Not-Cleaned Chart by Village */}
        <section
          aria-label={t.notCleanedByVillage}
          className="lg:col-span-5 rounded-2xl bg-white border border-[#17332B]/10 p-5 space-y-4 shadow-2xs"
        >
          <div>
            <h2 className="font-display text-lg font-bold text-[#17332B]">
              {t.notCleanedByVillage}
            </h2>
            <p className="text-xs text-[#17332B]/65">
              {t.notCleanedChartSub}
            </p>
          </div>

          {stats.notCleanedByVillage.length === 0 ? (
            <p className="text-sm text-[#15803D] bg-[#F0FDF4] rounded-xl p-4">
              {t.allCleanMessage}
            </p>
          ) : (
            <div className="space-y-3">
              {stats.notCleanedByVillage.map((row) => {
                const pct = Math.round((row.count / maxNotCleaned) * 100);
                return (
                  <div key={row.village} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-[#17332B]">{row.village}</span>
                      <span className="font-mono-num font-semibold text-[#DC2626]">
                        {row.count}
                      </span>
                    </div>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-[#EEF4F2]">
                      <div
                        className={`h-full rounded-full bg-[#DC2626] transition-transform duration-500 ${
                          isRtl ? 'origin-right' : 'origin-left'
                        }`}
                        style={{ transform: `scaleX(${Math.max(0.06, pct / 100)})` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Recent Reports & Places Management */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Recent Reports */}
        <section
          aria-label={t.recentReports}
          className="lg:col-span-8 rounded-2xl bg-white border border-[#17332B]/10 p-5 space-y-4 shadow-2xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-[#17332B]">
              {t.recentReports} ({filteredReports.length})
            </h2>
            <div className="flex flex-wrap gap-1.5">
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
                  onClick={() => setReportFilter(tab.id)}
                  className={`min-h-[36px] rounded-xl px-3 py-1 text-xs font-semibold border transition-colors ${
                    reportFilter === tab.id
                      ? 'border-[#0F766E] bg-[#0F766E] text-white'
                      : 'border-[#17332B]/12 bg-[#EEF4F2]/60 text-[#17332B] hover:border-[#0F766E]/40'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-[#17332B]/8 max-h-[520px] overflow-y-auto pr-1">
            {filteredReports.slice(0, 25).map((report) => {
              const vol = report.cleanedByVolunteerId
                ? volunteerMap.get(report.cleanedByVolunteerId)
                : report.submittedByVolunteerId
                ? volunteerMap.get(report.submittedByVolunteerId)
                : undefined;

              return (
                <div
                  key={report.id}
                  className="py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <img
                      src={report.beforePhoto}
                      alt={report.spot}
                      className="h-12 w-16 shrink-0 rounded-xl object-cover bg-[#EEF4F2]"
                    />
                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold text-[#17332B] truncate">
                        {report.spot}
                      </p>
                      <p className="text-xs text-[#17332B]/65 truncate">
                        {report.village}
                        {report.landmark ? ` · ${report.landmark}` : ''}
                        {vol ? ` · ${vol.firstName}` : ''}
                      </p>
                      {report.location && (
                        <a
                          href={`https://www.google.com/maps?q=${report.location.lat},${report.location.lng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F766E] hover:underline"
                        >
                          <Compass className="h-3 w-3" aria-hidden="true" />
                          <span dir="ltr" className="font-mono-num">
                            {report.location.lat.toFixed(4)}, {report.location.lng.toFixed(4)}
                          </span>
                        </a>
                      )}
                      {report.rejectionReason && (
                        <p className="text-[11px] font-medium text-[#DC2626] truncate">
                          {t.reject}: {report.rejectionReason}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {report.pendingUpload && <WaitingToUploadBadge compact />}
                    <div
                      className={`rounded-lg border px-2 py-1 ${getStatusSurfaceClass(
                        report.status
                      )}`}
                    >
                      <StatusLabel status={report.status} compact />
                    </div>
                    <button
                      type="button"
                      disabled={!isAdminUser}
                      aria-label={`${t.editReport} ${report.spot}`}
                      onClick={() => openEditModal(report)}
                      className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-[#17332B]/12 text-[#17332B] hover:bg-[#EEF4F2] disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Edit3 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={!isAdminUser}
                      aria-label={`Delete ${report.spot}`}
                      onClick={() => onDeleteReport(report.id)}
                      className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl border border-[#FECACA] text-[#DC2626] hover:bg-[#FEF2F2] disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Places Manager + Header Photos */}
        <div className="lg:col-span-4 space-y-6">
          <section
            aria-label={t.placesTitle}
            className="rounded-2xl bg-white border border-[#17332B]/10 p-5 space-y-4 shadow-2xs"
          >
            <div>
              <h2 className="font-display text-lg font-bold text-[#17332B]">
                {t.placesTitle} ({store.places.length})
              </h2>
              <p className="text-xs text-[#17332B]/65">
                {t.placesSub}
              </p>
            </div>

            <form onSubmit={handleSavePlace} className="space-y-2.5">
              <div>
                <label htmlFor="place-name" className="block text-xs font-medium text-[#17332B] mb-1">
                  {editingPlace ? t.editPlaceName : t.newPlaceName}
                </label>
                <input
                  id="place-name"
                  type="text"
                  value={placeName}
                  onChange={(e) => setPlaceName(e.target.value)}
                  placeholder="e.g., Eagle Nest Viewpoint"
                  className="w-full min-h-[44px] rounded-xl border border-[#17332B]/15 px-3 py-2 text-sm text-[#17332B] focus:border-[#0F766E] focus:outline-none"
                />
              </div>

              <VillageSelect
                id="place-village"
                label={t.village}
                value={placeVillage}
                onChange={setPlaceVillage}
              />

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={!isAdminUser}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#0F766E] px-3 py-2 text-sm font-semibold text-white hover:bg-[#0D665F] disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {editingPlace ? t.savePlace : t.addPlace}
                </button>
                {editingPlace && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPlace(null);
                      setPlaceName('');
                    }}
                    className="min-h-[44px] rounded-xl border border-[#17332B]/15 px-3 py-2 text-sm font-medium text-[#17332B]"
                  >
                    {t.cancel}
                  </button>
                )}
              </div>
            </form>

            <div className="divide-y divide-[#17332B]/8 max-h-56 overflow-y-auto">
              {store.places.map((place) => (
                <div key={place.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#17332B] truncate flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#0F766E] shrink-0" aria-hidden="true" />
                      <span className="truncate">{place.name}</span>
                    </p>
                    <p className="text-xs text-[#17332B]/60 px-5">{place.village}</p>
                  </div>
                  <button
                    type="button"
                    disabled={!isAdminUser}
                    aria-label={`${t.editPlaceName} ${place.name}`}
                    onClick={() => {
                      setEditingPlace(place);
                      setPlaceName(place.name);
                      setPlaceVillage(place.village);
                    }}
                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-[#0F766E] hover:bg-[#EEF4F2] disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Optional Custom Hunza Header Photos */}
          <section
            aria-label={t.headerPhotosTitle}
            className="rounded-2xl bg-white border border-[#17332B]/10 p-5 space-y-3.5 shadow-2xs"
          >
            <div>
              <h2 className="font-display text-base font-bold text-[#17332B] flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-[#0F766E]" aria-hidden="true" />
                <span>{t.headerPhotosTitle}</span>
              </h2>
              <p className="text-xs text-[#17332B]/65 mt-0.5">
                {t.headerPhotosSub}
              </p>
            </div>

            {(
              [
                { key: 'welcome', label: t.welcomeBannerLabel },
                { key: 'report', label: t.reportHeaderLabel },
                { key: 'public', label: t.publicHeaderLabel },
              ] as const
            ).map(({ key, label }) => {
              const current = store.headerPhotos?.[key];
              return (
                <div
                  key={key}
                  className="rounded-xl border border-[#17332B]/10 bg-[#EEF4F2]/50 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#17332B]">{label}</span>
                    {current && (
                      <button
                        type="button"
                        disabled={!isAdminUser}
                        onClick={() => onUpdateHeaderPhotos({ [key]: undefined })}
                        className="text-[11px] font-semibold text-[#0F766E] hover:underline disabled:opacity-40"
                      >
                        {t.resetPhoto}
                      </button>
                    )}
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={!isAdminUser}
                    aria-label={label}
                    onChange={(e) => handleHeaderPhotoUpload(key, e)}
                    className="w-full text-xs text-[#17332B] disabled:opacity-45"
                  />
                </div>
              );
            })}
          </section>
        </div>
      </div>

      {/* Edit Report Modal */}
      {editingReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.editReport}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#17332B]/50 p-4"
        >
          <form
            onSubmit={saveEditReport}
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#17332B]">
                {t.editReport}
              </h3>
              <button
                type="button"
                aria-label={t.cancel}
                onClick={() => setEditingReport(null)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full hover:bg-[#EEF4F2]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label htmlFor="edit-spot" className="block text-sm font-medium text-[#17332B] mb-1">
                {t.spotName}
              </label>
              <input
                id="edit-spot"
                type="text"
                value={editSpot}
                onChange={(e) => setEditSpot(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-[#17332B]/15 px-3 py-2 text-sm"
              />
            </div>

            <VillageSelect
              id="edit-village"
              label={t.village}
              value={editVillage}
              onChange={setEditVillage}
            />

            <div>
              <label htmlFor="edit-landmark" className="block text-sm font-medium text-[#17332B] mb-1">
                {t.landmark}
              </label>
              <input
                id="edit-landmark"
                type="text"
                value={editLandmark}
                onChange={(e) => setEditLandmark(e.target.value)}
                placeholder={t.landmarkPlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-[#17332B]/15 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="edit-status" className="block text-sm font-medium text-[#17332B] mb-1">
                Status
              </label>
              <select
                id="edit-status"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as ReportStatus)}
                className="w-full min-h-[44px] rounded-xl border border-[#17332B]/15 bg-white px-3 py-2 text-sm"
              >
                <option value="not_cleaned">{t.notCleaned}</option>
                <option value="waiting_approval">{t.waitingApproval}</option>
                <option value="cleaned">{t.cleaned}</option>
              </select>
            </div>

            <div>
              <label htmlFor="edit-note" className="block text-sm font-medium text-[#17332B] mb-1">
                {t.noteLabel}
              </label>
              <textarea
                id="edit-note"
                rows={2}
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                className="w-full rounded-xl border border-[#17332B]/15 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-xl bg-[#0F766E] text-sm font-semibold text-white hover:bg-[#0D665F]"
              >
                {t.saveChanges}
              </button>
              <button
                type="button"
                onClick={() => setEditingReport(null)}
                className="min-h-[44px] rounded-xl border border-[#17332B]/15 px-4 text-sm font-medium"
              >
                {t.cancel}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Report Modal */}
      {showAddReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.addReport}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#17332B]/50 p-4"
        >
          <form
            onSubmit={handleAddReportSubmit}
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#17332B]">
                {t.addReport}
              </h3>
              <button
                type="button"
                aria-label={t.cancel}
                onClick={() => setShowAddReport(false)}
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full hover:bg-[#EEF4F2]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label htmlFor="admin-new-spot" className="block text-sm font-medium text-[#17332B] mb-1">
                {t.spotName}
              </label>
              <input
                id="admin-new-spot"
                type="text"
                required
                value={newSpot}
                onChange={(e) => setNewSpot(e.target.value)}
                placeholder="e.g., Ganish Watchtower"
                className="w-full min-h-[44px] rounded-xl border border-[#17332B]/15 px-3 py-2 text-sm"
              />
            </div>

            <VillageSelect
              id="admin-new-village"
              label={t.village}
              value={newVillage}
              onChange={setNewVillage}
            />

            <div>
              <label htmlFor="admin-new-landmark" className="block text-sm font-medium text-[#17332B] mb-1">
                {t.landmark}
              </label>
              <input
                id="admin-new-landmark"
                type="text"
                value={newLandmark}
                onChange={(e) => setNewLandmark(e.target.value)}
                placeholder={t.landmarkPlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-[#17332B]/15 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="admin-new-note" className="block text-sm font-medium text-[#17332B] mb-1">
                {t.noteLabel}
              </label>
              <textarea
                id="admin-new-note"
                rows={2}
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder={t.notePlaceholder}
                className="w-full rounded-xl border border-[#17332B]/15 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="admin-new-photo" className="block text-sm font-medium text-[#17332B] mb-1">
                {t.litterPhoto}
              </label>
              <input
                id="admin-new-photo"
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) setNewPhoto(await readAndResizeImageFile(file));
                }}
                className="w-full text-xs text-[#17332B]"
              />
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-xl bg-[#0F766E] text-sm font-semibold text-white hover:bg-[#0D665F]"
              >
                {t.createReport}
              </button>
              <button
                type="button"
                onClick={() => setShowAddReport(false)}
                className="min-h-[44px] rounded-xl border border-[#17332B]/15 px-4 text-sm font-medium"
              >
                {t.cancel}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
