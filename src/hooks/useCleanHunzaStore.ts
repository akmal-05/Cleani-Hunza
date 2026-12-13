import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { createSeedData } from '../data/seedData';
import {
  auth,
  db,
  signOutFirebase,
} from '../firebase/config';
import {
  addCloudPlace,
  approveCloudReport,
  createCloudReport,
  deleteCloudReport,
  editCloudPlace,
  editCloudReport,
  mapPlaceDoc,
  mapReportDoc,
  mapVolunteerDoc,
  registerCloudVolunteer,
  rejectCloudReport,
  seedCloudDatabase,
  submitCloudAfterPhoto,
  updateCloudHeaderPhotos,
} from '../firebase/cloudStore';
import {
  AppDataStore,
  BadgeInfo,
  GeoPin,
  HeaderPhotos,
  OfflineQueueItem,
  Place,
  Report,
  Volunteer,
} from '../types';
import {
  enqueueOfflineItem,
  isLikelyOfflineError,
  loadOfflineQueue,
  mergeOfflineQueueIntoStore,
  removeOfflineItem,
  saveOfflineQueue,
} from '../utils/offlineQueue';
import {
  addPlace,
  approveReport,
  deleteReport,
  editPlace,
  editReport,
  registerVolunteer,
  rejectReport,
  submitAfterPhoto,
  submitReport,
  updateHeaderPhotos,
} from '../utils/storeLogic';
import {
  DemoAdminOverlay,
  EMPTY_DEMO_OVERLAY,
  applyDemoAdminOverlay,
  validateDemoAdminCredentials,
} from '../utils/demoAdminOverlay';

export const STORE_KEY = 'clean_hunza_store_v1';
export const ACTIVE_VOLUNTEER_KEY = 'clean_hunza_active_volunteer_v1';
export const DEMO_ADMIN_KEY = 'clean_hunza_demo_admin_v1';
export const DEMO_ADMIN_OVERLAY_KEY = 'clean_hunza_demo_overlay_v1';
const LOCAL_SYNC_EVENT = 'clean-hunza-store-sync';

function loadLocalPreviewStore(): AppDataStore {
  if (typeof window === 'undefined') return createSeedData();
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppDataStore;
      if (
        parsed &&
        Array.isArray(parsed.reports) &&
        Array.isArray(parsed.volunteers) &&
        Array.isArray(parsed.places)
      ) {
        return parsed;
      }
    }
  } catch {
    // Fallback to seed
  }
  return createSeedData();
}

function loadActiveVolunteerId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(ACTIVE_VOLUNTEER_KEY);
  } catch {
    return null;
  }
}

function loadDemoAdminSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(DEMO_ADMIN_KEY) === '1';
  } catch {
    return false;
  }
}

function loadDemoOverlay(): DemoAdminOverlay {
  if (typeof window === 'undefined') return EMPTY_DEMO_OVERLAY;
  try {
    const raw = window.localStorage.getItem(DEMO_ADMIN_OVERLAY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoAdminOverlay;
      if (parsed && typeof parsed === 'object') {
        return {
          useSeedSnapshot: Boolean(parsed.useSeedSnapshot),
          reportsById: parsed.reportsById || {},
          deletedReportIds: Array.isArray(parsed.deletedReportIds)
            ? parsed.deletedReportIds
            : [],
          volunteersById: parsed.volunteersById || {},
          placesById: parsed.placesById || {},
          headerPhotos: parsed.headerPhotos,
        };
      }
    }
  } catch {
    // Ignore parse error
  }
  return EMPTY_DEMO_OVERLAY;
}

function mergeById<T extends { id: string }>(primary: T[], fallback: T[]): T[] {
  const seen = new Set(primary.map((item) => item.id));
  const merged = [...primary];
  for (const item of fallback) {
    if (!seen.has(item.id)) {
      merged.push(item);
      seen.add(item.id);
    }
  }
  return merged;
}

