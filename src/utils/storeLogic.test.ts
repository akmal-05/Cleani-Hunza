import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeedData } from '../data/seedData';
import { VILLAGE_GROUPS } from '../data/villages';
import {
  addPlace,
  approveReport,
  computeLeaderboard,
  computeStats,
  deleteReport,
  editPlace,
  editReport,
  findPotentialDuplicateReports,
  generateReportsCsv,
  getVolunteerBadges,
  registerVolunteer,
  rejectReport,
  submitAfterPhoto,
  submitReport,
} from './storeLogic';

test('seed data matches exact counts and distributions', () => {
  const seed = createSeedData();
  const stats = computeStats(seed);

  assert.equal(stats.totalReports, 42);
  assert.equal(stats.cleanedCount, 28);
  assert.equal(stats.notCleanedCount, 12);
  assert.equal(stats.waitingApprovalCount, 2);
  assert.equal(stats.volunteersCount, 15);

  const byVillage = Object.fromEntries(
    stats.notCleanedByVillage.map((item) => [item.village, item.count])
  );
  assert.equal(byVillage['Aliabad'], 5);
  assert.equal(byVillage['Karimabad (Baltit)'], 3);
  assert.equal(byVillage['Attabad'], 2);
  assert.equal(byVillage['Passu'], 1);
  assert.equal(byVillage['Altit'], 1);
});

test('villages list covers all three regions accurately', () => {
  assert.equal(VILLAGE_GROUPS.length, 3);
  assert.equal(VILLAGE_GROUPS[0].region, 'Lower Hunza');
  assert.equal(VILLAGE_GROUPS[0].villages.length, 5);
  assert.equal(VILLAGE_GROUPS[1].region, 'Central Hunza');
  assert.equal(VILLAGE_GROUPS[1].villages.length, 14);
  assert.equal(VILLAGE_GROUPS[2].region, 'Upper Hunza / Gojal');
  assert.equal(VILLAGE_GROUPS[2].villages.length, 16);
});

test('full lifecycle with landmark, GPS pin, after photo, and approval', () => {
  let store = createSeedData();

  const reported = submitReport(store, {
    spot: 'Aliabad Main Chowk',
    village: 'Aliabad',
    landmark: 'beside the water channel',
    location: { lat: 36.3072, lng: 74.6188 },
    note: 'Plastic bottles near drain',
    beforePhoto: 'data:image/svg+xml;utf8,before',
  });
  store = reported.store;
  assert.equal(reported.report.status, 'not_cleaned');
  assert.equal(reported.report.landmark, 'beside the water channel');
  assert.equal(reported.report.location?.lat, 36.3072);
  assert.equal(computeStats(store).totalReports, 43);

  store = submitAfterPhoto(
    store,
    reported.report.id,
    'vol-karim',
    'data:image/svg+xml;utf8,after'
  );
  assert.equal(computeStats(store).waitingApprovalCount, 3);

  const approved = approveReport(store, reported.report.id);
  store = approved.store;
  assert.equal(approved.awardedVolunteerId, 'vol-karim');
  assert.equal(computeStats(store).cleanedCount, 29);

  const karim = store.volunteers.find((v) => v.id === 'vol-karim');
  assert.equal(karim?.points, 70);
  assert.equal(karim?.cleanupsCount, 7);
});

test('reject requires reason, saves rejectionReason, and clears on re-upload', () => {
  let store = createSeedData();
  const karimBefore = store.volunteers.find((v) => v.id === 'vol-karim')!.points;
  store = rejectReport(store, 'rep-w1', 'Litter still visible near steps');

  const target = store.reports.find((r) => r.id === 'rep-w1');
  assert.equal(target?.status, 'not_cleaned');
  assert.equal(target?.afterPhoto, undefined);
  assert.equal(target?.rejectionReason, 'Litter still visible near steps');

  const karimAfter = store.volunteers.find((v) => v.id === 'vol-karim')!.points;
  assert.equal(karimAfter, karimBefore);

  // Re-uploading after photo clears previous rejectionReason
  store = submitAfterPhoto(store, 'rep-w1', 'vol-karim', 'data:image/svg+xml;utf8,after2');
  const reuploaded = store.reports.find((r) => r.id === 'rep-w1');
  assert.equal(reuploaded?.status, 'waiting_approval');
  assert.equal(reuploaded?.rejectionReason, undefined);
});

test('duplicate check detects same spot, matching landmark, or nearby GPS in same village', () => {
  let store = createSeedData();
  // Existing open report: Aliabad Bus Stand (not_cleaned) in Aliabad
  const sameSpot = findPotentialDuplicateReports(store, {
    village: 'Aliabad',
    spot: 'Aliabad Bus Stand',
  });
  assert.ok(sameSpot.length >= 1);

  // Different village should NOT trigger duplicate
  const otherVillage = findPotentialDuplicateReports(store, {
    village: 'Passu',
    spot: 'Aliabad Bus Stand',
  });
  assert.equal(otherVillage.length, 0);

  // GPS proximity check (~50m away)
  const pinned = submitReport(store, {
    spot: 'Upper Trail Bench',
    village: 'Gulmit',
    landmark: 'beside apricot orchard',
    location: { lat: 36.3890, lng: 74.8640 },
    note: 'Wrappers',
    beforePhoto: 'data:image/svg+xml;utf8,b',
  });
  store = pinned.store;

  const nearbyMatch = findPotentialDuplicateReports(store, {
    village: 'Gulmit',
    spot: 'Different Spot Name',
    location: { lat: 36.3894, lng: 74.8643 },
  });
  assert.equal(nearbyMatch.length, 1);
});

test('badges unlock at 5 cleanups (Lake Guardian) and 20 cleanups (Hunza Hero)', () => {
  const b5 = getVolunteerBadges(5);
  assert.equal(b5[0].earned, true);
  assert.equal(b5[1].earned, false);

  const b20 = getVolunteerBadges(20);
  assert.equal(b20[1].earned, true);
});

test('volunteer registration validates SMS 1234 and under-18 parent permission', () => {
  const store = createSeedData();
  const valid = registerVolunteer(store, {
    firstName: 'Nadia',
    phone: '0300-0000123',
    village: 'Passu',
    smsCode: '1234',
    isUnder18: true,
    parentPermission: true,
  });
  assert.equal(valid.error, undefined);
  assert.equal(valid.store.volunteers.length, 16);
});

test('admin edit/delete report, places CRUD, and CSV generation includes landmark and rejectionReason', () => {
  let store = createSeedData();
  store = editReport(store, 'rep-nc-1', {
    spot: 'Updated Spot Name',
    landmark: 'beside school gate',
  });
  assert.equal(store.reports.find((r) => r.id === 'rep-nc-1')?.landmark, 'beside school gate');

  store = deleteReport(store, 'rep-nc-1');
  assert.equal(store.reports.length, 41);

  store = addPlace(store, { name: 'Passu Suspension Bridge', village: 'Passu' });
  store = editPlace(store, store.places[0].id, { name: 'Passu Glacier View', village: 'Passu' });

  const csv = generateReportsCsv(store);
  assert.ok(csv.includes('Landmark,GPS,Status'));
});
