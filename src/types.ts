export type ReportStatus = 'not_cleaned' | 'waiting_approval' | 'cleaned';

export type AppLanguage = 'en' | 'ur';

export interface GeoPin {
  lat: number;
  lng: number;
  accuracy?: number;
}

export interface VillageRegionGroup {
  region: 'Lower Hunza' | 'Central Hunza' | 'Upper Hunza / Gojal';
  villages: string[];
}

export interface Report {
  id: string;
  spot: string;
  village: string;
  landmark?: string;
  location?: GeoPin;
  note: string;
  status: ReportStatus;
  beforePhoto: string;
  afterPhoto?: string;
  rejectionReason?: string;
  rejectedAt?: string;
  createdAt: string;
  updatedAt: string;
  submittedByVolunteerId?: string;
  cleanedByVolunteerId?: string;
  isSample?: boolean;
  pendingUpload?: boolean;
}

export type OfflineQueueItem =
  | {
      queueId: string;
      clientOpId: string;
      kind: 'report';
      createdAt: string;
      payload: {
        id: string;
        spot: string;
        village: string;
        landmark?: string;
        location?: GeoPin;
        note: string;
        beforePhoto: string;
      };
    }
  | {
      queueId: string;
      clientOpId: string;
      kind: 'after_photo';
      createdAt: string;
      payload: {
        reportId: string;
        volunteerId: string;
        afterPhoto: string;
      };
    };

export interface Volunteer {
  id: string;
  firstName: string;
  phone: string;
  village: string;
  points: number;
  cleanupsCount: number;
  streakDays: number; // 0..7 for daily streak circles
  profilePhoto?: string;
  isUnder18: boolean;
  parentPermission: boolean;
  joinedAt: string;
  isSample?: boolean;
}

export interface Place {
  id: string;
  name: string;
  village: string;
  isSample?: boolean;
}

export interface HeaderPhotos {
  welcome?: string;
  report?: string;
  public?: string;
}

export interface AppDataStore {
  reports: Report[];
  volunteers: Volunteer[];
  places: Place[];
  headerPhotos?: HeaderPhotos;
  lastUpdatedAt: string;
}

export interface BadgeInfo {
  id: 'lake_guardian' | 'hunza_hero';
  name: string;
  description: string;
  requiredCleanups: number;
  earned: boolean;
}
