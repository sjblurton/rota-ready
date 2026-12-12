import { randomBytes } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { seedBusyVenue } from './busy-venue.js';
import { reseedVenueOf } from './reseed.js';

const DEV_USER = { id: '3b8f2c1a-5d6e-4f70-8a9b-0c1d2e3f4a5b', email: 'dev@seeded.com' };
const TODAY = '2026-01-07';
const NOW = '2026-01-07T12:00:00.000Z';
const WEEK_AFTER = '2026-01-19';

describe('seeding the busy Venue for the dev User: a Staff Member with no Role in a Department', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
  });

  afterEach(() => app.close());

  describe('when it is seeded', () => {
    let onBarDraft: boolean;
    let rolesByDepartment: { name: string; department: string | undefined }[] | undefined;

    beforeEach(async () => {
      await reseedVenueOf({ db: app.db, staffLinkKey: randomBytes(32) }, DEV_USER, seedBusyVenue, TODAY);
      const [venue] = (await (await app.request('GET', '/api/venues', { as: DEV_USER })).json()) as [{ id: string }];
      const venuePath = `/api/venues/${venue.id}`;
      const getJson = async (path: string) =>
        (await app.request('GET', `${venuePath}${path}`, { as: DEV_USER })).json();
      const departments = (await getJson('/departments')) as { id: string; name: string }[];
      const roles = (await getJson('/roles')) as { name: string; departmentId: string }[];
      const staffMembers = (await getJson('/staff-members')) as {
        id: string;
        name: string;
        roles: { name: string }[];
      }[];
      const bar = departments.find(({ name }) => name === 'Bar');
      if (!bar) throw new Error('The seed has no Bar');
      const barDraft = (await getJson(`/departments/${bar.id}/rotas/${WEEK_AFTER}`)) as {
        rows: { staffMemberId: string }[];
      };
      const nia = staffMembers.find(({ name }) => name === 'Nia Evans');
      const departmentNameOf = (roleName: string) =>
        departments.find(({ id }) => id === roles.find(({ name }) => name === roleName)?.departmentId)?.name;
      onBarDraft = barDraft.rows.some(({ staffMemberId }) => staffMemberId === nia?.id);
      rolesByDepartment = nia?.roles.map(({ name }) => ({ name, department: departmentNameOf(name) }));
    });

    it("puts Nia on the Bar's Draft with no Role in the Bar, as her one Role moved to the Kitchen", () => {
      expect({ onBarDraft, rolesByDepartment }).toEqual({
        onBarDraft: true,
        rolesByDepartment: [{ name: 'Food Runner', department: 'Kitchen' }],
      });
    });
  });
});
