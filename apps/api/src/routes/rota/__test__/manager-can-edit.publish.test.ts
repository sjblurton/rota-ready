import { departmentAccessLevel } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createManagerFor,
  createRole,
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

describe('when a Manager can edit the Kitchen and view the Bar', () => {
  let app: TestApp;
  let venueId: string;
  let kitchen: { id: string };
  let bar: { id: string };
  let chef: { id: string };
  let chefRole: { id: string };

  const rotaPath = (departmentId: string) => `/api/venues/${venueId}/departments/${departmentId}/rotas/${NEXT_WEEK}`;

  function asManager(method: Method, path: string, body?: object) {
    return app.request(method, path, { as: MANAGER, body });
  }

  function addChefsShift() {
    return asManager(
      'POST',
      `${rotaPath(kitchen.id)}/shifts`,
      tuesdayFor({ staffMemberId: chef.id, roleId: chefRole.id }),
    );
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
    await createRole(app.db, { venueId, name: 'Pot Wash', departmentId: kitchen.id });
    await createRole(app.db, { venueId, name: 'Bartender', departmentId: bar.id });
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

  describe('when the Manager adds a Shift and Publishes', () => {
    let published: unknown;

    beforeEach(async () => {
      await addChefsShift();
      published = await (await asManager('POST', `${rotaPath(kitchen.id)}/publish`)).json();
    });

    it('emails the Staff Member', () => {
      expect(app.outbox.sent.map(({ to }) => to)).toEqual(['priya@example.com']);
    });

    it('tells the Manager who was emailed', () => {
      expect(published).toMatchObject({ emails: [{ staffMemberId: chef.id, name: 'Priya Shah', status: 'sent' }] });
    });

    it('sends the Manager no Staff Link', () => {
      expect(published).toMatchObject({ emails: [{ staffLinkToken: null }] });
    });

    it('sends the Manager no phone number', () => {
      expect(published).toMatchObject({ emails: [{ phone: null }] });
    });

    it('records the Manager in the Rota History', async () => {
      const entries = await app.db.rotaHistoryEntry.findMany();
      expect(entries.map(({ userId }) => userId)).toEqual([MANAGER.id, MANAGER.id]);
    });
  });

  describe('when the Manager changes a Published Shift and sends updates', () => {
    let sent: unknown;

    beforeEach(async () => {
      await addChefsShift();
      await asManager('POST', `${rotaPath(kitchen.id)}/publish`);
      const shift = await app.db.shift.findFirstOrThrow();
      await asManager('PATCH', `${rotaPath(kitchen.id)}/shifts/${shift.id}`, {
        ...tuesdayFor({ staffMemberId: chef.id, roleId: chefRole.id }),
        endsAt: '2026-01-13T18:00:00.000Z',
        version: shift.version,
      });
      app.outbox.sent.length = 0;
      sent = await (await asManager('POST', `${rotaPath(kitchen.id)}/send-updates`)).json();
    });

    it('emails the Staff Member again', () => {
      expect(app.outbox.sent.map(({ to }) => to)).toEqual(['priya@example.com']);
    });

    it('puts the changed times in that email', () => {
      expect(app.outbox.sent[0]?.text).toContain('09:00–18:00');
    });

    it('sends the Manager no Staff Link', () => {
      expect(sent).toMatchObject({ emails: [{ staffLinkToken: null }] });
    });

    it('sends the Manager no phone number', () => {
      expect(sent).toMatchObject({ emails: [{ phone: null }] });
    });
  });
});
