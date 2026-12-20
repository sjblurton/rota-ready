import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import type { Db } from '#src/lib/db.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const THIS_WEEK = '2026-11-23';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };

interface CopyResult {
  rota: {
    status: string;
    shifts: {
      staffMemberId: string;
      startsAt: string;
      endsAt: string;
      role: string | null;
      notes: string | null;
    }[];
  };
  skippedShifts: number;
}

type CopyPathArguments = { venueId: string; weekStart?: string };

async function copyPath(db: Db, { venueId, weekStart = THIS_WEEK }: CopyPathArguments) {
  return `${await firstDepartmentPath(db, venueId)}/rotas/${weekStart}/copy-last-week`;
}

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/copy-last-week', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let sam: { id: string; usualRoleId: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-20T10:00:00.000Z');
    await createUser(app.db, OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
    });
    sam = await createActiveStaffMember(app.db, ownVenue.id, SAM);
  });

  afterEach(() => app.close());

  describe.each([
    {
      change: 'the clocks go forward in March',
      lastWeek: '2026-03-23',
      thisWeek: '2026-03-30',
      last: { startsAt: '2026-03-23T18:00:00.000Z', endsAt: '2026-03-23T23:00:00.000Z' },
      copied: { startsAt: '2026-03-30T17:00:00.000Z', endsAt: '2026-03-30T22:00:00.000Z' },
    },
    {
      change: 'the clocks go back in October',
      lastWeek: '2026-10-19',
      thisWeek: '2026-10-26',
      last: { startsAt: '2026-10-19T17:00:00.000Z', endsAt: '2026-10-19T22:00:00.000Z' },
      copied: { startsAt: '2026-10-26T18:00:00.000Z', endsAt: '2026-10-26T23:00:00.000Z' },
    },
  ])('when the Owner copies an 18:00–23:00 Shift across $change', ({ lastWeek, thisWeek, last, copied }) => {
    beforeEach(async () => {
      app.setClock(`${lastWeek}T08:00:00.000Z`);
      const rota = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: lastWeek });
      await createShift(app.db, { rota, staffMemberId: sam.id, ...last });
      response = await app.request('POST', await copyPath(app.db, { venueId: ownVenue.id, weekStart: thisWeek }), {
        as: OWNER,
      });
    });

    it('keeps it at 18:00–23:00 local time', async () => {
      expect(((await response.json()) as CopyResult).rota.shifts).toMatchObject([copied]);
    });
  });

  describe('when a 16-hour Overnight Shift would land on the night the clocks go back', () => {
    beforeEach(async () => {
      app.setClock('2026-10-12T08:00:00.000Z');
      const lastWeek = await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: '2026-10-12' });
      await createShift(app.db, {
        rota: lastWeek,
        staffMemberId: sam.id,
        startsAt: '2026-10-17T15:00:00.000Z',
        endsAt: '2026-10-18T07:00:00.000Z',
      });
      response = await app.request('POST', await copyPath(app.db, { venueId: ownVenue.id, weekStart: '2026-10-19' }), {
        as: OWNER,
      });
    });

    it('skips it, since it would run 17 hours', async () => {
      expect((await response.json()) as CopyResult).toMatchObject({
        rota: { shifts: [] },
        skippedShifts: 1,
      });
    });
  });
});
