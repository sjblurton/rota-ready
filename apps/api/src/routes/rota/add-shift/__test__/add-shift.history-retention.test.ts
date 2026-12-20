import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createRotaFor, createUser, createVenueFor, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const OLDER_THAN_12_MONTHS = new Date('2025-11-13T10:00:00.000Z');
const WITHIN_12_MONTHS = new Date('2025-11-15T10:00:00.000Z');

describe('Rota History retention when a Shift is added', () => {
  let app: TestApp;
  let venue: { id: string };
  let rota: { id: string };

  function entryAt(occurredAt: Date) {
    return {
      venueId: venue.id,
      rotaId: rota.id,
      userId: OWNER.id,
      kind: 'published' as const,
      occurredAt,
    };
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    const sam = await createActiveStaffMember(app.db, venue.id, SAM);
    rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    await app.db.rotaRow.create({ data: { rotaId: rota.id, staffMemberId: sam.id } });
    await app.db.rotaHistoryEntry.createMany({
      data: [entryAt(OLDER_THAN_12_MONTHS), entryAt(WITHIN_12_MONTHS)],
    });
    await app.request('POST', `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}/shifts`, {
      as: OWNER,
      body: { staffMemberId: sam.id, ...MONDAY_9_TO_5 },
    });
  });

  afterEach(() => app.close());

  it('deletes the entry older than 12 months and keeps the newer ones', async () => {
    const entries = await app.db.rotaHistoryEntry.findMany({ orderBy: { occurredAt: 'asc' } });
    expect(entries.map(({ kind, occurredAt }) => [kind, occurredAt.toISOString()])).toEqual([
      ['published', WITHIN_12_MONTHS.toISOString()],
      ['shift_added', '2026-11-14T10:00:00.000Z'],
    ]);
  });
});
