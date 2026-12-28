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
const KIT = { name: 'Kit Quiet', role: 'Bar', email: null, phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const MONDAY_10_TO_5 = { startsAt: '2026-11-16T10:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };

describe('POST /api/venues/:venueId/departments/:departmentId/rotas/:weekStart/send-updates for a Staff Member with no email', () => {
  let app: TestApp;
  let response: Response;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    const venue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      timeZone: 'Europe/London',
      plan: plan.free,
    });
    await moveVenueToPro(app.db, venue.id);
    const sam = await createActiveStaffMember(app.db, venue.id, SAM);
    const kit = await createActiveStaffMember(app.db, venue.id, KIT);
    const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    const samsMonday = await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY_9_TO_5 });
    const kitsMonday = await createShift(app.db, { rota, staffMemberId: kit.id, ...MONDAY_9_TO_5 });
    const rotaPath = `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
    await app.request('POST', `${rotaPath}/publish`, { as: OWNER });
    app.outbox.sent.length = 0;
    await app.request('PATCH', `${rotaPath}/shifts/${samsMonday.id}`, {
      as: OWNER,
      body: { staffMemberId: sam.id, ...MONDAY_10_TO_5 },
    });
    await app.request('PATCH', `${rotaPath}/shifts/${kitsMonday.id}`, {
      as: OWNER,
      body: { staffMemberId: kit.id, ...MONDAY_10_TO_5 },
    });
    response = await app.request('POST', `${rotaPath}/send-updates`, { as: OWNER });
  });

  afterEach(() => app.close());

  it('responds with 200, Kit as No email with their link and what changed, and Sam as sent with nothing to show', async () => {
    const shift = {
      kind: 'changed',
      startsAt: MONDAY_10_TO_5.startsAt,
      endsAt: MONDAY_10_TO_5.endsAt,
      untilClose: false,
      previous: { startsAt: MONDAY_9_TO_5.startsAt, endsAt: MONDAY_9_TO_5.endsAt, untilClose: false },
    };
    expect([response.status, await response.json()]).toEqual([
      200,
      {
        notifiedBy: 'rota_ready',
        emails: [
          {
            staffMemberId: expect.any(String),
            name: KIT.name,
            status: 'no_email',
            phone: null,
            staffLinkToken: expect.any(String),
            updates: [shift],
          },
          {
            staffMemberId: expect.any(String),
            name: SAM.name,
            status: 'sent',
            phone: null,
            staffLinkToken: expect.any(String),
            updates: [],
          },
        ],
      },
    ]);
  });

  it('emails only Sam', () => {
    expect(app.outbox.sent.map(({ to }) => to)).toEqual([SAM.email]);
  });
});
