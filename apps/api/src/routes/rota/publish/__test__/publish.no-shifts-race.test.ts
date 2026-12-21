import { plan } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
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

describe('POST publish while another Manager deletes the last Shift of the Rota', () => {
  let app: TestApp;
  let responses: Response[];

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    const venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      plan: plan.free,
    });
    await moveVenueToPro(app.db, venue.id);
    const rotaPath = `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
    const sam = await createActiveStaffMember(app.db, venue.id, SAM);
    const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    const shift = await createShift(app.db, {
      rota: { id: rota.id, venueId: venue.id },
      staffMemberId: sam.id,
      startsAt: '2026-11-16T09:00:00.000Z',
      endsAt: '2026-11-16T17:00:00.000Z',
    });
    const lock = await app.holdRotaLock(rota.id);
    responses = await lock.releaseInOrder([
      () => app.request('DELETE', `${rotaPath}/shifts/${shift.id}`, { as: OWNER }),
      () => app.request('POST', `${rotaPath}/publish`, { as: OWNER }),
    ]);
  });

  afterEach(() => app.close());

  it('deletes the Shift first', () => {
    expect(responses[0]?.status).toBe(204);
  });

  it('refuses the Publish with 409 and the rota_has_no_shifts code', async () => {
    expect([responses[1]?.status, await responses[1]?.json()]).toEqual([409, { code: 'rota_has_no_shifts' }]);
  });

  it('leaves the Rota as a Draft', async () => {
    expect(await app.db.rota.findMany({ select: { status: true } })).toEqual([{ status: 'draft' }]);
  });

  it('sends no email', () => {
    expect(app.outbox.sent).toEqual([]);
  });
});
