import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/send-updates history', () => {
  let app: TestApp;
  let venue: { id: string };
  let rota: { id: string };
  let shift: { id: string };

  async function rotaPath() {
    return `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
  }

  async function sendUpdates() {
    await app.request('POST', `${await rotaPath()}/send-updates`, { as: OWNER });
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    const sam = await createActiveStaffMember(app.db, venue.id, SAM);
    rota = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    shift = await createShift(app.db, {
      rota: { ...rota, venueId: venue.id, status: 'published' },
      staffMemberId: sam.id,
      ...MONDAY_9_TO_5,
    });
  });

  afterEach(() => app.close());

  describe('when nothing changed since Publish', () => {
    beforeEach(sendUpdates);

    it('saves no entry', async () => {
      expect(await app.db.rotaHistoryEntry.count({ where: { kind: 'updates_sent' } })).toBe(0);
    });
  });

  describe('when the Owner moved a Shift and sends updates', () => {
    beforeEach(async () => {
      app.setClock('2026-11-15T10:00:00.000Z');
      await app.request('PATCH', `${await rotaPath()}/shifts/${shift.id}`, {
        as: OWNER,
        body: {
          staffMemberId: (await app.db.shift.findUniqueOrThrow({ where: { id: shift.id } })).staffMemberId,
          startsAt: '2026-11-16T10:00:00.000Z',
          endsAt: '2026-11-16T17:00:00.000Z',
        },
      });
      app.setClock('2026-11-15T11:00:00.000Z');
      await sendUpdates();
    });

    it('saves one entry with the Shifts it told staff about', async () => {
      expect(await app.db.rotaHistoryEntry.findMany({ where: { kind: 'updates_sent' } })).toMatchObject([
        {
          venueId: venue.id,
          rotaId: rota.id,
          userId: OWNER.id,
          after: { shiftIds: [shift.id] },
          occurredAt: new Date('2026-11-15T11:00:00.000Z'),
        },
      ]);
    });
  });
});