export function useCleanHunzaStore() {
  const [localStore, setLocalStore] = useState<AppDataStore>(() =>
    loadLocalPreviewStore()
  );
  const [activeVolunteerId, setActiveVolunteerIdState] = useState<string | null>(() =>
    loadActiveVolunteerId()
  );
  const [isDemoAdmin, setIsDemoAdmin] = useState<boolean>(() =>
    loadDemoAdminSession()
  );
  const [demoOverlay, setDemoOverlay] = useState<DemoAdminOverlay>(() =>
    loadDemoOverlay()
  );
  const demoOverlayRef = useRef<DemoAdminOverlay>(demoOverlay);
  demoOverlayRef.current = demoOverlay;

  // Offline status & queue
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>(() =>
    loadOfflineQueue()
  );
  const offlineQueueRef = useRef<OfflineQueueItem[]>(offlineQueue);
  const flushingRef = useRef(false);
  const [isFlushingQueue, setIsFlushingQueue] = useState(false);

  // Firebase Auth state
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdminDoc, setIsAdminDoc] = useState(false);
  const [authError, setAuthError] = useState<string>('');

  // Live Firestore snapshots
  const [cloudReports, setCloudReports] = useState<Report[]>([]);
  const [cloudVolunteers, setCloudVolunteers] = useState<Volunteer[]>([]);
  const [cloudPlaces, setCloudPlaces] = useState<Place[]>([]);
  const [cloudHeaderPhotos, setCloudHeaderPhotos] = useState<HeaderPhotos>({});
  const [cloudSeeded, setCloudSeeded] = useState(false);
  const [cloudConnected, setCloudConnected] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudError, setCloudError] = useState<string>('');

  const persistLocalStore = useCallback((next: AppDataStore) => {
    setLocalStore(next);
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(LOCAL_SYNC_EVENT));
    } catch {
      // Ignore quota errors
    }
  }, []);

  const updateOfflineQueue = useCallback(
    (updater: (prev: OfflineQueueItem[]) => OfflineQueueItem[]) => {
      const next = updater(offlineQueueRef.current);
      offlineQueueRef.current = next;
      setOfflineQueue(next);
      saveOfflineQueue(next);
      try {
        window.dispatchEvent(new CustomEvent(LOCAL_SYNC_EVENT));
      } catch {
        // Ignore
      }
    },
    []
  );

  const persistDemoOverlay = useCallback(
    (updater: (prev: DemoAdminOverlay) => DemoAdminOverlay) => {
      const next = updater(demoOverlayRef.current);
      demoOverlayRef.current = next;
      setDemoOverlay(next);
      try {
        window.localStorage.setItem(DEMO_ADMIN_OVERLAY_KEY, JSON.stringify(next));
        window.dispatchEvent(new CustomEvent(LOCAL_SYNC_EVENT));
      } catch {
        // Ignore storage errors
      }
    },
    []
  );

  const setActiveVolunteerId = useCallback((id: string | null) => {
    setActiveVolunteerIdState(id);
    try {
      if (id) {
        window.localStorage.setItem(ACTIVE_VOLUNTEER_KEY, id);
      } else {
        window.localStorage.removeItem(ACTIVE_VOLUNTEER_KEY);
      }
      window.dispatchEvent(new CustomEvent(LOCAL_SYNC_EVENT));
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Auth listener & server-verified admin role check via Firestore rules
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthError('');
      if (user && user.emailVerified) {
        try {
          await getDocs(query(collection(db, 'appConfig'), limit(1)));
          setIsAdminDoc(true);
        } catch {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', user.uid));
            setIsAdminDoc(adminSnap.exists());
          } catch {
            setIsAdminDoc(false);
          }
        }
      } else {
        setIsAdminDoc(false);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const isCloudAdmin = Boolean(authUser?.emailVerified && isAdminDoc);
  const isAdminUser = isCloudAdmin || isDemoAdmin;

  // Real-time Firestore subscriptions (across all devices & browser tabs)
  useEffect(() => {
    const reportsQuery = query(
      collection(db, 'reports'),
      orderBy('createdAt', 'desc'),
      limit(150)
    );
    const volunteersQuery = query(collection(db, 'volunteers'), limit(150));
    const placesQuery = query(collection(db, 'places'), limit(150));

    const unsubReports = onSnapshot(
      reportsQuery,
      (snap) => {
        setCloudReports(
          snap.docs.map((d) => mapReportDoc(d.data() as Record<string, unknown>, d.id))
        );
        setCloudConnected(true);
        setCloudError('');
      },
      (err) => {
        console.error('Reports snapshot error:', err);
        setCloudError(err.message);
      }
    );

    const unsubVolunteers = onSnapshot(
      volunteersQuery,
      (snap) => {
        setCloudVolunteers(
          snap.docs.map((d) =>
            mapVolunteerDoc(d.data() as Record<string, unknown>, d.id)
          )
        );
        setCloudConnected(true);
      },
      (err) => {
        console.error('Volunteers snapshot error:', err);
      }
    );

    const unsubPlaces = onSnapshot(
      placesQuery,
      (snap) => {
        setCloudPlaces(
          snap.docs.map((d) => mapPlaceDoc(d.data() as Record<string, unknown>, d.id))
        );
      },
      (err) => {
        console.error('Places snapshot error:', err);
      }
    );

    const unsubMeta = onSnapshot(
      doc(db, 'appConfig', 'meta'),
      (snap) => {
        setCloudSeeded(Boolean(snap.exists() && snap.data()?.seeded));
        setCloudConnected(true);
      },
      (err) => {
        console.error('Meta snapshot error:', err);
      }
    );

    const unsubHeaders = onSnapshot(
      doc(db, 'appConfig', 'headerPhotos'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data() as Record<string, unknown>;
          setCloudHeaderPhotos({
            welcome: typeof d.welcomePhoto === 'string' ? d.welcomePhoto : undefined,
            report: typeof d.reportPhoto === 'string' ? d.reportPhoto : undefined,
            public: typeof d.publicPhoto === 'string' ? d.publicPhoto : undefined,
          });
        } else {
          setCloudHeaderPhotos({});
        }
      },
      (err) => {
        console.error('Header photos snapshot error:', err);
      }
    );

    return () => {
      unsubReports();
      unsubVolunteers();
      unsubPlaces();
      unsubMeta();
      unsubHeaders();
    };
  }, []);

  // Same-browser local fallback & cross-tab sync
  useEffect(() => {
    const syncLocal = () => {
      setLocalStore(loadLocalPreviewStore());
      setActiveVolunteerIdState(loadActiveVolunteerId());
      setIsDemoAdmin(loadDemoAdminSession());
      const nextOverlay = loadDemoOverlay();
      demoOverlayRef.current = nextOverlay;
      setDemoOverlay(nextOverlay);
      const q = loadOfflineQueue();
      offlineQueueRef.current = q;
      setOfflineQueue(q);
    };
    const onStorage = (e: StorageEvent) => {
      if (
        e.key === STORE_KEY ||
        e.key === ACTIVE_VOLUNTEER_KEY ||
        e.key === DEMO_ADMIN_KEY ||
        e.key === DEMO_ADMIN_OVERLAY_KEY ||
        e.key === null
      ) {
        syncLocal();
      }
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(LOCAL_SYNC_EVENT, syncLocal);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(LOCAL_SYNC_EVENT, syncLocal);
    };
  }, []);

  // Auto-flush queued offline items in FIFO order without creating duplicates
  const flushOfflineQueue = useCallback(async () => {
    if (flushingRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const snapshot = [...offlineQueueRef.current];
    if (snapshot.length === 0) return;

    flushingRef.current = true;
    setIsFlushingQueue(true);
    try {
      for (const item of snapshot) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          break;
        }
        try {
          const timeoutPromise = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('offline network timeout')), 15000)
          );
          if (item.kind === 'report') {
            await Promise.race([createCloudReport(item.payload), timeoutPromise]);
          } else if (item.kind === 'after_photo') {
            await Promise.race([
              submitCloudAfterPhoto(
                item.payload.reportId,
                item.payload.volunteerId,
                item.payload.afterPhoto
              ),
              timeoutPromise,
            ]);
          }
          updateOfflineQueue((prev) => removeOfflineItem(prev, item.queueId));
        } catch (err) {
          if (isLikelyOfflineError(err)) {
            break;
          }
          setCloudError(err instanceof Error ? err.message : String(err));
          break;
        }
      }
    } finally {
      flushingRef.current = false;
      setIsFlushingQueue(false);
    }
  }, [updateOfflineQueue]);

  // Network connectivity & window focus listeners for offline queue auto-upload
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      void flushOfflineQueue();
    };
    const onOffline = () => {
      setIsOnline(false);
    };
    const onFocus = () => {
      const onlineNow =
        typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
      setIsOnline(onlineNow);
      if (onlineNow) {
        void flushOfflineQueue();
      }
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('focus', onFocus);

    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      void flushOfflineQueue();
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('focus', onFocus);
    };
  }, [flushOfflineQueue]);

  // Compose live store: once seeded in Firestore, Firestore is the single source of truth;
  // prior to admin seeding, live cloud reports/volunteers overlay seamlessly atop sample data.
  // Any queued offline reports or after-photos overlay on top with `pendingUpload: true`.
  const store: AppDataStore = useMemo(() => {
    const useSnapshot = demoOverlay.useSeedSnapshot;
    const baseStore: AppDataStore =
      cloudSeeded && !useSnapshot
        ? {
            reports: cloudReports,
            volunteers: cloudVolunteers,
            places: cloudPlaces,
            headerPhotos: {
              ...localStore.headerPhotos,
              ...cloudHeaderPhotos,
            },
            lastUpdatedAt: new Date().toISOString(),
          }
        : {
            reports: mergeById(useSnapshot ? [] : cloudReports, localStore.reports),
            volunteers: mergeById(
              useSnapshot ? [] : cloudVolunteers,
              localStore.volunteers
            ),
            places: mergeById(useSnapshot ? [] : cloudPlaces, localStore.places),
            headerPhotos: {
              ...localStore.headerPhotos,
              ...(useSnapshot ? {} : cloudHeaderPhotos),
            },
            lastUpdatedAt: localStore.lastUpdatedAt,
          };

    const withOverlay = applyDemoAdminOverlay(baseStore, demoOverlay);
    return mergeOfflineQueueIntoStore(withOverlay, offlineQueue);
  }, [
    cloudSeeded,
    cloudReports,
    cloudVolunteers,
    cloudPlaces,
    cloudHeaderPhotos,
    localStore,
    demoOverlay,
    offlineQueue,
  ]);

  const activeVolunteer: Volunteer | null =
    store.volunteers.find((v) => v.id === activeVolunteerId) || null;

  const cloudReportIds = useMemo(
    () => new Set(cloudReports.map((r) => r.id)),
    [cloudReports]
  );

  const offlineReportIds = useMemo(
    () =>
      new Set(
        offlineQueue
          .filter(
            (q): q is Extract<OfflineQueueItem, { kind: 'report' }> =>
              q.kind === 'report'
          )
          .map((q) => q.payload.id)
      ),
    [offlineQueue]
  );

  const handleSubmitReport = useCallback(
    (input: {
      spot: string;
      village: string;
      landmark?: string;
      location?: GeoPin;
      note: string;
      beforePhoto: string;
    }): Report => {
      const result = submitReport(store, input);
      const created = result.report;

      if (!cloudSeeded || demoOverlayRef.current.useSeedSnapshot) {
        persistLocalStore(
          submitReport(localStore, { ...input, id: created.id }).store
        );
      }

      if (demoOverlayRef.current.useSeedSnapshot) {
        persistDemoOverlay((prev) => ({
          ...prev,
          reportsById: {
            ...prev.reportsById,
            [created.id]: created,
          },
        }));
      }

      const queueItem: OfflineQueueItem = {
        queueId: `q_${created.id}`,
        clientOpId: created.id,
        kind: 'report',
        createdAt: created.createdAt,
        payload: {
          id: created.id,
          spot: created.spot,
          village: created.village,
          landmark: created.landmark,
          location: created.location,
          note: created.note,
          beforePhoto: created.beforePhoto,
        },
      };

      const onlineNow =
        typeof navigator === 'undefined' ? true : navigator.onLine !== false;

      if (!onlineNow) {
        updateOfflineQueue((prev) => enqueueOfflineItem(prev, queueItem));
        return { ...created, pendingUpload: true };
      }

      void createCloudReport(queueItem.payload).catch((err) => {
        if (isLikelyOfflineError(err)) {
          updateOfflineQueue((prev) => enqueueOfflineItem(prev, queueItem));
        } else {
          setCloudError(err instanceof Error ? err.message : String(err));
        }
      });

      return created;
    },
    [
      store,
      cloudSeeded,
      localStore,
      persistLocalStore,
      persistDemoOverlay,
      updateOfflineQueue,
    ]
  );

  const handleSubmitAfterPhoto = useCallback(
    (reportId: string, volunteerId: string, afterPhoto: string) => {
      const inDemoSnapshot =
        demoOverlayRef.current.useSeedSnapshot ||
        Boolean(demoOverlayRef.current.reportsById[reportId]);

      if (!cloudSeeded || inDemoSnapshot) {
        const next = submitAfterPhoto(store, reportId, volunteerId, afterPhoto);
        const updated = next.reports.find((r) => r.id === reportId);
        if (!cloudSeeded) {
          persistLocalStore(submitAfterPhoto(localStore, reportId, volunteerId, afterPhoto));
        }
        if (inDemoSnapshot && updated) {
          persistDemoOverlay((prev) => ({
            ...prev,
            reportsById: {
              ...prev.reportsById,
              [reportId]: updated,
            },
          }));
        }
        if (!cloudSeeded && !cloudReportIds.has(reportId) && !offlineReportIds.has(reportId)) {
          return;
        }
      }

      const canTargetCloud =
        (cloudSeeded && !demoOverlayRef.current.useSeedSnapshot) ||
        cloudReportIds.has(reportId) ||
        offlineReportIds.has(reportId);

      if (!canTargetCloud) {
        return;
      }

      const queueItem: OfflineQueueItem = {
        queueId: `q_after_${reportId}`,
        clientOpId: `after_${reportId}_${volunteerId}`,
        kind: 'after_photo',
        createdAt: new Date().toISOString(),
        payload: {
          reportId,
          volunteerId,
          afterPhoto,
        },
      };

      const onlineNow =
        typeof navigator === 'undefined' ? true : navigator.onLine !== false;

      if (!onlineNow) {
        updateOfflineQueue((prev) => enqueueOfflineItem(prev, queueItem));
        return;
      }

      void submitCloudAfterPhoto(reportId, volunteerId, afterPhoto).catch((err) => {
        if (isLikelyOfflineError(err)) {
          updateOfflineQueue((prev) => enqueueOfflineItem(prev, queueItem));
        } else {
          setCloudError(err instanceof Error ? err.message : String(err));
        }
      });
    },
    [
      store,
      cloudSeeded,
      cloudReportIds,
      offlineReportIds,
      localStore,
      persistLocalStore,
      persistDemoOverlay,
      updateOfflineQueue,
    ]
  );

  const handleApproveReport = useCallback(
    (reportId: string): { awardedVolunteerId?: string; unlockedBadge?: BadgeInfo } => {
      if (!isAdminUser) {
        return {};
      }
      const target = store.reports.find((r) => r.id === reportId);
      const awardedVolunteer = target?.submittedByVolunteerId
        ? store.volunteers.find((v) => v.id === target.submittedByVolunteerId)
        : undefined;
      const res = approveReport(store, reportId);
      if (isCloudAdmin && target && (cloudSeeded || cloudReportIds.has(reportId))) {
        void approveCloudReport(target, awardedVolunteer).catch((err) => {
          setCloudError(err instanceof Error ? err.message : String(err));
        });
      } else {
        const updatedReport = res.store.reports.find((r) => r.id === reportId);
        const updatedVol = res.awardedVolunteerId
          ? res.store.volunteers.find((v) => v.id === res.awardedVolunteerId)
          : undefined;
        persistDemoOverlay((prev) => ({
          ...prev,
          reportsById: updatedReport
            ? { ...prev.reportsById, [reportId]: updatedReport }
            : prev.reportsById,
          volunteersById: updatedVol
            ? { ...prev.volunteersById, [updatedVol.id]: updatedVol }
            : prev.volunteersById,
        }));
        if (!cloudSeeded) {
          persistLocalStore(approveReport(localStore, reportId).store);
        }
      }
      return {
        awardedVolunteerId: res.awardedVolunteerId,
        unlockedBadge: res.unlockedBadge,
      };
    },
    [
      isAdminUser,
      isCloudAdmin,
      store,
      cloudSeeded,
      cloudReportIds,
      localStore,
      persistLocalStore,
      persistDemoOverlay,
    ]
  );

  const handleRejectReport = useCallback(
    (reportId: string, reason: string) => {
      if (!isAdminUser || !reason.trim()) return;
      if (isCloudAdmin && (cloudSeeded || cloudReportIds.has(reportId))) {
        void rejectCloudReport(reportId, reason).catch((err) => {
          setCloudError(err instanceof Error ? err.message : String(err));
        });
      } else {
        const nextStore = rejectReport(store, reportId, reason);
        const updated = nextStore.reports.find((r) => r.id === reportId);
        if (updated) {
          persistDemoOverlay((prev) => ({
            ...prev,
            reportsById: { ...prev.reportsById, [reportId]: updated },
          }));
        }
        if (!cloudSeeded) {
          persistLocalStore(rejectReport(localStore, reportId, reason));
        }
      }
    },
    [
      isAdminUser,
      isCloudAdmin,
      store,
      cloudSeeded,
      cloudReportIds,
      localStore,
      persistLocalStore,
      persistDemoOverlay,
    ]
  );

  const handleEditReport = useCallback(
    (
      reportId: string,
      updates: Partial<Pick<Report, 'spot' | 'village' | 'landmark' | 'note' | 'status'>>
    ) => {
      if (!isAdminUser) return;
      if (isCloudAdmin && (cloudSeeded || cloudReportIds.has(reportId))) {
        void editCloudReport(reportId, updates).catch((err) => {
          setCloudError(err instanceof Error ? err.message : String(err));
        });
      } else {
        const nextStore = editReport(store, reportId, updates);
        const updated = nextStore.reports.find((r) => r.id === reportId);
        if (updated) {
          persistDemoOverlay((prev) => ({
            ...prev,
            reportsById: { ...prev.reportsById, [reportId]: updated },
          }));
        }
        if (!cloudSeeded) {
          persistLocalStore(editReport(localStore, reportId, updates));
        }
      }
    },
    [
      isAdminUser,
      isCloudAdmin,
      store,
      cloudSeeded,
      cloudReportIds,
      localStore,
      persistLocalStore,
      persistDemoOverlay,
    ]
  );

  const handleDeleteReport = useCallback(
    (reportId: string) => {
      if (!isAdminUser) return;
      if (isCloudAdmin && (cloudSeeded || cloudReportIds.has(reportId))) {
        void deleteCloudReport(reportId).catch((err) => {
          setCloudError(err instanceof Error ? err.message : String(err));
        });
      } else {
        persistDemoOverlay((prev) => {
          const nextReports = { ...prev.reportsById };
          delete nextReports[reportId];
          return {
            ...prev,
            reportsById: nextReports,
            deletedReportIds: prev.deletedReportIds.includes(reportId)
              ? prev.deletedReportIds
              : [...prev.deletedReportIds, reportId],
          };
        });
        if (!cloudSeeded) {
          persistLocalStore(deleteReport(localStore, reportId));
        }
      }
    },
    [
      isAdminUser,
      isCloudAdmin,
      cloudSeeded,
      cloudReportIds,
      localStore,
      persistLocalStore,
      persistDemoOverlay,
    ]
  );

  const handleRegisterVolunteer = useCallback(
    (input: {
      firstName: string;
      phone: string;
      village: string;
      smsCode: string;
      profilePhoto?: string;
      isUnder18: boolean;
      parentPermission: boolean;
    }) => {
      const res = registerVolunteer(store, input);
      if (!res.error && res.volunteer) {
        const vol = res.volunteer;
        if (!cloudSeeded || demoOverlayRef.current.useSeedSnapshot) {
          persistLocalStore(registerVolunteer(localStore, input).store);
        }
        if (demoOverlayRef.current.useSeedSnapshot) {
          persistDemoOverlay((prev) => ({
            ...prev,
            volunteersById: { ...prev.volunteersById, [vol.id]: vol },
          }));
        }
        setActiveVolunteerId(vol.id);
        void registerCloudVolunteer({
          id: vol.id,
          firstName: vol.firstName,
          phone: input.phone,
          village: vol.village,
          profilePhoto: vol.profilePhoto,
          isUnder18: vol.isUnder18,
          parentPermission: vol.parentPermission,
        }).catch((err) => {
          setCloudError(err instanceof Error ? err.message : String(err));
        });
      }
      return res;
    },
    [
      store,
      cloudSeeded,
      localStore,
      persistLocalStore,
      persistDemoOverlay,
      setActiveVolunteerId,
    ]
  );

  const handleAddPlace = useCallback(
    (input: { name: string; village: string }) => {
      if (!isAdminUser) return;
      const nextStore = addPlace(store, input);
      const createdPlace = nextStore.places[0];
      if (isCloudAdmin && createdPlace) {
        if (!cloudSeeded) {
          persistLocalStore(addPlace(localStore, input));
        }
        void addCloudPlace(createdPlace).catch((err) => {
          setCloudError(err instanceof Error ? err.message : String(err));
        });
      } else if (createdPlace) {
        persistDemoOverlay((prev) => ({
          ...prev,
          placesById: { ...prev.placesById, [createdPlace.id]: createdPlace },
        }));
        if (!cloudSeeded) {
          persistLocalStore(addPlace(localStore, input));
        }
      }
    },
    [
      isAdminUser,
      isCloudAdmin,
      store,
      cloudSeeded,
      localStore,
      persistLocalStore,
      persistDemoOverlay,
    ]
  );

  const handleEditPlace = useCallback(
    (placeId: string, updates: { name: string; village: string }) => {
      if (!isAdminUser) return;
      if (isCloudAdmin && (cloudSeeded || cloudPlaces.some((p) => p.id === placeId))) {
        void editCloudPlace(placeId, updates).catch((err) => {
          setCloudError(err instanceof Error ? err.message : String(err));
        });
      } else {
        const nextStore = editPlace(store, placeId, updates);
        const updated = nextStore.places.find((p) => p.id === placeId);
        if (updated) {
          persistDemoOverlay((prev) => ({
            ...prev,
            placesById: { ...prev.placesById, [placeId]: updated },
          }));
        }
        if (!cloudSeeded) {
          persistLocalStore(editPlace(localStore, placeId, updates));
        }
      }
    },
    [
      isAdminUser,
      isCloudAdmin,
      store,
      cloudSeeded,
      cloudPlaces,
      localStore,
      persistLocalStore,
      persistDemoOverlay,
    ]
  );

  const handleUpdateHeaderPhotos = useCallback(
    (updates: Partial<HeaderPhotos>) => {
      if (!isAdminUser) return;
      const merged = {
        ...store.headerPhotos,
        ...updates,
      };
      if (isCloudAdmin) {
        if (!cloudSeeded) {
          persistLocalStore(updateHeaderPhotos(localStore, updates));
        }
        void updateCloudHeaderPhotos(merged).catch((err) => {
          setCloudError(err instanceof Error ? err.message : String(err));
        });
      } else {
        persistDemoOverlay((prev) => ({
          ...prev,
          headerPhotos: merged,
        }));
        if (!cloudSeeded) {
          persistLocalStore(updateHeaderPhotos(localStore, updates));
        }
      }
    },
    [
      isAdminUser,
      isCloudAdmin,
      store.headerPhotos,
      cloudSeeded,
      localStore,
      persistLocalStore,
      persistDemoOverlay,
    ]
  );

  const handleSyncSeedToCloud = useCallback(async () => {
    if (!isCloudAdmin) return;
    setCloudSyncing(true);
    setCloudError('');
    try {
      await seedCloudDatabase();
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : String(err));
    } finally {
      setCloudSyncing(false);
    }
  }, [isCloudAdmin]);

  const handleResetDemo = useCallback(async () => {
    const fresh = createSeedData();
    persistLocalStore(fresh);
    updateOfflineQueue(() => []);
    setActiveVolunteerId(null);
    if (isCloudAdmin) {
      persistDemoOverlay(() => EMPTY_DEMO_OVERLAY);
      setCloudSyncing(true);
      try {
        await seedCloudDatabase();
      } catch (err) {
        setCloudError(err instanceof Error ? err.message : String(err));
      } finally {
        setCloudSyncing(false);
      }
    } else {
      persistDemoOverlay(() => ({
        ...EMPTY_DEMO_OVERLAY,
        useSeedSnapshot: true,
      }));
    }
  }, [
    isCloudAdmin,
    persistLocalStore,
    persistDemoOverlay,
    updateOfflineQueue,
    setActiveVolunteerId,
  ]);

  const handleSignInAdmin = useCallback(
    (adminId: string, passcode: string): { error?: string } => {
      setAuthError('');
      if (!validateDemoAdminCredentials(adminId, passcode)) {
        return { error: 'invalid_demo_credentials' };
      }
      setIsDemoAdmin(true);
      try {
        window.localStorage.setItem(DEMO_ADMIN_KEY, '1');
        window.dispatchEvent(new CustomEvent(LOCAL_SYNC_EVENT));
      } catch {
        // Ignore storage errors
      }
      return {};
    },
    []
  );

  const handleSignOutAdmin = useCallback(async () => {
    setAuthError('');
    setIsDemoAdmin(false);
    try {
      window.localStorage.removeItem(DEMO_ADMIN_KEY);
      window.dispatchEvent(new CustomEvent(LOCAL_SYNC_EVENT));
    } catch {
      // Ignore storage errors
    }
    if (authUser) {
      try {
        await signOutFirebase();
      } catch {
        // Ignore sign-out errors
      }
    }
  }, [authUser]);

  return {
    store,
    activeVolunteer,
    activeVolunteerId,
    setActiveVolunteerId,
    submitReport: handleSubmitReport,
    submitAfterPhoto: handleSubmitAfterPhoto,
    approveReport: handleApproveReport,
    rejectReport: handleRejectReport,
    editReport: handleEditReport,
    deleteReport: handleDeleteReport,
    registerVolunteer: handleRegisterVolunteer,
    addPlace: handleAddPlace,
    editPlace: handleEditPlace,
    updateHeaderPhotos: handleUpdateHeaderPhotos,
    resetDemo: handleResetDemo,
    syncSeedToCloud: handleSyncSeedToCloud,
    // Auth & Cloud status
    authUser,
    authReady,
    isAdminUser,
    isCloudAdmin,
    authError,
    signInAdmin: handleSignInAdmin,
    signOutAdmin: handleSignOutAdmin,
    cloudConnected,
    cloudSeeded,
    cloudSyncing,
    cloudError,
    // Offline queue status
    isOnline,
    offlineQueueCount: offlineQueue.length,
    isFlushingQueue,
    flushOfflineQueue,
  };
}
