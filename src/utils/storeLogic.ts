import { AppDataStore, BadgeInfo, GeoPin, HeaderPhotos, Place, Report, Volunteer } from '../types';

export interface StoreStats {
  totalReports: number;
  notCleanedCount: number;
  waitingApprovalCount: number;
  cleanedCount: number;
  volunteersCount: number;
  cleanupRatePercent: number;
  notCleanedByVillage: Array<{ village: string; count: number }>;
  waitingByVillage: Array<{ village: string; count: number }>;
  spotsNeedingHelpByVillage: Array<{ village: string; notCleaned: number; waiting: number; totalOpen: number }>;
}

export function computeStats(store: AppDataStore): StoreStats {
  const totalReports = store.reports.length;
  let notCleanedCount = 0;
  let waitingApprovalCount = 0;
  let cleanedCount = 0;

  const notCleanedMap = new Map<string, number>();
  const waitingMap = new Map<string, number>();

  for (const r of store.reports) {
    if (r.status === 'not_cleaned') {
      notCleanedCount++;
      notCleanedMap.set(r.village, (notCleanedMap.get(r.village) || 0) + 1);
    } else if (r.status === 'waiting_approval') {
      waitingApprovalCount++;
      waitingMap.set(r.village, (waitingMap.get(r.village) || 0) + 1);
    } else if (r.status === 'cleaned') {
      cleanedCount++;
    }
  }

  const cleanupRatePercent =
    totalReports > 0 ? Math.round((cleanedCount / totalReports) * 100) : 0;

  const notCleanedByVillage = Array.from(notCleanedMap.entries())
    .map(([village, count]) => ({ village, count }))
    .sort((a, b) => b.count - a.count || a.village.localeCompare(b.village));

  const waitingByVillage = Array.from(waitingMap.entries())
    .map(([village, count]) => ({ village, count }))
    .sort((a, b) => b.count - a.count || a.village.localeCompare(b.village));

  const openVillages = new Set([...notCleanedMap.keys(), ...waitingMap.keys()]);
  const spotsNeedingHelpByVillage = Array.from(openVillages)
    .map((village) => {
      const notCleaned = notCleanedMap.get(village) || 0;
      const waiting = waitingMap.get(village) || 0;
      return {
        village,
        notCleaned,
        waiting,
        totalOpen: notCleaned + waiting,
      };
    })
    .sort((a, b) => b.notCleaned - a.notCleaned || b.totalOpen - a.totalOpen || a.village.localeCompare(b.village));

  return {
    totalReports,
    notCleanedCount,
    waitingApprovalCount,
    cleanedCount,
    volunteersCount: store.volunteers.length,
    cleanupRatePercent,
    notCleanedByVillage,
    waitingByVillage,
    spotsNeedingHelpByVillage,
  };
}

export function computeLeaderboard(volunteers: Volunteer[]): Array<{
  id: string;
  firstName: string;
  points: number;
  cleanupsCount: number;
  village: string;
  profilePhoto?: string;
}> {
  return [...volunteers]
    .sort((a, b) => b.points - a.points || b.cleanupsCount - a.cleanupsCount || a.firstName.localeCompare(b.firstName))
    .map((v) => ({
      id: v.id,
      firstName: v.firstName,
      points: v.points,
      cleanupsCount: v.cleanupsCount,
      village: v.village,
      profilePhoto: v.profilePhoto,
    }));
}

export function getVolunteerBadges(cleanupsCount: number): BadgeInfo[] {
  return [
    {
      id: 'lake_guardian',
      name: 'Lake Guardian',
      description: 'Complete 5 verified cleanups in Hunza',
      requiredCleanups: 5,
      earned: cleanupsCount >= 5,
    },
    {
      id: 'hunza_hero',
      name: 'Hunza Hero',
      description: 'Complete 20 verified cleanups across Hunza',
      requiredCleanups: 20,
      earned: cleanupsCount >= 20,
    },
  ];
}

function haversineMeters(a: GeoPin, b: GeoPin): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

function normalizeText(str?: string): string {
  return (str || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function tokenOverlap(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a))) return true;
  const stopWords = new Set(['near', 'the', 'and', 'beside', 'road', 'spot', 'hunza', 'main']);
  const tokensA = a.split(' ').filter((w) => w.length >= 3 && !stopWords.has(w));
  const tokensB = new Set(b.split(' ').filter((w) => w.length >= 3 && !stopWords.has(w)));
  const shared = tokensA.filter((w) => tokensB.has(w));
  return shared.length >= 2 || (tokensA.length === 1 && tokensB.size === 1 && shared.length === 1);
}

/**
 * Finds open reports (Not cleaned or Waiting approval) in the same village
 * at the same spot, matching landmark, or within 150m GPS proximity.
 */
