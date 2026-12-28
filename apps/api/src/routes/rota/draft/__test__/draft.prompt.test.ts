import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createShiftNeed,
  createDepartment,
  createRole,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const NEXT_WEEK = '2026-01-12';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: '07700 900123' };
const TUESDAY_9_TO_5 = { staff_member: 's1', date: '2026-01-13', start: '09:00', end: '17:00', role: 'Chef' };
const SAMS_WEDNESDAY_AT_THE_BAR = {
  startsAt: '2026-01-14T12:00:00.000Z',
  endsAt: '2026-01-14T18:00:00.000Z',
  role: 'Bartender',
};

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/draft', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let path: string;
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
    path = await firstDepartmentPath(app.db, venue.id);
    const bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    await createShiftNeed(app.db, { venueId: venue.id, roleName: SAM.role });
    await createShift(app.db, {
      rota: await createRotaFor(app.db, { venueId: venue.id, weekStart: NEXT_WEEK, departmentId: bar.id }),
      staffMemberId: sam.id,
      ...SAMS_WEDNESDAY_AT_THE_BAR,
    });
  });

  afterEach(() => app.close());

  describe('when the Venue has only one Department', () => {
    beforeEach(async () => {
      await app.db.department.updateMany({
        where: { venueId: venue.id, name: 'Bar' },
        data: { archivedAt: new Date('2026-01-01T00:00:00Z') },
      });
      app.answerModel.callToolWith([[TUESDAY_9_TO_5]]);
      response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} });
      await response.text();
    });

    it("gives the model the Venue's name in place of the Department's", () => {
      expect(app.answerModel.toolCallRequests[0]?.prompt).toContain('Venue: The Crown\nDepartment: The Crown\n');
    });
  });

  describe('when the Owner asks for a draft with instructions', () => {
    beforeEach(async () => {
      response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, {
        as: OWNER,
        body: { instructions: '  Sam is off on Thursday.  ' },
      });
      await response.text();
    });

    it('gives the model the trimmed instructions in their own block', () => {
      expect(app.answerModel.toolCallRequests[0]?.prompt).toContain(
        '<instructions>\nSam is off on Thursday.\n</instructions>',
      );
    });

    it("gives the model Sam's Bar Shift as one in another Department", () => {
      expect(app.answerModel.toolCallRequests[0]?.prompt).toContain(
        'This Week:\n- Wed 14 Jan (2026-01-14), 12:00–18:00: s1, Bartender, Bar Department',
      );
    });

    it('names the Department by its own name, as the Venue has two', () => {
      expect(app.answerModel.toolCallRequests[0]?.prompt).toContain('Venue: The Crown\nDepartment: Kitchen\n');
    });

    it('gives the model no email address, phone number or ID', () => {
      const prompt = app.answerModel.toolCallRequests[0]?.prompt ?? '';
      expect([SAM.email, SAM.phone, venue.id, sam.id].filter((secret) => prompt.includes(secret))).toEqual([]);
    });
  });
});
