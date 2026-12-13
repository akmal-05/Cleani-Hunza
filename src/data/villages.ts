import { VillageRegionGroup } from '../types';

export const VILLAGE_GROUPS: VillageRegionGroup[] = [
  {
    region: 'Lower Hunza',
    villages: [
      'Khizerabad',
      'Hussainabad',
      'Mayoon',
      'Khanabad',
      'Nasirabad',
    ],
  },
  {
    region: 'Central Hunza',
    villages: [
      'Murtazaabad Pain',
      'Murtazaabad Bala',
      'Hassanabad',
      'Aliabad',
      'Dorkhan',
      'Haiderabad',
      'Garelth',
      'Giram Ganish',
      'Ganish',
      'Mominabad',
      'Karimabad (Baltit)',
      'Altit',
      'Duikar',
      'Attabad',
    ],
  },
  {
    region: 'Upper Hunza / Gojal',
    villages: [
      'Shishkat / Nazimabad',
      'Gulmit',
      'Ghulkin',
      'Hussaini',
      'Passu',
      'Khyber',
      'Morkhun',
      'Jamalabad',
      'Gircha',
      'Nazimabad (Sost)',
      'Hussainabad (Sost)',
      'Khudabad',
      'Sost',
      'Yarzirich',
      'Khairabad',
      'Kirmin',
    ],
  },
];

export const ALL_VILLAGES: string[] = VILLAGE_GROUPS.flatMap((g) => g.villages);

export function getRegionForVillage(village: string): string {
  const found = VILLAGE_GROUPS.find((g) => g.villages.includes(village));
  return found ? found.region : 'Central Hunza';
}
