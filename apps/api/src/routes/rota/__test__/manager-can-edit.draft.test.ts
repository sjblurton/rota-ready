import { departmentAccessLevel } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createManagerFor,
  createRole,
  createRotaFor,
  createShift,
  createShiftNeed,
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

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

describe('when a Manager can edit the Kitchen and view the Bar', () => {
  let app: TestApp;
  let venueId: string;
  let kitchen: { id: string };
  let bar: { id: string };
  let chef: { id: string };
  let barRole: { id: string };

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
    await createRole(app.db, { venueId, name: 'Chef', departmentId: kitchen.id });
    await createRole(app.db, { venueId, name: 'Pot Wash', departmentId: kitchen.id });
    barRole = await createRole(app.db, { venueId, name: 'Bartender', departmentId: bar.id });
    chef = await createActiveStaffMember(app.db, venueId, {
      name: 'Priya Shah',
      role: 'Chef',
      email: 'priya@example.com',
      phone: '07700 900123',
    });
    await app.db.staffMember.update({ where: { id: chef.id }, data: { note: 'Prefers early starts' } });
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

  describe('when the Manager drafts for a Chef with a note, who also works the Bar', () => {
    let prompt: string;

    beforeEach(async () => {
      await app.db.staffMemberRole.create({ data: { staffMemberId: chef.id, roleId: barRole.id } });
      const rota = await createRotaFor(app.db, { venueId, weekStart: NEXT_WEEK, departmentId: bar.id });
      await createShift(app.db, {
        rota,
        staffMemberId: chef.id,
        startsAt: '2026-01-13T12:00:00.000Z',
        endsAt: '2026-01-13T18:00:00.000Z',
        untilClose: false,
        role: 'Bartender',
      });
      await createShiftNeed(app.db, { venueId, roleName: 'Chef' });
      app.answerModel.callToolWith([[]]);
      await (await asManager('POST', `${rotaPath(kitchen.id)}/draft`, {})).text();
      prompt = app.answerModel.toolCallRequests[0]?.prompt ?? '';
    });

    it('sends Claude the Chef', () => {
      expect(prompt).toContain('Priya Shah');
    });

    it('leaves the note out of what Claude is sent', () => {
      expect(prompt).not.toContain('Prefers early starts');
    });

    it("lists the Chef's Kitchen Role alone", () => {
      expect(prompt).toContain('- s1: Priya Shah; can work: Chef; usual Role: Chef;');
    });

    it('names the other Department of their Shift', () => {
      expect(prompt).toContain('12:00–18:00: s1, Bar Department');
    });

    it('names no Role of that Department', () => {
      expect(prompt).not.toContain('Bartender');
    });
  });
});
