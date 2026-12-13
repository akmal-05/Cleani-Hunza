import React, { useState } from 'react';
import { ArrowLeft, Camera, Check, UserCheck } from 'lucide-react';
import { Volunteer } from '../../types';
import { VillageSelect } from '../VillageSelect';
import { readAndResizeImageFile } from '../../utils/imageHelpers';
import { useLanguage } from '../../i18n/translations';

interface VolunteerAuthScreenProps {
  volunteers: Volunteer[];
  activeVolunteer: Volunteer | null;
  onSelectExistingVolunteer: (volunteerId: string) => void;
  onRegisterVolunteer: (input: {
    firstName: string;
    phone: string;
    village: string;
    smsCode: string;
    profilePhoto?: string;
    isUnder18: boolean;
    parentPermission: boolean;
  }) => { error?: string; volunteer?: Volunteer };
  onDone: () => void;
}

export const VolunteerAuthScreen: React.FC<VolunteerAuthScreenProps> = ({
  volunteers,
  activeVolunteer,
  onSelectExistingVolunteer,
  onRegisterVolunteer,
  onDone,
}) => {
  const { t, isRtl } = useLanguage();
  const [firstName, setFirstName] = useState('');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('Aliabad');
  const [smsCode, setSmsCode] = useState('');
  const [profilePhoto, setProfilePhoto] = useState<string | undefined>(undefined);
  const [isUnder18, setIsUnder18] = useState(false);
  const [parentPermission, setParentPermission] = useState(false);
  const [error, setError] = useState('');

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readAndResizeImageFile(file, 300);
      setProfilePhoto(dataUrl);
    } catch {
      setError('Could not read profile photo.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onRegisterVolunteer({
      firstName,
      phone,
      village,
      smsCode,
      profilePhoto,
      isUnder18,
      parentPermission,
    });
    if (res.error) {
      setError(res.error);
    } else {
      setError('');
      onDone();
    }
  };

  const demoShortcuts = volunteers.slice(0, 4);

  return (
    <div className="animate-screen-in p-4 space-y-4">
      <button
        type="button"
        onClick={onDone}
        className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-[#0F766E] hover:underline"
      >
        <ArrowLeft className={`h-4 w-4 ${isRtl ? 'rotate-180' : ''}`} aria-hidden="true" />
        <span>{t.back}</span>
      </button>

      <div className="rounded-2xl bg-white border border-[#17332B]/10 p-4 space-y-2.5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-bold text-[#17332B]">
            {t.quickDemoSignIn}
          </h2>
          <span className="text-[11px] text-[#17332B]/60">{t.sampleData}</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {demoShortcuts.map((vol) => {
            const isSelected = activeVolunteer?.id === vol.id;
            return (
              <button
                key={vol.id}
                type="button"
                onClick={() => {
                  onSelectExistingVolunteer(vol.id);
                  onDone();
                }}
                className={`min-h-[48px] rounded-xl border px-3 py-2 text-start transition-colors flex items-center justify-between gap-2 ${
                  isSelected
                    ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E]'
                    : 'border-[#17332B]/12 bg-[#EEF4F2]/40 text-[#17332B] hover:border-[#0F766E]/40'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{vol.firstName}</p>
                  <p className="text-[11px] text-[#17332B]/65 truncate">
                    {vol.points} {t.ptsShort} · {vol.village.split(' ')[0]}
                  </p>
                </div>
                {isSelected && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white border border-[#17332B]/10 p-4 space-y-3.5 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <UserCheck className="h-5 w-5 text-[#0F766E]" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-[#17332B]">
            {t.registerVolunteer}
          </h2>
        </div>

        <div>
          <label htmlFor="vol-first-name" className="block text-sm font-medium text-[#17332B] mb-1">
            {t.firstName}
          </label>
          <input
            id="vol-first-name"
            type="text"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="e.g., Karim"
            className="w-full min-h-[44px] rounded-xl border border-[#17332B]/15 px-3.5 py-2 text-sm text-[#17332B] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
          />
        </div>

        <div>
          <label htmlFor="vol-phone" className="block text-sm font-medium text-[#17332B] mb-1">
            {t.phone}
          </label>
          <input
            id="vol-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="0300-0000000"
            className="w-full min-h-[44px] rounded-xl border border-[#17332B]/15 px-3.5 py-2 text-sm text-[#17332B] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
          />
        </div>

        <VillageSelect
          id="vol-village"
          label={t.village}
          value={village}
          onChange={setVillage}
        />

        <div>
          <label htmlFor="vol-sms" className="block text-sm font-medium text-[#17332B] mb-1">
            {t.smsCode}
          </label>
          <input
            id="vol-sms"
            type="text"
            inputMode="numeric"
            value={smsCode}
            onChange={(e) => setSmsCode(e.target.value)}
            placeholder="1234"
            className="w-full min-h-[44px] rounded-xl border border-[#17332B]/15 px-3.5 py-2 text-sm font-mono-num text-[#17332B] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
          />
        </div>

        <div>
          <span className="block text-sm font-medium text-[#17332B] mb-1">
            {t.profilePhotoOptional}
          </span>
          <label
            htmlFor="vol-photo"
            className="flex items-center gap-3 min-h-[48px] rounded-xl border border-[#17332B]/15 px-3 py-2 cursor-pointer hover:bg-[#EEF4F2]/50"
          >
            {profilePhoto ? (
              <img src={profilePhoto} alt="Profile preview" className="h-9 w-9 rounded-full object-cover" />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EEF4F2] text-[#0F766E]">
                <Camera className="h-4 w-4" aria-hidden="true" />
              </span>
            )}
            <span className="text-xs font-medium text-[#17332B]/80">
              {profilePhoto ? t.changePhoto : t.uploadProfilePhoto}
            </span>
            <input
              id="vol-photo"
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="sr-only"
            />
          </label>
        </div>

        <div className="space-y-2 rounded-xl bg-[#EEF4F2]/70 p-3">
          <label className="flex items-center gap-2.5 min-h-[36px] cursor-pointer text-sm text-[#17332B]">
            <input
              type="checkbox"
              checked={isUnder18}
              onChange={(e) => {
                setIsUnder18(e.target.checked);
                if (!e.target.checked) setParentPermission(false);
              }}
              className="h-4 w-4 rounded accent-[#0F766E]"
            />
            <span>{t.under18Label}</span>
          </label>

          {isUnder18 && (
            <label className="flex items-start gap-2.5 min-h-[36px] cursor-pointer text-xs text-[#17332B] ps-1">
              <input
                type="checkbox"
                checked={parentPermission}
                onChange={(e) => setParentPermission(e.target.checked)}
                className="h-4 w-4 mt-0.5 rounded accent-[#0F766E]"
              />
              <span>{t.parentPermLabel}</span>
            </label>
          )}
        </div>

        {error && (
          <p role="alert" className="text-xs font-medium text-[#DC2626] bg-[#FEF2F2] border border-[#FECACA] rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="w-full min-h-[48px] rounded-xl bg-[#0F766E] px-4 py-3 text-sm font-semibold text-white hover:bg-[#0D665F] transition-colors"
        >
          {t.joinVolunteer}
        </button>
      </form>
    </div>
  );
};
