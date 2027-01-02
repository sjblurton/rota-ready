import { departmentAccessLevel } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createManagerFor,
  createRole,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  giveDepartmentAccess,
  moveVenueToPreview,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const MANAGER = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'manager@example.com' };
const NEXT_WEEK = '2026-01-12';

type TuesdayForArguments = { staffMemberId: string; roleId: string | null };

function tuesdayFor({ staffMemberId, roleId }: TuesdayForArguments) {
  return {
    staffMemberId,
    startsAt: '2026-01-13T09:00:00.000Z',
    endsAt: '2026-01-13T17:00:00.000Z',
    untilClose: false,
    roleId,
    notes: null,
  };
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

describe('when a Manager who can edit the Kitchen reaches from its Rota', () => {
  let app: TestApp;
  let venueId: string;
  let kitchen: { id: string };
  let bar: { id: string };
  let chef: { id: string };
  let bartender: { id: string };
  let barRole: { id: string };
  let chefRole: { id: string };
  let porterRole: { id: string };

  const rotaPath = (departmentId: string) => `/api/venues/${venueId}/departments/${departmentId}/rotas/${NEXT_WEEK}`;

  function asManager(method: Method, path: string, body?: object) {
    return app.request(method, path, { as: MANAGER, body });
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, MANAGER);
    const venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', firstDepartment: 'Kitchen' });
    venueId = venue.id;
    await moveVenueToPreview(app.db, venueId);
    kitchen = await firstDepartmentOf(app.db, venueId);
    bar = await createDepartment(app.db, { venueId, name: 'Bar' });
    chefRole = await createRole(app.db, { venueId, name: 'Chef', departmentId: kitchen.id });
    porterRole = await createRole(app.db, { venueId, name: 'Pot Wash', departmentId: kitchen.id });
    barRole = await createRole(app.db, { venueId, name: 'Bartender', departmentId: bar.id });
    chef = await createActiveStaffMember(app.db, venueId, {
      name: 'Priya Shah',
      role: 'Chef',
      email: 'priya@example.com',
      phone: '07700 900123',
    });
    await app.db.staffMember.update({ where: { id: chef.id }, data: { note: 'Prefers early starts' } });
    bartender = await createActiveStaffMember(app.db, venueId, {
      name: 'Tom Okafor',
      role: 'Bartender',
      email: null,
      phone: '07700 900456',
    });
    await createManagerFor(app.db, { userId: MANAGER.id, venueId });
    await giveDepartmentAccess(app.db, {
      userId: MANAGER.id,
      departmentId: kitchen.id,
      level: departmentAccessLevel.edit,
    });
    await giveDepartmentAccess(app.db, {
      userId: MANAGER.id,
      departmentId: bar.id,
      level: departmentAccessLevel.view,
    });
  });

  afterEach(() => app.close());

  describe.each([
    ['a Shift in a Bar Role', () => ['shifts', tuesdayFor({ staffMemberId: chef.id, roleId: barRole.id })] as const],
    [
      'a Shift for somebody who only works the Bar',
      () => ['shifts', tuesdayFor({ staffMemberId: bartender.id, roleId: chefRole.id })] as const,
    ],
    [
      'several days for somebody who only works the Bar',
      () => ['shift-days', { shifts: [tuesdayFor({ staffMemberId: bartender.id, roleId: chefRole.id })] }] as const,
    ],
    [
      'rest warnings for somebody who only works the Bar',
      () => ['rest-warnings', tuesdayFor({ staffMemberId: bartender.id, roleId: chefRole.id })] as const,
    ],
    ['a row for somebody who only works the Bar', () => ['rows', { staffMemberId: bartender.id }] as const],
    [
      'a Kitchen Role for somebody who only works the Bar',
      () => ['rows', { staffMemberId: bartender.id, roleId: porterRole.id }] as const,
    ],
    ['a Bar Role for a Chef', () => ['rows', { staffMemberId: chef.id, roleId: barRole.id }] as const],
  ])('when the Manager asks for %s', (_, reach) => {
    let response: Response;

    beforeEach(async () => {
      const [endpoint, body] = reach();
      response = await asManager('POST', `${rotaPath(kitchen.id)}/${endpoint}`, body);
    });

    it('is refused with a 404', () => {
      expect(response.status).toBe(404);
    });

    it('saves no Shift', async () => {
      expect(await app.db.shift.count()).toBe(0);
    });

    it('saves no row', async () => {
      expect(await app.db.rotaRow.count()).toBe(0);
    });

    it('gives nobody a Role', async () => {
      expect(await app.db.staffMemberRole.count()).toBe(2);
    });
  });

  describe.each([
    ['to a Bar Role', () => tuesdayFor({ staffMemberId: chef.id, roleId: barRole.id })],
    ['to somebody who only works the Bar', () => tuesdayFor({ staffMemberId: bartender.id, roleId: chefRole.id })],
  ])('when the Manager moves a Kitchen Shift %s', (_, changed) => {
    let response: Response;

    beforeEach(async () => {
      const added = await asManager(
        'POST',
        `${rotaPath(kitchen.id)}/shifts`,
        tuesdayFor({ staffMemberId: chef.id, roleId: chefRole.id }),
      );
      const { id } = (await added.json()) as { id: string };
      response = await asManager('PATCH', `${rotaPath(kitchen.id)}/shifts/${id}`, { ...changed(), version: 1 });
    });

    it('is refused with a 404', () => {
      expect(response.status).toBe(404);
    });
  });

  describe('when the Manager gives a Chef another Kitchen Role', () => {
    let response: Response;

    beforeEach(async () => {
      response = await asManager('POST', `${rotaPath(kitchen.id)}/rows`, {
        staffMemberId: chef.id,
        roleId: porterRole.id,
      });
    });

    it('is accepted', () => {
      expect(response.status).toBe(201);
    });

    it('gives the Chef that Role', async () => {
      const listed = await asManager('GET', `/api/venues/${venueId}/staff-members`);
      const [{ roles }] = (await listed.json()) as [{ roles: { name: string }[] }];
      expect(roles.map(({ name }) => name)).toEqual(['Chef', 'Pot Wash']);
    });
  });

  describe('when the Manager sends the very days of a Bar Shift whose Role has since moved to the Kitchen', () => {
    let answer: { added: unknown[]; refused: { code: string }[] };

    beforeEach(async () => {
      const rota = await createRotaFor(app.db, { venueId, weekStart: NEXT_WEEK, departmentId: bar.id });
      const request = tuesdayFor({ staffMemberId: chef.id, roleId: barRole.id });
      const barShift = await createShift(app.db, {
        rota,
        staffMemberId: chef.id,
        role: 'Bartender',
        startsAt: request.startsAt,
        endsAt: request.endsAt,
      });
      await app.db.shift.update({ where: { id: barShift.id }, data: { notes: 'Cellar keys' } });
      await app.db.role.update({ where: { id: barRole.id }, data: { departmentId: kitchen.id } });
      await app.db.departmentAccess.deleteMany({ where: { userId: MANAGER.id, departmentId: bar.id } });
      const response = await asManager('POST', `${rotaPath(kitchen.id)}/shift-days`, {
        shifts: [{ ...request, notes: 'Cellar keys' }],
      });
      answer = (await response.json()) as typeof answer;
    });

    it("does not answer with the Bar's Shift", () => {
      expect(answer.added).toEqual([]);
    });

    it('refuses the day as a clash with another Department', () => {
      expect(answer.refused.map(({ code }) => code)).toEqual(['shift_overlaps_other_department']);
    });
  });

  describe('when somebody who only works the Bar was told of a Shift that is now a Chef’s, and has no row', () => {
    let named: string[];

    beforeEach(async () => {
      const rota = await createRotaFor(app.db, { venueId, weekStart: NEXT_WEEK, departmentId: kitchen.id });
      const request = tuesdayFor({ staffMemberId: chef.id, roleId: chefRole.id });
      const shift = await createShift(app.db, {
        rota,
        staffMemberId: chef.id,
        role: 'Chef',
        startsAt: request.startsAt,
        endsAt: request.endsAt,
      });
      await app.db.shift.update({
        where: { id: shift.id },
        data: {
          notifiedStaffMemberId: bartender.id,
          notifiedStartsAt: new Date(request.startsAt),
          notifiedEndsAt: new Date(request.endsAt),
        },
      });
      const response = await asManager('GET', `/api/venues/${venueId}/staff-members`);
      named = ((await response.json()) as { name: string }[]).map(({ name }) => name).toSorted();
    });

    it('names them for the removed Shift still waiting to be sent', () => {
      expect(named).toEqual(['Priya Shah', 'Tom Okafor']);
    });
  });

  describe('when somebody on the Kitchen Rota no longer works a Kitchen Role', () => {
    let response: Response;

    beforeEach(async () => {
      const rota = await createRotaFor(app.db, { venueId, weekStart: NEXT_WEEK, departmentId: kitchen.id });
      await app.db.rotaRow.create({ data: { rotaId: rota.id, staffMemberId: bartender.id } });
      response = await asManager(
        'POST',
        `${rotaPath(kitchen.id)}/shifts`,
        tuesdayFor({ staffMemberId: bartender.id, roleId: chefRole.id }),
      );
    });

    it('can still be given a Kitchen Shift', () => {
      expect(response.status).toBe(201);
    });
  });
});
