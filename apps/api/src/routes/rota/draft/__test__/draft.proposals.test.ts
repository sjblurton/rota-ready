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

  async function shiftsOfNextWeek() {
    const rota = await app.request('GET', `${path}/rotas/${NEXT_WEEK}`, { as: OWNER });
    const { shifts } = (await rota.json()) as { shifts: { startsAt: string }[] };
    return shifts.map(({ startsAt }) => startsAt);
  }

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

  describe('when the model proposes a Shift that has already started', () => {
    beforeEach(async () => {
      app.setClock('2026-01-13T10:00:00.000Z');
      app.answerModel.callToolWith([[{ ...TUESDAY_9_TO_5, date: '2026-01-13' }]]);
      response = await app.request('POST', `${path}/rotas/2026-01-19/draft`, { as: OWNER, body: {} });
      await response.text();
    });

    it('is not a Shift of the Week it is drafting', () => {
      expect(app.answerModel.toolCallReplies).toEqual([
        { accepted: false, reply: 'The Shift does not start in this Week.' },
      ]);
    });
  });

  describe('when the model proposes a Shift that ends at close, on a day with no close time', () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([[{ ...TUESDAY_9_TO_5, end: 'close' }]]);
      response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} });
      await response.text();
    });

    it('saves nothing and says there is no close time', () => {
      expect(app.answerModel.toolCallReplies).toEqual([
        { accepted: false, reply: 'The Department has no close time after that start.' },
      ]);
    });
  });

  describe('when the model proposes a half-made Shift', () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([[{ staff_member: 's1', date: '2026-01-13', start: '09:00' }]]);
      response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} });
      await response.text();
    });

    it('saves nothing and tells the model why', () => {
      expect(app.answerModel.toolCallReplies).toEqual([
        { accepted: false, reply: 'The Shift was not in the shape the tool asks for.' },
      ]);
    });
  });

  describe('when the model proposes only a Shift in a Role this Department lacks, on a Week with no Rota yet', () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([[{ ...TUESDAY_9_TO_5, role: 'Bartender' }]]);
      response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} });
      await response.text();
    });

    it('starts no Rota for the Week', async () => {
      expect(await app.db.rota.count({ where: { department: { name: 'Kitchen' } } })).toBe(0);
    });
  });

  describe('when the model proposes Shifts over four turns', () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([
        [TUESDAY_9_TO_5],
        [{ ...TUESDAY_9_TO_5, date: '2026-01-15' }],
        [{ ...TUESDAY_9_TO_5, date: '2026-01-16' }],
        [{ ...TUESDAY_9_TO_5, date: '2026-01-17' }],
      ]);
      response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} });
      await response.text();
    });

    it('asks the model for at most three turns', () => {
      expect(app.answerModel.toolCallRequests[0]?.maxTurns).toBe(3);
    });

    it('saves only the Shifts of the first three turns', async () => {
      expect(await shiftsOfNextWeek()).toHaveLength(3);
    });
  });
});
