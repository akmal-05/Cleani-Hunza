import assert from 'node:assert/strict';
import test from 'node:test';
import { createSeedData } from '../data/seedData';
import { approveReport, computeStats, rejectReport } from './storeLogic';
import {
  DEMO_ADMIN_PROFILE,
  EMPTY_DEMO_OVERLAY,
  applyDemoAdminOverlay,
  validateDemoAdminCredentials,
} from './demoAdminOverlay';

test('validateDemoAdminCredentials accepts dummy hunza-demo/1234 and rejects invalid credentials', () => {
  assert.equal(
    validateDemoAdminCredentials(DEMO_ADMIN_PROFILE.id, DEMO_ADMIN_PROFILE.passcode),
    true
  );
  assert.equal(validateDemoAdminCredentials('HUNZA-DEMO', '1234'), true);
  assert.equal(validateDemoAdminCredentials('real@example.com', 'secret'), false);
  assert.equal(validateDemoAdminCredentials('hunza-demo', '0000'), false);
});

test('applyDemoAdminOverlay reflects approvals, volunteer points, rejections, and deletions across store', () => {
  const base = createSeedData();
  const waitingReport = base.reports.find((r) => r.status === 'waiting_approval');
  assert.ok(waitingReport);
  assert.ok(waitingReport.submittedByVolunteerId);

  const approvedRes = approveReport(base, waitingReport.id);
  const updatedReport = approvedRes.store.reports.find(
    (r) => r.id === waitingReport.id
  )!;
  const updatedVol = approvedRes.store.volunteers.find(
    (v) => v.id === waitingReport.submittedByVolunteerId
  )!;

  const otherWaiting = base.reports.find(
    (r) => r.status === 'waiting_approval' && r.id !== waitingReport.id
  )!;
  const rejectedStore = rejectReport(base, otherWaiting.id, 'Litter remains on path');
  const rejectedReport = rejectedStore.reports.find((r) => r.id === otherWaiting.id)!;

  const deleteTarget = base.reports.find((r) => r.status === 'not_cleaned')!;

  const merged = applyDemoAdminOverlay(base, {
    ...EMPTY_DEMO_OVERLAY,
    reportsById: {
      [updatedReport.id]: updatedReport,
      [rejectedReport.id]: rejectedReport,
    },
    deletedReportIds: [deleteTarget.id],
    volunteersById: {
      [updatedVol.id]: updatedVol,
    },
  });

  const stats = computeStats(merged);
  assert.equal(stats.totalReports, base.reports.length - 1);
  assert.equal(
    merged.reports.find((r) => r.id === waitingReport.id)?.status,
    'cleaned'
  );
  assert.equal(
    merged.reports.find((r) => r.id === otherWaiting.id)?.rejectionReason,
    'Litter remains on path'
  );
  assert.equal(
    merged.volunteers.find((v) => v.id === updatedVol.id)?.points,
    base.volunteers.find((v) => v.id === updatedVol.id)!.points + 10
  );
});
