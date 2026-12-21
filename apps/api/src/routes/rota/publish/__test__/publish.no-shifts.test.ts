import { plan } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  moveVenueToPro,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const MONDAY_9_TO_5 = {
  startsAt: '2026-11-16T09:00:00.000Z',
  endsAt: '2026-11-16T17:00:00.000Z',
};

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/publish for a Week with no Shifts', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let path: string;

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      plan: plan.free,
    });
    await moveVenueToPro(app.db, ownVenue.id);
    path = `${await firstDepartmentPath(app.db, ownVenue.id)}/rotas/${WEEK_START}/publish`;
  });

  afterEach(() => app.close());

  describe('when the Owner publishes a Week that has not been opened', () => {
    beforeEach(async () => {
      response = await app.request('POST', path, { as: OWNER });
    });

    it('responds with 409 and the rota_has_no_shifts code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'rota_has_no_shifts' }]);
    });

    it('stores no Published Rota', async () => {
      expect(await app.db.rota.count({ where: { status: 'published' } })).toBe(0);
    });
  });

  describe('when the Owner publishes a Draft Rota that has a Rota Row but no Shifts', () => {
    beforeEach(async () => {
      const rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
      const sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
      await app.db.rotaRow.create({ data: { rotaId: rota.id, staffMemberId: sam.id } });
      response = await app.request('POST', path, { as: OWNER });
    });

    it('responds with 409 and the rota_has_no_shifts code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'rota_has_no_shifts' }]);
    });

    it('leaves the Rota as a Draft', async () => {
      expect(await app.db.rota.findMany({ select: { status: true, publishedAt: true } })).toEqual([
        { status: 'draft', publishedAt: null },
      ]);
    });

    it('sends no email', () => {
      expect(app.outbox.sent).toEqual([]);
    });
  });

  describe('when the only Shift of a Draft Rota has been deleted', () => {
    beforeEach(async () => {
      const rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
      const sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
      const shift = await createShift(app.db, {
        rota: { id: rota.id, venueId: ownVenue.id },
        staffMemberId: sam.id,
        ...MONDAY_9_TO_5,
      });
      await app.request('DELETE', `${path.replace('/publish', '')}/shifts/${shift.id}`, { as: OWNER });
      response = await app.request('POST', path, { as: OWNER });
    });

    it('responds with 409 and the rota_has_no_shifts code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'rota_has_no_shifts' }]);
    });

    it('sends no email', () => {
      expect(app.outbox.sent).toEqual([]);
    });
  });

  describe('when the Owner publishes a Published Rota that has no Shifts', () => {
    beforeEach(async () => {
      await createPublishedRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START });
      response = await app.request('POST', path, { as: OWNER });
    });

    it('responds with 409 and the rota_already_published code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'rota_already_published' }]);
    });

    it('keeps the Rota Published', async () => {
      expect(await app.db.rota.findMany({ select: { status: true } })).toEqual([{ status: 'published' }]);
    });
  });
});
