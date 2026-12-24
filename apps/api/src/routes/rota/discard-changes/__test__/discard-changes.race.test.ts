import type { DiscardPreview } from '@rota-ready/shared';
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

function mondayFrom(hour: string) {
  return { startsAt: `2026-11-16T${hour}:00:00.000Z`, endsAt: '2026-11-16T17:00:00.000Z' };
}

describe('POST discard changes while another tab changes a Shift of the Rota', () => {
  let app: TestApp;
  let responses: Response[];
  let shiftId: string;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    const venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    const rotaPath = `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
    const sam = await createActiveStaffMember(app.db, venue.id, SAM);
    const rota = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    ({ id: shiftId } = await createShift(app.db, { rota, staffMemberId: sam.id, ...mondayFrom('09') }));
    function moveTo(hour: string) {
      return app.request('PATCH', `${rotaPath}/shifts/${shiftId}`, {
        as: OWNER,
        body: { staffMemberId: sam.id, ...mondayFrom(hour) },
      });
    }
    await moveTo('10');
    const listed = await app.request('GET', `${rotaPath}/discard-changes`, { as: OWNER });
    const { seen } = (await listed.json()) as DiscardPreview;
    const lock = await app.holdRotaLock(rota.id);
    responses = await lock.releaseInOrder([
      () => moveTo('11'),
      () => app.request('POST', `${rotaPath}/discard-changes`, { as: OWNER, body: { seen } }),
    ]);
  });

  afterEach(() => app.close());

  it('refuses the discard with 409 and the rota_changed_since_seen code', async () => {
    expect([responses[1]?.status, await responses[1]?.json()]).toEqual([409, { code: 'rota_changed_since_seen' }]);
  });

  it('keeps the change made in the other tab', async () => {
    expect(await app.db.shift.findUniqueOrThrow({ where: { id: shiftId }, select: { startsAt: true } })).toEqual({
      startsAt: new Date(mondayFrom('11').startsAt),
    });
  });
});
