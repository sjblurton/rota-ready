import { randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { allowSlowHooks } from '#test/slow-hooks.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { buildReadyMadeVenue } from '#src/ready-made-venue/build-ready-made-venue.js';
import type { Seeder, SeedOwner } from '#src/ready-made-venue/seeder.js';

const FIRST_OWNER = { id: '5c1d9e7a-2b3f-4a60-9d8e-7f6a5b4c3d2e', email: 'first@example.com' };
const SECOND_OWNER = { id: '9e8d7c6b-5a4f-4e3d-8c2b-1a0f9e8d7c6b', email: 'second@example.com' };
const TODAY = '2026-01-07';
const NOW = '2026-01-07T12:00:00.000Z';

interface Venue {
  id: string;
  name: string;
}

async function smallPlan(seeder: Seeder, { owner, today }: { owner: SeedOwner; today: string }) {
  seeder.setClock(new Date(`${today}T10:00:00.000Z`));
  const venue = await seeder.createVenue(owner, { name: 'The Red Lion', timeZone: 'Europe/London' });
  const kitchen = await seeder.firstDepartmentOf(venue);
  const chef = await seeder.addRole(venue, { name: 'Chef', departmentId: kitchen.id });
  await seeder.addStaffMember(venue, { name: 'Sam Jones', email: 'sam@example.com', phone: null, roleId: chef.id });
  return venue;
}

allowSlowHooks();

describe('building the ready-made Venue for two Owners at once', () => {
  let app: TestApp;

  async function build(owner: { id: string; email: string }) {
    return buildReadyMadeVenue({ db: app.db, staffLinkKey: randomBytes(32), owner, today: TODAY, plan: smallPlan });
  }

  async function venuesOf(owner: { id: string; email: string }) {
    return (await (await app.request('GET', '/api/venues', { as: owner })).json()) as Venue[];
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
  });

  afterEach(async () => {
    await app.close();
  });

  describe('when two Owners are given one at the same time', () => {
    let built: Venue[];

    beforeEach(async () => {
      built = await Promise.all([build(FIRST_OWNER), build(SECOND_OWNER)]);
    });

    it('gives each Owner their own whole Venue', async () => {
      const seen = await Promise.all([venuesOf(FIRST_OWNER), venuesOf(SECOND_OWNER)]);
      const staff = await Promise.all(built.map(({ id }) => app.db.staffMember.count({ where: { venueId: id } })));
      expect({
        seen: seen.map((venues) => venues.map(({ id }) => id)),
        sameStaff: new Set(staff).size,
      }).toEqual({
        seen: built.map(({ id }) => [id]),
        sameStaff: 1,
      });
    });
  });
});
