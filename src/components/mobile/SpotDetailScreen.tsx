import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Navigation,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { Report, Volunteer } from '../../types';
import { StatusLabel, WaitingToUploadBadge, getStatusSurfaceClass } from '../MotionPrimitives';
import { makeSampleScenePhoto, readAndResizeImageFile } from '../../utils/imageHelpers';
import { useLanguage } from '../../i18n/translations';

interface SpotDetailScreenProps {
  report: Report | undefined;
  activeVolunteer: Volunteer | null;
  volunteers: Volunteer[];
  onBack: () => void;
  onSubmitAfterPhoto: (reportId: string, volunteerId: string, afterPhoto: string) => void;
  onOpenAuth: () => void;
}

export const SpotDetailScreen: React.FC<SpotDetailScreenProps> = ({
  report,
  activeVolunteer,
  volunteers,
  onBack,
  onSubmitAfterPhoto,
  onOpenAuth,
}) => {
  const { t, isRtl } = useLanguage();
  const [afterPhoto, setAfterPhoto] = useState('');
  const [error, setError] = useState('');
  const [justSubmitted, setJustSubmitted] = useState(false);

  if (!report) {
    return (
      <div className="p-4 space-y-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-[#0F766E]"
        >
          <ArrowLeft className={`h-4 w-4 ${isRtl ? 'rotate-180' : ''}`} aria-hidden="true" />
          <span>{t.backToSpots}</span>
        </button>
        <p className="text-sm text-[#17332B]/70">{t.noSpotsMatch}</p>
      </div>
    );
  }

  const submittedVolunteer = volunteers.find(
    (v) => v.id === (report.cleanedByVolunteerId || report.submittedByVolunteerId)
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readAndResizeImageFile(file);
      setAfterPhoto(dataUrl);
      setError('');
    } catch {
      setError('Could not load image file.');
    }
  };

  const handleUseDemoAfterSnap = () => {
    const variant = report.village === 'Attabad' ? 'lake_cleaned' : 'cleaned';
    setAfterPhoto(makeSampleScenePhoto(variant, `After · ${report.spot}`));
    setError('');
  };

  const handleUploadSubmit = () => {
    if (!activeVolunteer) {
      setError(t.errSignInFirst);
      return;
    }
    if (!afterPhoto) {
      setError(t.errAfterPhotoRequired);
      return;
    }
    onSubmitAfterPhoto(report.id, activeVolunteer.id, afterPhoto);
    setJustSubmitted(true);
    setAfterPhoto('');
    setError('');
  };

  return (
    <div className="animate-screen-in p-4 space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#0F766E] hover:underline"
      >
        <ArrowLeft className={`h-4 w-4 ${isRtl ? 'rotate-180' : ''}`} aria-hidden="true" />
        <span>{t.backToSpots}</span>
      </button>

      <div className="rounded-2xl bg-white border border-[#17332B]/10 p-4 space-y-3 shadow-xs">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#17332B]">{report.spot}</h2>
            <p className="text-xs text-[#17332B]/70 flex items-center gap-1 mt-0.5">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{report.village}</span>
            </p>
          </div>
          <div className="flex flex-col items-end gap-1 shrink-0">
            <div className={`rounded-xl border px-2.5 py-1 ${getStatusSurfaceClass(report.status)}`}>
              <StatusLabel status={report.status} compact />
            </div>
            {report.pendingUpload && <WaitingToUploadBadge compact />}
          </div>
        </div>

        {/* Landmark and GPS Location */}
        {(report.landmark || report.location) && (
          <div className="rounded-xl bg-[#EEF4F2]/75 p-3 space-y-1.5 text-xs text-[#17332B]">
            {report.landmark && (
              <p className="flex items-center gap-1.5">
                <Navigation className="h-3.5 w-3.5 text-[#0F766E] shrink-0" aria-hidden="true" />
                <span>
                  <strong className="font-semibold">{t.landmarkTag}:</strong> {report.landmark}
                </span>
              </p>
            )}
            {report.location && (
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-[11px] text-[#17332B]/80">
                  {t.gpsTag}: {report.location.lat.toFixed(5)}, {report.location.lng.toFixed(5)}
                </span>
                <a
                  href={`https://maps.google.com/?q=${report.location.lat},${report.location.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#0F766E] hover:underline shrink-0"
                >
                  <span>{t.openMap}</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            )}
          </div>
        )}

        <p className="text-sm text-[#17332B]/85 leading-relaxed">{report.note}</p>

        {/* Rejection Note Banner (when rejected and back to Not cleaned) */}
        {report.status === 'not_cleaned' && report.rejectionReason && (
          <div
            role="alert"
            className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 space-y-1"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#DC2626]">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.previousRejected}</span>
            </div>
            <p className="text-xs font-medium text-[#7F1D1D]">{report.rejectionReason}</p>
            <p className="text-[11px] text-[#991B1B]">{t.rejectionUploadAgain}</p>
          </div>
        )}

        <div>
          <p className="text-xs font-semibold text-[#17332B]/70 mb-1.5">{t.beforePhoto}</p>
          <img
            src={report.beforePhoto}
            alt={`${t.beforePhoto} · ${report.spot}`}
            className="w-full h-40 rounded-xl object-cover border border-[#17332B]/10"
          />
        </div>

        {report.afterPhoto && (
          <div>
            <p className="text-xs font-semibold text-[#17332B]/70 mb-1.5">
              {t.afterPhoto}{' '}
              {submittedVolunteer ? `· ${t.byLabel} ${submittedVolunteer.firstName}` : ''}
            </p>
            <img
              src={report.afterPhoto}
              alt={`${t.afterPhoto} · ${report.spot}`}
              className="w-full h-40 rounded-xl object-cover border border-[#BBF7D0]"
            />
          </div>
        )}
      </div>

      {justSubmitted && (
        <div
          role="status"
          className="rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5 flex items-start gap-2.5 animate-card-up"
        >
          <CheckCircle2 className="h-5 w-5 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs text-[#92400E] space-y-1">
            <p className="font-semibold text-sm">{t.afterSentTitle}</p>
            <p>{t.afterSentDesc}</p>
            {report.pendingUpload && <WaitingToUploadBadge compact />}
          </div>
        </div>
      )}

      {report.status === 'not_cleaned' && (
        <div className="rounded-2xl bg-white border border-[#17332B]/10 p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-[#17332B]">
              {t.cleanThisSpot}
            </h3>
            {activeVolunteer && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0F766E]">
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{activeVolunteer.firstName}</span>
              </span>
            )}
          </div>

          {!activeVolunteer ? (
            <div className="space-y-2.5">
              <p className="text-xs text-[#17332B]/75">{t.signInPrompt}</p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="w-full min-h-[48px] rounded-xl bg-[#0F766E] px-4 py-3 text-sm font-semibold text-white hover:bg-[#0D665F] transition-colors"
              >
                {t.signInOrRegister}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {afterPhoto ? (
                <div className="relative overflow-hidden rounded-xl border border-[#0F766E]/30">
                  <img
                    src={afterPhoto}
                    alt={t.afterPhoto}
                    className="w-full h-36 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setAfterPhoto('')}
                    className="absolute top-2 end-2 min-h-[34px] rounded-lg bg-[#17332B]/80 px-2.5 py-1 text-xs font-medium text-white"
                  >
                    {t.replacePhoto}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <label
                    htmlFor="after-photo-input"
                    className="flex flex-col items-center justify-center min-h-[92px] rounded-xl border-2 border-dashed border-[#0F766E]/35 bg-[#EEF4F2]/60 px-4 py-3 text-center cursor-pointer hover:bg-[#EEF4F2] transition-colors"
                  >
                    <Camera className="h-6 w-6 text-[#0F766E] mb-1" aria-hidden="true" />
                    <span className="text-xs font-semibold text-[#17332B]">
                      {t.uploadAfterPhoto}
                    </span>
                    <input
                      id="after-photo-input"
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="sr-only"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={handleUseDemoAfterSnap}
                    className="w-full min-h-[42px] rounded-xl border border-[#0F766E]/25 bg-[#F0FDF9] px-3 py-2 text-xs font-medium text-[#0F766E] flex items-center justify-center gap-1.5 hover:bg-[#E1F7F0] transition-colors"
                  >
                    <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.snapDemoAfter}</span>
                  </button>
                </div>
              )}

              {error && (
                <p role="alert" className="text-xs font-medium text-[#DC2626] bg-[#FEF2F2] rounded-xl px-3 py-2">
                  {error}
                </p>
              )}

              <button
                type="button"
                onClick={handleUploadSubmit}
                className="w-full min-h-[48px] rounded-xl bg-[#0F766E] px-4 py-3 text-sm font-semibold text-white hover:bg-[#0D665F] transition-colors"
              >
                {t.submitAfterPhoto}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
