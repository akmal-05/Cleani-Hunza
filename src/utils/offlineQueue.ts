import { AppDataStore, OfflineQueueItem, Report } from '../types';

export const OFFLINE_QUEUE_KEY = 'clean_hunza_offline_queue_v1';

export function loadOfflineQueue(): OfflineQueueItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineQueueItem[]) : [];
  } catch {
    return [];
  }
}

export function saveOfflineQueue(queue: OfflineQueueItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Adds an item to the offline queue while preventing duplicate entries
 * for the same clientOpId (or same reportId after-photo).
 */
export function enqueueOfflineItem(
  queue: OfflineQueueItem[],
  item: OfflineQueueItem
): OfflineQueueItem[] {
  const existingIdx = queue.findIndex((q) => {
    if (q.clientOpId === item.clientOpId) return true;
    if (
      q.kind === 'after_photo' &&
      item.kind === 'after_photo' &&
      q.payload.reportId === item.payload.reportId
    ) {
      return true;
    }
    return false;
  });

  if (existingIdx >= 0) {
    const next = [...queue];
    next[existingIdx] = item;
    return next;
  }

  return [...queue, item];
}

export function removeOfflineItem(
  queue: OfflineQueueItem[],
  queueId: string
): OfflineQueueItem[] {
  return queue.filter((q) => q.queueId !== queueId);
}

/**
 * Overlays queued offline reports and after-photo updates onto the store
 * with `pendingUpload: true` so the user immediately sees "Waiting to upload".
 */
export function mergeOfflineQueueIntoStore(
  store: AppDataStore,
  queue: OfflineQueueItem[]
): AppDataStore {
  if (queue.length === 0) return store;

  let reports: Report[] = [...store.reports];

  // Apply queued new reports first (newest at top, skip duplicates from localStore)
  for (const item of queue) {
    if (item.kind === 'report') {
      const existing = reports.find((r) => r.id === item.payload.id);
      const offlineReport: Report = {
        ...(existing || {}),
        id: item.payload.id,
        spot: item.payload.spot,
        village: item.payload.village,
        landmark: item.payload.landmark,
        location: item.payload.location,
        note: item.payload.note,
        beforePhoto: item.payload.beforePhoto,
        status: existing?.status || 'not_cleaned',
        createdAt: item.createdAt,
        updatedAt: item.createdAt,
        pendingUpload: true,
      };
      reports = [offlineReport, ...reports.filter((r) => r.id !== item.payload.id)];
    }
  }

  // Overlay queued after-photo uploads
  for (const item of queue) {
    if (item.kind === 'after_photo') {
      reports = reports.map((r) =>
        r.id === item.payload.reportId
          ? {
              ...r,
              status: 'waiting_approval',
              afterPhoto: item.payload.afterPhoto,
              submittedByVolunteerId: item.payload.volunteerId,
              rejectionReason: undefined,
              rejectedAt: undefined,
              pendingUpload: true,
            }
          : r
      );
    }
  }

  return {
    ...store,
    reports,
  };
}

export function isLikelyOfflineError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('offline') ||
    msg.includes('network') ||
    msg.includes('failed to fetch') ||
    msg.includes('unavailable')
  );
}
