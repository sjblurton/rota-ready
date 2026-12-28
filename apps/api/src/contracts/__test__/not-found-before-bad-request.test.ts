import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { plan } from '@rota-ready/shared';
import {
  createActiveStaffMember,
  createDepartment,
  createRole,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const WEEK_START = '2026-11-16';
const MONDAY_9_TO_5 = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };
const INVALID_BODY = { invalid: true };

type Method = 'POST' | 'PUT' | 'PATCH';

interface Scene {
  venueId: string;
  departmentId: string;
  shiftId: string;
  shiftNeedId: string;
}

const editShiftPath = ({ departmentId, shiftId }: Scene) =>
  `/departments/${departmentId}/rotas/${WEEK_START}/shifts/${shiftId}`;

const endpoints: [string, Method, (scene: Scene) => string][] = [
  ['add a row', 'POST', ({ departmentId }) => `/departments/${departmentId}/rotas/${WEEK_START}/rows`],
  ['add a Shift', 'POST', ({ departmentId }) => `/departments/${departmentId}/rotas/${WEEK_START}/shifts`],
  [
    'add a Shift to several days',
    'POST',
    ({ departmentId }) => `/departments/${departmentId}/rotas/${WEEK_START}/shift-days`,
  ],
  ['edit a Shift', 'PATCH', editShiftPath],
  ['set Opening Hours', 'PUT', ({ departmentId }) => `/departments/${departmentId}/opening-hours`],
  ['add a Shift Need', 'POST', ({ departmentId }) => `/departments/${departmentId}/shift-needs`],
  [
    'edit a Shift Need',
    'PUT',
    ({ departmentId, shiftNeedId }) => `/departments/${departmentId}/shift-needs/${shiftNeedId}`,
  ],
];

describe('a request that names a record in its path and sends an invalid body', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let ownDepartment: { id: string };
  let archivedDepartment: { id: string };
  let theirDepartment: { id: string };
  let shiftId: string;
  let shiftNeedId: string;

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, {
      name: 'The Crown',
      firstDepartment: 'Kitchen',
      plan: plan.preview,
    });
    const otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, {
      name: 'The Anchor',
      firstDepartment: 'Bar',
      plan: plan.preview,
    });
    ownDepartment = await firstDepartmentOf(app.db, ownVenue.id);
    theirDepartment = await firstDepartmentOf(app.db, otherVenue.id);
    archivedDepartment = await createDepartment(app.db, {
      venueId: ownVenue.id,
      name: 'Terrace',
      archivedAt: new Date('2026-01-01'),
    });
    const sam = await createActiveStaffMember(app.db, ownVenue.id, {
      name: 'Sam Jones',
      role: 'Chef',
      email: 'sam@example.com',
      phone: null,
    });
    shiftId = (
      await createShift(app.db, {
        rota: await createRotaFor(app.db, { venueId: ownVenue.id, weekStart: WEEK_START }),
        staffMemberId: sam.id,
        ...MONDAY_9_TO_5,
      })
    ).id;
    const chef = await createRole(app.db, { venueId: ownVenue.id, name: 'Cook', departmentId: ownDepartment.id });
    const added = await app.request('POST', `/api/venues/${ownVenue.id}/departments/${ownDepartment.id}/shift-needs`, {
      as: OWNER,
      body: { weekday: 5, roleId: chef.id, startTime: '18:00', endTime: null, headcount: 2 },
    });
    shiftNeedId = ((await added.json()) as { id: string }).id;
  });

  afterEach(() => app.close());

  function send(method: Method, path: (scene: Scene) => string, scene: Partial<Scene>) {
    const full = { venueId: ownVenue.id, departmentId: ownDepartment.id, shiftId, shiftNeedId, ...scene };
    return app.request(method, `/api/venues/${full.venueId}${path(full)}`, { as: OWNER, body: INVALID_BODY });
  }

  describe.each(endpoints)('when the Owner sends it to %s', (_name, method, path) => {
    describe("when the Owner's own Department is named", () => {
      beforeEach(async () => {
        response = await send(method, path, {});
      });

      it('responds with 400 invalid_request', async () => {
        expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
      });
    });

    describe("when another Venue's Department is named", () => {
      beforeEach(async () => {
        response = await send(method, path, { departmentId: theirDepartment.id });
      });

      it('responds with 404 not_found', async () => {
        expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
      });
    });

    describe('when an archived Department is named', () => {
      beforeEach(async () => {
        response = await send(method, path, { departmentId: archivedDepartment.id });
      });

      it('responds with 404 not_found', async () => {
        expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
      });
    });

    describe("when a Department that isn't there is named", () => {
      beforeEach(async () => {
        response = await send(method, path, { departmentId: randomUUID() });
      });

      it('responds with 404 not_found', async () => {
        expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
      });
    });
  });

  describe("when the Owner edits a Shift that isn't there", () => {
    beforeEach(async () => {
      response = await send('PATCH', editShiftPath, { shiftId: randomUUID() });
    });

    it('responds with 404 not_found', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });
});
