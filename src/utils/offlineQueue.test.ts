import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeedData } from '../data/seedData.ts';
import {
  enqueueOfflineItem,
  mergeOfflineQueueIntoStore,
  removeOfflineItem,
} from './offlineQueue.ts';
import { OfflineQueueItem } from '../types.ts';

test('enqueueOfflineItem deduplicates identical clientOpId and same-report after_photo', () => {
  const reportItem: OfflineQueueItem = {
    queueId: 'q_1',
    clientOpId: 'op_rep_1',
    kind: 'report',
    createdAt: '2026-12-12T10:00:00.000Z',
    payload: {
      id: 'rep_offline_1',
      spot: 'Passu Glacier View',
      village: 'Passu',
      note: 'Bottles by trail',
      beforePhoto: 'data:image/svg+xml;utf8,<svg/>',
    },
  };

  let q = enqueueOfflineItem([], reportItem);
  q = enqueueOfflineItem(q, { ...reportItem, queueId: 'q_2' });
  assert.equal(q.length, 1);

  const after1: OfflineQueueItem = {
    queueId: 'q_a1',
    clientOpId: 'op_after_1',
    kind: 'after_photo',
    createdAt: '2026-12-12T10:05:00.000Z',
    payload: {
      reportId: 'rep_offline_1',
      volunteerId: 'vol_karim',
      afterPhoto: 'photo_1',
    },
  };
  const after2: OfflineQueueItem = {
    queueId: 'q_a2',
    clientOpId: 'op_after_2',
    kind: 'after_photo',
    createdAt: '2026-12-12T10:06:00.000Z',
    payload: {
      reportId: 'rep_offline_1',
      volunteerId: 'vol_karim',
      afterPhoto: 'photo_2',
    },
  };

  q = enqueueOfflineItem(q, after1);
  q = enqueueOfflineItem(q, after2);
  assert.equal(q.length, 2);
  const queuedAfter = q.find((i) => i.kind === 'after_photo');
  assert.equal(queuedAfter?.kind === 'after_photo' && queuedAfter.payload.afterPhoto, 'photo_2');
});

test('mergeOfflineQueueIntoStore marks queued reports and after-photos with pendingUpload', () => {
  const seed = createSeedData();
  const q: OfflineQueueItem[] = [
    {
      queueId: 'q_1',
      clientOpId: 'op_1',
      kind: 'report',
      createdAt: '2026-12-12T10:00:00.000Z',
      payload: {
        id: 'rep_offline_99',
        spot: 'Baltit Water Channel',
        village: 'Karimabad (Baltit)',
        landmark: 'near apricot tree',
        note: 'Wrappers',
        beforePhoto: 'data:image/svg+xml;utf8,<svg/>',
      },
    },
  ];

  const merged = mergeOfflineQueueIntoStore(seed, q);
  assert.equal(merged.reports.length, seed.reports.length + 1);
  assert.equal(merged.reports[0].id, 'rep_offline_99');
  assert.equal(merged.reports[0].pendingUpload, true);
  assert.equal(merged.reports[0].landmark, 'near apricot tree');

  const afterRemove = removeOfflineItem(q, 'q_1');
  assert.equal(afterRemove.length, 0);
});
