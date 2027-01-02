import type { StaffMember } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createRole, createUser, createVenueFor, firstDepartmentPath } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const ALEX = { name: 'Alex Smith', role: 'Bar', email: 'alex@example.com', phone: null };
const WEEK_START = '2026-11-16';

describe("GET /api/venues/:venueId/staff-members after a change, on the Staff Member's version", () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let alexId: string;
  let bar: { id: string };
  let floor: { id: string };
  let cellar: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock('2026-11-14T10:00:00.000Z');
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    bar = await createRole(app.db, { venueId: venue.id, name: 'Bar' });
    floor = await createRole(app.db, { venueId: venue.id, name: 'Floor' });
    cellar = await createRole(app.db, { venueId: venue.id, name: 'Cellar' });
    alexId = (await createActiveStaffMember(app.db, venue.id, ALEX)).id;
    await app.db.staffMemberRole.create({ data: { staffMemberId: alexId, roleId: floor.id } });
  });

  afterEach(() => app.close());

  function alexPath() {
    return `/api/venues/${venue.id}/staff-members/${alexId}`;
  }

  function send(method: 'GET' | 'POST' | 'PUT' | 'PATCH', path: string, body?: object) {
    return app.request(method, path, { as: OWNER, body });
  }

  async function addAlexToTheWeek(roleId: string) {
    const path = `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}/rows`;
    return send('POST', path, { staffMemberId: alexId, roleId });
  }

  type MergeRoleArguments = { roleId: string; intoRoleId: string };

  function mergeRole({ roleId, intoRoleId }: MergeRoleArguments) {
    return send('POST', `/api/venues/${venue.id}/roles/${roleId}/merge`, { intoRoleId });
  }

  function archiveRole(roleId: string) {
    return send('POST', `/api/venues/${venue.id}/roles/${roleId}/archive`);
  }

  async function answeredAndAlexVersion() {
    const list = await send('GET', `/api/venues/${venue.id}/staff-members`);
    const [alex] = (await list.json()) as StaffMember[];
    return [response.ok, alex?.version];
  }

  describe.each([
    {
      change: "edits Alex's name, email and phone",
      make: () => send('PATCH', alexPath(), { name: 'Alex Smyth', email: ALEX.email, phone: '07700 900123' }),
    },
    {
      change: "sets Alex's hours",
      make: () => send('PUT', `${alexPath()}/hours`, { targetHours: 20, maximumHours: 30 }),
    },
    {
      change: "sets Alex's Roles and usual Role",
      make: () => send('PUT', `${alexPath()}/roles`, { roleIds: [bar.id, floor.id], usualRoleId: floor.id }),
    },
    { change: "writes Alex's note", make: () => send('PUT', `${alexPath()}/note`, { note: 'No closes.' }) },
    { change: "regenerates Alex's Staff Link", make: () => send('POST', `${alexPath()}/staff-link/regenerate`) },
    { change: 'adds Alex to a Week in a Role they do not have', make: () => addAlexToTheWeek(cellar.id) },
    {
      change: "merges Alex's usual Role into another",
      make: () => mergeRole({ roleId: bar.id, intoRoleId: cellar.id }),
    },
    {
      change: 'merges another Role Alex has into one they do not',
      make: () => mergeRole({ roleId: floor.id, intoRoleId: cellar.id }),
    },
    { change: 'archives a Role Alex has', make: () => archiveRole(floor.id) },
  ])('when the Owner $change', ({ make }) => {
    beforeEach(async () => {
      response = await make();
    });

    it('lists Alex at the next version', async () => {
      expect(await answeredAndAlexVersion()).toEqual([true, 2]);
    });
  });

  describe.each([
    { change: "opens Alex's Staff Link, which is made then", make: () => send('GET', `${alexPath()}/staff-link`) },
    { change: 'adds Alex to a Week in a Role they already have', make: () => addAlexToTheWeek(floor.id) },
    { change: 'merges a Role Alex does not have', make: () => mergeRole({ roleId: cellar.id, intoRoleId: floor.id }) },
    { change: 'archives a Role Alex does not have', make: () => archiveRole(cellar.id) },
  ])('when the Owner $change', ({ make }) => {
    beforeEach(async () => {
      response = await make();
    });

    it("leaves Alex's version", async () => {
      expect(await answeredAndAlexVersion()).toEqual([true, 1]);
    });
  });
});
