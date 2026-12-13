import React from 'react';
import { VILLAGE_GROUPS } from '../data/villages';
import { useLanguage } from '../i18n/translations';

interface VillageSelectProps {
  id: string;
  value: string;
  onChange: (village: string) => void;
  label?: string;
  className?: string;
  includeAllOption?: boolean;
}

export const VillageSelect: React.FC<VillageSelectProps> = ({
  id,
  value,
  onChange,
  label,
  className = '',
  includeAllOption = false,
}) => {
  const { t } = useLanguage();

  return (
    <div>
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-[#17332B] mb-1.5">
          {label}
        </label>
      )}
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`w-full min-h-[44px] rounded-xl border border-[#17332B]/15 bg-white px-3.5 py-2.5 text-sm text-[#17332B] focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20 ${className}`}
      >
        {includeAllOption && <option value="ALL">{t.allVillages}</option>}
        {VILLAGE_GROUPS.map((group) => (
          <optgroup key={group.region} label={group.region}>
            {group.villages.map((village) => (
              <option key={village} value={village}>
                {village}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
};
