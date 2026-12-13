import React, { useState } from 'react';
import { AlertTriangle, Camera, Crosshair, MapPin, Sparkles, UserPlus, X } from 'lucide-react';
import { HunzaIllustration } from '../HunzaIllustration';
import { VillageSelect } from '../VillageSelect';
import { GeoPin, Place, Report, Volunteer } from '../../types';
import { makeSampleScenePhoto, readAndResizeImageFile } from '../../utils/imageHelpers';
import { findPotentialDuplicateReports } from '../../utils/storeLogic';
import { useLanguage } from '../../i18n/translations';
import { StatusLabel, WaitingToUploadBadge } from '../MotionPrimitives';

interface ReportScreenProps {
  places: Place[];
  reports: Report[];
  headerPhoto?: string;
  activeVolunteer: Volunteer | null;
  onSubmitReport: (input: {
    spot: string;
    village: string;
    landmark?: string;
    location?: GeoPin;
    note: string;
    beforePhoto: string;
  }) => Report;
  onOpenRegister: () => void;
  onViewSpots: () => void;
  onSelectExistingSpot: (reportId: string) => void;
}

export const ReportScreen: React.FC<ReportScreenProps> = ({
  places,
  reports,
  headerPhoto,
  activeVolunteer,
  onSubmitReport,
  onOpenRegister,
  onViewSpots,
  onSelectExistingSpot,
}) => {
  const { t } = useLanguage();
  const [village, setVillage] = useState(activeVolunteer?.village || 'Aliabad');
  const [spot, setSpot] = useState('');
  const [landmark, setLandmark] = useState('');
  const [location, setLocation] = useState<GeoPin | undefined>(undefined);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'loading' | 'pinned' | 'unavailable'>('idle');
  const [note, setNote] = useState('');
  const [beforePhoto, setBeforePhoto] = useState<string>('');
  const [error, setError] = useState('');
  const [duplicateMatches, setDuplicateMatches] = useState<Report[]>([]);
  const [submittedReport, setSubmittedReport] = useState<Report | null>(null);

  const villagePlaces = places.filter((p) => p.village === village);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readAndResizeImageFile(file);
      setBeforePhoto(dataUrl);
      setError('');
    } catch {
      setError('Could not load the selected photo.');
    }
  };

  const handleUseDemoSnap = () => {
    const label = spot.trim() ? `Before · ${spot.trim()}` : `Before · ${village}`;
    setBeforePhoto(makeSampleScenePhoto(village === 'Attabad' ? 'lake_litter' : 'litter', label));
    setError('');
  };

  const handlePinLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('unavailable');
      return;
    }
    setGpsStatus('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
          accuracy: Math.round(pos.coords.accuracy),
        });
        setGpsStatus('pinned');
      },
      () => {
        setLocation(undefined);
        setGpsStatus('unavailable');
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 }
    );
  };

  const finalizeSubmit = () => {
    const created = onSubmitReport({
      spot: spot.trim(),
      village,
      landmark: landmark.trim() || undefined,
      location,
      note: note.trim() || 'Litter spotted here.',
      beforePhoto,
    });
    setSubmittedReport(created);
    setSpot('');
    setLandmark('');
    setLocation(undefined);
    setGpsStatus('idle');
    setNote('');
    setBeforePhoto('');
    setError('');
    setDuplicateMatches([]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!beforePhoto) {
      setError(t.errNoPhoto);
      return;
    }
    if (!spot.trim()) {
      setError(t.errNoSpot);
      return;
    }
    setError('');

    const matches = findPotentialDuplicateReports(
      { reports, volunteers: [], places, lastUpdatedAt: '' },
      { village, spot: spot.trim(), landmark: landmark.trim(), location }
    );

    if (matches.length > 0 && duplicateMatches.length === 0) {
      setDuplicateMatches(matches);
      return;
    }

    finalizeSubmit();
  };

  if (submittedReport) {
    const liveSubmitted =
      reports.find((r) => r.id === submittedReport.id) || submittedReport;

    return (
      <div className="animate-screen-in p-4 flex flex-col justify-center min-h-[480px]">
        <div
          role="status"
          aria-live="polite"
          className="rounded-3xl bg-white border border-[#BBF7D0] p-6 text-center space-y-4 shadow-xs animate-card-up"
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#16A34A] text-white shadow-sm animate-badge-pop">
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

          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-bold text-[#14532D]">
              {t.reportSubmitted}
            </h2>
            <p className="text-sm text-[#17332B]/80">
              <strong className="font-semibold text-[#17332B]">{liveSubmitted.spot}</strong> ·{' '}
              {liveSubmitted.village} {t.markedNotCleanedIn}{' '}
              <span className="font-medium text-[#DC2626]">{t.notCleaned}</span>.
            </p>
            {liveSubmitted.pendingUpload && (
              <div className="pt-1 flex flex-col items-center gap-1">
                <WaitingToUploadBadge />
                <p className="text-[11px] text-[#0369A1]">{t.offlineBanner}</p>
              </div>
            )}
            {liveSubmitted.landmark && (
              <p className="text-xs text-[#17332B]/70">
                {t.landmarkTag}: {liveSubmitted.landmark}
              </p>
            )}
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={onViewSpots}
              className="w-full min-h-[48px] rounded-xl bg-[#0F766E] px-4 py-3 text-sm font-semibold text-white hover:bg-[#0D665F] transition-colors"
            >
              {t.viewInSpots}
            </button>
            <button
              type="button"
              onClick={() => setSubmittedReport(null)}
              className="w-full min-h-[44px] rounded-xl border border-[#17332B]/15 bg-white px-4 py-2.5 text-sm font-semibold text-[#17332B] hover:bg-[#EEF4F2] transition-colors"
            >
              {t.reportAnother}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-screen-in pb-4">
      <div className="relative">
        <HunzaIllustration variant="report" photoUrl={headerPhoto} />
        <div className="absolute inset-0 bg-gradient-to-t from-[#17332B]/75 via-[#17332B]/25 to-transparent flex items-end px-4 pb-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white">{t.reportLitter}</h2>
            <p className="text-xs text-white/90">{t.reportSub}</p>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <form onSubmit={handleSubmit} className="space-y-3.5 bg-white rounded-2xl p-4 border border-[#17332B]/8 shadow-xs">
          {/* Photo upload */}
          <div>
            <span className="block text-sm font-medium text-[#17332B] mb-1.5">
              {t.litterPhoto}
            </span>
            {beforePhoto ? (
              <div className="relative overflow-hidden rounded-xl border border-[#17332B]/15">
                <img
                  src={beforePhoto}
                  alt={t.litterPhoto}
                  className="w-full h-36 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setBeforePhoto('')}
                  className="absolute top-2 end-2 min-h-[34px] rounded-lg bg-[#17332B]/80 px-2.5 py-1 text-xs font-medium text-white hover:bg-[#17332B]"
                >
                  {t.replacePhoto}
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <label
                  htmlFor="report-photo-input"
                  className="flex flex-col items-center justify-center min-h-[104px] rounded-xl border-2 border-dashed border-[#0F766E]/35 bg-[#EEF4F2]/60 px-4 py-4 text-center cursor-pointer hover:bg-[#EEF4F2] transition-colors"
                >
                  <Camera className="h-7 w-7 text-[#0F766E] mb-1" aria-hidden="true" />
                  <span className="text-sm font-medium text-[#17332B]">{t.tapAddPhoto}</span>
                  <span className="text-xs text-[#17332B]/65">{t.photoHint}</span>
                  <input
                    id="report-photo-input"
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="sr-only"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleUseDemoSnap}
                  className="w-full min-h-[42px] rounded-xl border border-[#0F766E]/25 bg-[#F0FDF9] px-3 py-2 text-xs font-medium text-[#0F766E] flex items-center justify-center gap-1.5 hover:bg-[#E1F7F0] transition-colors"
                >
                  <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.snapDemoPhoto}</span>
                </button>
              </div>
            )}
          </div>

          <VillageSelect
            id="report-village"
            label={t.village}
            value={village}
            onChange={(v) => {
              setVillage(v);
              setDuplicateMatches([]);
            }}
          />

          <div>
            <label htmlFor="report-spot" className="block text-sm font-medium text-[#17332B] mb-1.5">
              {t.spotName}
            </label>
            <input
              id="report-spot"
              type="text"
              list="village-places-suggestions"
              value={spot}
              onChange={(e) => {
                setSpot(e.target.value);
                setDuplicateMatches([]);
              }}
              placeholder={t.spotPlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-[#17332B]/15 bg-white px-3.5 py-2.5 text-sm text-[#17332B] placeholder:text-[#17332B]/45 focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
            />
            <datalist id="village-places-suggestions">
              {villagePlaces.map((p) => (
                <option key={p.id} value={p.name} />
              ))}
            </datalist>
            {villagePlaces.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {villagePlaces.slice(0, 3).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSpot(p.name);
                      setDuplicateMatches([]);
                    }}
                    className="rounded-lg bg-[#EEF4F2] px-2.5 py-1 text-xs text-[#17332B] hover:bg-[#0F766E]/15 transition-colors"
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Landmark Field */}
          <div>
            <label htmlFor="report-landmark" className="block text-sm font-medium text-[#17332B] mb-1.5">
              {t.landmark}
            </label>
            <input
              id="report-landmark"
              type="text"
              value={landmark}
              onChange={(e) => {
                setLandmark(e.target.value);
                setDuplicateMatches([]);
              }}
              placeholder={t.landmarkPlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-[#17332B]/15 bg-white px-3.5 py-2.5 text-sm text-[#17332B] placeholder:text-[#17332B]/45 focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
            />
          </div>

          {/* Optional GPS Pin */}
          <div className="space-y-1.5">
            <span className="block text-sm font-medium text-[#17332B]">
              {t.locationOptional}
            </span>
            {location ? (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-3 py-2.5">
                <div className="flex items-center gap-2 min-w-0 text-xs text-[#14532D]">
                  <MapPin className="h-4 w-4 text-[#16A34A] shrink-0" aria-hidden="true" />
                  <span className="font-mono-num truncate">
                    {t.gpsPinned}: {location.lat}, {location.lng}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLocation(undefined);
                    setGpsStatus('idle');
                  }}
                  aria-label={t.removePin}
                  className="min-h-[34px] inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-[#17332B] border border-[#17332B]/15 shrink-0"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.removePin}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handlePinLocation}
                disabled={gpsStatus === 'loading'}
                className="w-full min-h-[44px] rounded-xl border border-[#17332B]/15 bg-[#EEF4F2]/60 px-3.5 py-2 text-sm font-medium text-[#17332B] flex items-center justify-center gap-2 hover:bg-[#EEF4F2] disabled:opacity-60 transition-colors"
              >
                <Crosshair className="h-4 w-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                <span>{gpsStatus === 'loading' ? t.locatingGps : t.pinMyLocation}</span>
              </button>
            )}
            {gpsStatus === 'unavailable' && (
              <p className="text-xs text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] rounded-xl px-3 py-2">
                {t.gpsUnavailable}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="report-note" className="block text-sm font-medium text-[#17332B] mb-1.5">
              {t.noteLabel}
            </label>
            <textarea
              id="report-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.notePlaceholder}
              className="w-full rounded-xl border border-[#17332B]/15 bg-white px-3.5 py-2.5 text-sm text-[#17332B] placeholder:text-[#17332B]/45 focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          {/* Duplicate Check Warning */}
          {duplicateMatches.length > 0 && (
            <div
              role="alert"
              className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 space-y-2.5 animate-card-up"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-5 w-5 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1 text-xs text-[#92400E]">
                  <p className="font-bold text-sm text-[#78350F]">{t.duplicateTitle}</p>
                  <p>{t.duplicateBody}</p>
                </div>
              </div>

              <div className="space-y-1.5">
                {duplicateMatches.slice(0, 2).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectExistingSpot(m.id)}
                    className="w-full rounded-xl bg-white border border-[#FDE68A] p-2.5 text-start flex items-center justify-between gap-2 hover:border-[#D97706]"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#17332B] truncate">{m.spot}</p>
                      {m.landmark && (
                        <p className="text-[11px] text-[#17332B]/65 truncate">{m.landmark}</p>
                      )}
                    </div>
                    <StatusLabel status={m.status} compact />
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={finalizeSubmit}
                  className="min-h-[42px] rounded-xl bg-[#D97706] px-3 py-2 text-xs font-semibold text-white hover:bg-[#B45309]"
                >
                  {t.reportAnyway}
                </button>
                <button
                  type="button"
                  onClick={() => onSelectExistingSpot(duplicateMatches[0].id)}
                  className="min-h-[42px] rounded-xl border border-[#D97706]/35 bg-white px-3 py-2 text-xs font-semibold text-[#92400E]"
                >
                  {t.viewExistingSpot}
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#0F766E] px-4 py-3 text-sm font-semibold text-white hover:bg-[#0D665F] active:scale-[0.99] transition-all"
          >
            {t.sendReport}
          </button>
        </form>

        <button
          type="button"
          onClick={onOpenRegister}
          className="w-full min-h-[48px] rounded-2xl border border-[#0F766E]/30 bg-white px-4 py-3 text-sm font-semibold text-[#0F766E] flex items-center justify-center gap-2 hover:bg-[#0F766E]/5 transition-colors"
        >
          <UserPlus className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>
            {activeVolunteer ? `${t.signedInAs} ${activeVolunteer.firstName}` : t.registerVolunteer}
          </span>
        </button>
      </div>
    </div>
  );
};
