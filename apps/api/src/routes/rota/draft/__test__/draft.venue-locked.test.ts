import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createShiftNeed,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp, type VenueLock } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const NEXT_WEEK = '2026-01-12';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const TUESDAY_9_TO_5 = { staff_member: 's1', date: '2026-01-13', start: '09:00', end: '17:00', role: 'Chef' };

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/draft', () => {
  let app: TestApp;
  let venue: { id: string };
  let sam: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      firstDepartment: 'Kitchen',
    });
    await moveVenueToPreview(app.db, venue.id);
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    await createShiftNeed(app.db, { venueId: venue.id, roleName: SAM.role });
  });

  afterEach(() => app.close());

  describe('when a change that locks the Venue and then Sam runs while a Shift of theirs is being saved', () => {
    let change: string;

    beforeEach(async () => {
      let takeLock!: (lock: VenueLock) => void;
      const venueLocked = new Promise<VenueLock>((resolve) => (takeLock = resolve));
      app.answerModel.callToolWith([[async () => takeLock(await app.holdVenueLock(venue.id)), TUESDAY_9_TO_5]]);
      const path = `${await firstDepartmentPath(app.db, venue.id)}/rotas/${NEXT_WEEK}/draft`;
      const drafted = app
        .request('POST', path, { as: OWNER, body: {} })
        .then((response) => response.text().catch(() => undefined));
      const venueLock = await venueLocked;
      await venueLock.waitForBlockedRequest();
      change = await venueLock
        .commitAfter((tx) => tx.$queryRaw`SELECT 1 FROM staff_members WHERE id = ${sam.id}::uuid FOR NO KEY UPDATE`)
        .then(() => 'committed')
        .catch(() => 'failed');
      await drafted;
    });

    it('lets the change lock Sam and commit', () => {
      expect(change).toBe('committed');
    });

    it('then saves the Shift', async () => {
      expect(await app.db.shift.count()).toBe(1);
    });
  });
});