export function findPotentialDuplicateReports(
  store: AppDataStore,
  candidate: {
    village: string;
    spot: string;
    landmark?: string;
    location?: GeoPin;
  }
): Report[] {
  const candSpot = normalizeText(candidate.spot);
  const candLandmark = normalizeText(candidate.landmark);

  return store.reports.filter((r) => {
    if (r.status === 'cleaned') return false;
    if (r.village !== candidate.village) return false;

    const existingSpot = normalizeText(r.spot);
    const existingLandmark = normalizeText(r.landmark);

    if (tokenOverlap(candSpot, existingSpot)) return true;
    if (candLandmark && existingLandmark && tokenOverlap(candLandmark, existingLandmark)) return true;
    if (candLandmark && tokenOverlap(candLandmark, existingSpot)) return true;
    if (candidate.location && r.location && haversineMeters(candidate.location, r.location) <= 150) {
      return true;
    }
    return false;
  });
}

export function submitReport(
  store: AppDataStore,
  input: {
    id?: string;
    spot: string;
    village: string;
    landmark?: string;
    location?: GeoPin;
    note: string;
    beforePhoto: string;
  }
): { store: AppDataStore; report: Report } {
  const now = new Date().toISOString();
  const newReport: Report = {
    id: input.id || `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    spot: input.spot.trim(),
    village: input.village,
    landmark: input.landmark?.trim() || undefined,
    location: input.location,
    note: input.note.trim(),
    status: 'not_cleaned',
    beforePhoto: input.beforePhoto,
    createdAt: now,
    updatedAt: now,
    isSample: false,
  };

  const spotExists = store.places.some(
    (p) =>
      p.name.toLowerCase() === newReport.spot.toLowerCase() &&
      p.village.toLowerCase() === newReport.village.toLowerCase()
  );

  const places: Place[] = spotExists
    ? store.places
    : [
        {
          id: `pl-${Date.now()}`,
          name: newReport.spot,
          village: newReport.village,
          isSample: false,
        },
        ...store.places,
      ];

  return {
    report: newReport,
    store: {
      ...store,
      reports: [newReport, ...store.reports],
      places,
      lastUpdatedAt: now,
    },
  };
}

export function submitAfterPhoto(
  store: AppDataStore,
  reportId: string,
  volunteerId: string,
  afterPhoto: string
): AppDataStore {
  const now = new Date().toISOString();
  return {
    ...store,
    reports: store.reports.map((r) =>
      r.id === reportId
        ? {
            ...r,
            afterPhoto,
            submittedByVolunteerId: volunteerId,
            status: 'waiting_approval',
            rejectionReason: undefined,
            rejectedAt: undefined,
            updatedAt: now,
          }
        : r
    ),
    lastUpdatedAt: now,
  };
}

export function approveReport(
  store: AppDataStore,
  reportId: string
): { store: AppDataStore; awardedVolunteerId?: string; unlockedBadge?: BadgeInfo } {
  const target = store.reports.find((r) => r.id === reportId);
  if (!target || target.status === 'cleaned') {
    return { store };
  }

  const now = new Date().toISOString();
  const volunteerId = target.submittedByVolunteerId;
  let unlockedBadge: BadgeInfo | undefined;

  const updatedVolunteers = store.volunteers.map((v) => {
    if (v.id !== volunteerId) return v;
    const prevBadges = getVolunteerBadges(v.cleanupsCount);
    const nextCleanups = v.cleanupsCount + 1;
    const nextBadges = getVolunteerBadges(nextCleanups);
    const newlyEarned = nextBadges.find(
      (b, i) => b.earned && !prevBadges[i].earned
    );
    if (newlyEarned) {
      unlockedBadge = newlyEarned;
    }
    return {
      ...v,
      points: v.points + 10,
      cleanupsCount: nextCleanups,
      streakDays: Math.min(7, v.streakDays + 1),
    };
  });

  const updatedReports = store.reports.map((r) =>
    r.id === reportId
      ? {
          ...r,
          status: 'cleaned' as const,
          cleanedByVolunteerId: volunteerId,
          rejectionReason: undefined,
          rejectedAt: undefined,
          updatedAt: now,
        }
      : r
  );

  return {
    store: {
      ...store,
      reports: updatedReports,
      volunteers: updatedVolunteers,
      lastUpdatedAt: now,
    },
    awardedVolunteerId: volunteerId,
    unlockedBadge,
  };
}

export function rejectReport(
  store: AppDataStore,
  reportId: string,
  reason = 'After photo did not meet cleanup check.'
): AppDataStore {
  const trimmedReason = reason.trim();
  if (!trimmedReason) {
    return store;
  }
  const now = new Date().toISOString();
  return {
    ...store,
    reports: store.reports.map((r) =>
      r.id === reportId
        ? {
            ...r,
            status: 'not_cleaned',
            afterPhoto: undefined,
            submittedByVolunteerId: undefined,
            rejectionReason: trimmedReason,
            rejectedAt: now,
            updatedAt: now,
          }
        : r
    ),
    lastUpdatedAt: now,
  };
}

export function editReport(
  store: AppDataStore,
  reportId: string,
  updates: Partial<Pick<Report, 'spot' | 'village' | 'landmark' | 'note' | 'status'>>
): AppDataStore {
  const now = new Date().toISOString();
  return {
    ...store,
    reports: store.reports.map((r) =>
      r.id === reportId
        ? {
            ...r,
            ...updates,
            updatedAt: now,
          }
        : r
    ),
    lastUpdatedAt: now,
  };
}

export function deleteReport(store: AppDataStore, reportId: string): AppDataStore {
  const now = new Date().toISOString();
  return {
    ...store,
    reports: store.reports.filter((r) => r.id !== reportId),
    lastUpdatedAt: now,
  };
}

export function registerVolunteer(
  store: AppDataStore,
  input: {
    firstName: string;
    phone: string;
    village: string;
    smsCode: string;
    profilePhoto?: string;
    isUnder18: boolean;
    parentPermission: boolean;
  }
): { error?: string; store: AppDataStore; volunteer?: Volunteer } {
  const firstName = input.firstName.trim();
  const phone = input.phone.trim();

  if (!firstName) {
    return { error: 'Please enter your first name.', store };
  }
  if (!phone || phone.length < 7) {
    return { error: 'Please enter a valid phone number.', store };
  }
  if (input.smsCode.trim() !== '1234') {
    return { error: 'Demo SMS code must be 1234.', store };
  }
  if (input.isUnder18 && !input.parentPermission) {
    return { error: 'Parent permission is required for volunteers under 18.', store };
  }

  const now = new Date().toISOString();
  const volunteer: Volunteer = {
    id: `vol-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    firstName,
    phone,
    village: input.village,
    points: 0,
    cleanupsCount: 0,
    streakDays: 0,
    profilePhoto: input.profilePhoto,
    isUnder18: input.isUnder18,
    parentPermission: input.parentPermission,
    joinedAt: now,
    isSample: false,
  };

  return {
    volunteer,
    store: {
      ...store,
      volunteers: [volunteer, ...store.volunteers],
      lastUpdatedAt: now,
    },
  };
}

