import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createShiftNeed,
  createUser,
  createVenueFor,
  firstDepartmentPath,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const NEXT_WEEK = '2026-01-12';
const SAM = { name: 'Sam Jones', role: 'Chef', email: 'sam@example.com', phone: null };
const TUESDAY_9_TO_5 = { staff_member: 's1', date: '2026-01-13', start: '09:00', end: '17:00', role: 'Chef' };
const WEDNESDAY_9_TO_5 = { ...TUESDAY_9_TO_5, date: '2026-01-14' };
const REPLY = 'Sam could not take Friday.\n<b>Friday</b> is still uncovered.';

function lastEventIn(body: string) {
  const frame = body.trim().split('\n\n').at(-1) ?? '';
  const data = /^data: (.*)$/m.exec(frame)?.[1] ?? 'null';
  return { event: /^event: (.*)$/m.exec(frame)?.[1], data: JSON.parse(data) as unknown };
}

describe('Draft with AI, how a draft ends', () => {
  let app: TestApp;
  let body: string;
  let path: string;
  let venue: { id: string };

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
    await createActiveStaffMember(app.db, venue.id, SAM);
    const { id } = await createShiftNeed(app.db, { venueId: venue.id, roleName: SAM.role });
    await app.db.shiftNeed.update({
      where: { id },
      data: { startsAt: new Date('1970-01-01T09:00:00Z'), endsAt: new Date('1970-01-01T17:00:00Z') },
    });
  });

  afterEach(() => app.close());

  const takeShiftNeedsAway = () => app.db.$executeRawUnsafe('ALTER TABLE shift_needs RENAME TO shift_needs_gone');

  async function draft() {
    const response = await app.request('POST', `${path}/rotas/${NEXT_WEEK}/draft`, { as: OWNER, body: {} });
    body = await response.text();
  }

  describe('when the Shifts added leave a Shift Need uncovered', () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([[WEDNESDAY_9_TO_5]]);
      app.answerModel.replyWith(REPLY);
      await draft();
    });

    it("ends with the model's reply as it was written, and the Shift Need counted as not met", () => {
      expect(lastEventIn(body)).toEqual({ event: 'done', data: { reply: REPLY, unmetShiftNeeds: 1 } });
    });
  });

  describe('when the Shifts added cover every Shift Need', () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([[TUESDAY_9_TO_5]]);
      await draft();
    });

    it('ends with no Shift Need left, and no reply from a model that gave none', () => {
      expect(lastEventIn(body)).toEqual({ event: 'done', data: { reply: null, unmetShiftNeeds: 0 } });
    });
  });

  describe('when a Shift Need falls on a weekday the Department is always closed', () => {
    beforeEach(async () => {
      const { id } = await createShiftNeed(app.db, { venueId: venue.id, roleName: SAM.role });
      await app.db.shiftNeed.update({
        where: { id },
        data: { weekday: 3, startsAt: new Date('1970-01-01T09:00:00Z'), endsAt: new Date('1970-01-01T17:00:00Z') },
      });
      await app.request('PUT', `${path}/opening-hours`, {
        as: OWNER,
        body: { weekdays: [2], periods: [{ opensAt: '09:00', closesAt: '17:00' }] },
      });
      app.answerModel.callToolWith([[TUESDAY_9_TO_5]]);
      await draft();
    });

    it('does not count it as not met', () => {
      expect(lastEventIn(body)).toEqual({ event: 'done', data: { reply: null, unmetShiftNeeds: 0 } });
    });
  });

  describe('when the Shift Needs cannot be read once the Shifts are added', () => {
    beforeEach(async () => {
      app.answerModel.callToolWith([[TUESDAY_9_TO_5, takeShiftNeedsAway]]);
      app.answerModel.replyWith(REPLY);
      await draft();
    });

    afterEach(() => app.db.$executeRawUnsafe('ALTER TABLE IF EXISTS shift_needs_gone RENAME TO shift_needs'));

    it('still ends as done, with the reply and no count', () => {
      expect(lastEventIn(body)).toEqual({ event: 'done', data: { reply: REPLY, unmetShiftNeeds: null } });
    });
  });
});
