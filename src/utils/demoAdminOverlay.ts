import {
  AppDataStore,
  HeaderPhotos,
  Place,
  Report,
  Volunteer,
} from '../types';

export interface DemoAdminOverlay {
  useSeedSnapshot: boolean;
  reportsById: Record<string, Report>;
  deletedReportIds: string[];
  volunteersById: Record<string, Volunteer>;
  placesById: Record<string, Place>;
  headerPhotos?: HeaderPhotos;
}

export const EMPTY_DEMO_OVERLAY: DemoAdminOverlay = {
  useSeedSnapshot: false,
  reportsById: {},
  deletedReportIds: [],
  volunteersById: {},
  placesById: {},
};

export const DEMO_ADMIN_PROFILE = {
  id: 'hunza-demo',
  displayName: 'Tariq (Demo)',
  passcode: '1234',
} as const;

export function validateDemoAdminCredentials(
  adminId: string,
  passcode: string
): boolean {
  return (
    adminId.trim().toLowerCase() === DEMO_ADMIN_PROFILE.id &&
    passcode.trim() === DEMO_ADMIN_PROFILE.passcode
  );
}

export function applyDemoAdminOverlay(
  baseStore: AppDataStore,
  overlay: DemoAdminOverlay
): AppDataStore {
  const deletedSet = new Set(overlay.deletedReportIds);
  const seenReportIds = new Set<string>();
  const reports: Report[] = [];

  // Prepend newly created overlay reports that are not in baseStore
  const baseReportIds = new Set(baseStore.reports.map((r) => r.id));
  const extraReports = Object.values(overlay.reportsById)
    .filter((r) => !baseReportIds.has(r.id) && !deletedSet.has(r.id))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  for (const r of extraReports) {
    reports.push(r);
    seenReportIds.add(r.id);
  }

  for (const r of baseStore.reports) {
    if (deletedSet.has(r.id) || seenReportIds.has(r.id)) continue;
    const overridden = overlay.reportsById[r.id];
    reports.push(overridden ? overridden : r);
    seenReportIds.add(r.id);
  }

  const seenVolIds = new Set<string>();
  const volunteers: Volunteer[] = baseStore.volunteers.map((v) => {
    seenVolIds.add(v.id);
    return overlay.volunteersById[v.id] || v;
  });
  for (const v of Object.values(overlay.volunteersById)) {
    if (!seenVolIds.has(v.id)) {
      volunteers.push(v);
      seenVolIds.add(v.id);
    }
  }

  const basePlaceIds = new Set(baseStore.places.map((p) => p.id));
  const extraPlaces = Object.values(overlay.placesById).filter(
    (p) => !basePlaceIds.has(p.id)
  );
  const places: Place[] = [
    ...extraPlaces,
    ...baseStore.places.map((p) => overlay.placesById[p.id] || p),
  ];

  const headerPhotos: HeaderPhotos = {
    ...baseStore.headerPhotos,
    ...overlay.headerPhotos,
  };

  return {
    reports,
    volunteers,
    places,
    headerPhotos,
    lastUpdatedAt: baseStore.lastUpdatedAt,
  };
}