export function addPlace(
  store: AppDataStore,
  input: { name: string; village: string }
): AppDataStore {
  const now = new Date().toISOString();
  const newPlace: Place = {
    id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    name: input.name.trim(),
    village: input.village,
    isSample: false,
  };
  return {
    ...store,
    places: [newPlace, ...store.places],
    lastUpdatedAt: now,
  };
}

export function editPlace(
  store: AppDataStore,
  placeId: string,
  updates: { name: string; village: string }
): AppDataStore {
  const now = new Date().toISOString();
  return {
    ...store,
    places: store.places.map((p) =>
      p.id === placeId
        ? { ...p, name: updates.name.trim(), village: updates.village }
        : p
    ),
    lastUpdatedAt: now,
  };
}

export function updateHeaderPhotos(
  store: AppDataStore,
  updates: Partial<HeaderPhotos>
): AppDataStore {
  const now = new Date().toISOString();
  return {
    ...store,
    headerPhotos: {
      ...(store.headerPhotos || {}),
      ...updates,
    },
    lastUpdatedAt: now,
  };
}

export function generateReportsCsv(store: AppDataStore): string {
  const volunteerMap = new Map(store.volunteers.map((v) => [v.id, v.firstName]));
  const escapeCsv = (val: string) => {
    const safe = val.replace(/"/g, '""');
    return /[",\n]/.test(safe) ? `"${safe}"` : safe;
  };
  const header = ['ID', 'Spot', 'Village', 'Landmark', 'GPS', 'Status', 'Note', 'Volunteer', 'Rejection Reason', 'Created At', 'Updated At'].join(',');
  const rows = store.reports.map((r) => {
    const volId = r.cleanedByVolunteerId || r.submittedByVolunteerId;
    const volName = volId ? volunteerMap.get(volId) || '' : '';
    const gps = r.location ? `${r.location.lat.toFixed(5)}, ${r.location.lng.toFixed(5)}` : '';
    return [
      escapeCsv(r.id),
      escapeCsv(r.spot),
      escapeCsv(r.village),
      escapeCsv(r.landmark || ''),
      escapeCsv(gps),
      escapeCsv(r.status),
      escapeCsv(r.note),
      escapeCsv(volName),
      escapeCsv(r.rejectionReason || ''),
      escapeCsv(r.createdAt),
      escapeCsv(r.updatedAt),
    ].join(',');
  });
  return [header, ...rows].join('\n');
}
