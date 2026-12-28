import type { Comparison, DepartmentDaysWorked } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createPublishedRotaFor,
  createRole,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const WEDNESDAY = '2026-12-23T12:00:00.000Z';
const DRAFT_WEEK = '2026-12-28';

describe('GET .../days-worked/:weekStart beside GET .../comparisons/:weekStart', () => {
  let app: TestApp;
  let weekends: DepartmentDaysWorked['weekends'];
  let compared: Comparison;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(WEDNESDAY);
    await createUser(app.db, OWNER);
    const venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    const kitchen = await firstDepartmentOf(app.db, venue.id);
    const bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    const bartender = await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
    const sam = await createActiveStaffMember(app.db, venue.id, SAM);
    const published = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: '2026-12-14' });
    const draft = await createRotaFor(app.db, { venueId: venue.id, weekStart: DRAFT_WEEK });
    const barDraft = await createRotaFor(app.db, {
      venueId: venue.id,
      weekStart: '2026-12-21',
      departmentId: bar.id,
    });
    await app.db.rotaRow.createMany({
      data: [published, draft].map(({ id }) => ({ rotaId: id, staffMemberId: sam.id })),
    });
    await createShift(app.db, {
      rota: draft,
      staffMemberId: sam.id,
      startsAt: '2027-01-02T18:00:00.000Z',
      endsAt: '2027-01-02T23:00:00.000Z',
    });
    await createShift(app.db, {
      rota: barDraft,
      staffMemberId: sam.id,
      role: bartender.name,
      startsAt: '2026-12-27T18:00:00.000Z',
      endsAt: '2026-12-27T23:00:00.000Z',
    });
    await app.db.unavailableDate.create({
      data: { staffMemberId: sam.id, firstDate: new Date('2026-12-19'), lastDate: new Date('2026-12-19'), note: '' },
    });
    const under = `/api/venues/${venue.id}/departments/${kitchen.id}`;
    const person = await app.request('GET', `${under}/staff-members/${sam.id}/days-worked/${DRAFT_WEEK}`, {
      as: OWNER,
    });
    const everyone = await app.request('GET', `${under}/comparisons/${DRAFT_WEEK}`, { as: OWNER });
    ({ weekends } = (await person.json()) as DepartmentDaysWorked);
    compared = (await everyone.json()) as Comparison;
  });

  afterEach(() => app.close());

  it('marks the Draft, and counts its days as planned', () => {
    expect(weekends[0]).toEqual({ weekStart: DRAFT_WEEK, isDraft: true, saturday: 'planned', sunday: 'off' });
  });

  it('gives the same weekends as Compare, newest first', () => {
    const inCompare = compared.weeks.map((week, index) => ({ ...week, ...compared.staff[0]?.weekends[index] }));
    expect(weekends).toEqual(inCompare.toReversed());
  });
});
