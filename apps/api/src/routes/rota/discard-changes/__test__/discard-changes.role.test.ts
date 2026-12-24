import type { DiscardPreview } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createPublishedRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: null };
const ALEX = { name: 'Alex Smith', role: 'Bar', email: 'alex@example.com', phone: null };
const MONDAY = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z', untilClose: false };

describe('the Role a Shift has after its changes are discarded', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let rotaPath: string;
  let sam: { id: string };
  let jo: { id: string };
  let alex: { id: string };
  let monday: { id: string };
  let minute: number;

  function tick() {
    minute += 1;
    app.setClock(`2026-11-14T10:${String(minute).padStart(2, '0')}:00.000Z`);
  }

  async function handTo(staffMemberId: string, roleId: string | null = null) {
    tick();
    await app.request('PATCH', `${rotaPath}/shifts/${monday.id}`, {
      as: OWNER,
      body: { staffMemberId, ...MONDAY, roleId },
    });
  }

  async function sendUpdates() {
    tick();
    await app.request('POST', `${rotaPath}/send-updates`, { as: OWNER });
  }

  async function discard() {
    tick();
    const listed = await app.request('GET', `${rotaPath}/discard-changes`, { as: OWNER });
    const { seen } = (await listed.json()) as DiscardPreview;
    response = await app.request('POST', `${rotaPath}/discard-changes`, { as: OWNER, body: { seen } });
  }

  function roleNamed(name: string) {
    return app.db.role.findFirstOrThrow({ where: { venueId: venue.id, name } });
  }

  async function shiftRole() {
    const { role } = await app.db.shift.findUniqueOrThrow({ where: { id: monday.id }, include: { role: true } });
    return role.name;
  }

  beforeEach(async () => {
    app = await startTestApp();
    minute = 0;
    tick();
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    rotaPath = `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    jo = await createActiveStaffMember(app.db, venue.id, JO);
    alex = await createActiveStaffMember(app.db, venue.id, ALEX);
    const rota = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    monday = await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY });
  });

  afterEach(() => app.close());

  describe('when it was given to Jo and the Role it had has since been merged into another', () => {
    beforeEach(async () => {
      const floor = await roleNamed('Floor');
      await app.db.staffMemberRole.create({ data: { staffMemberId: sam.id, roleId: floor.id } });
      await handTo(jo.id);
      const kitchen = await roleNamed('Kitchen');
      const bar = await roleNamed('Bar');
      await app.request('POST', `/api/venues/${venue.id}/roles/${kitchen.id}/merge`, {
        as: OWNER,
        body: { intoRoleId: bar.id },
      });
      await discard();
    });

    it('discards the changes', () => {
      expect(response.status).toBe(204);
    });

    it("gives it Sam's usual Role, which is now the kept one, though Sam can work Jo's", async () => {
      expect(await shiftRole()).toBe('Bar');
    });
  });

  describe('when it was given to Jo and the Role it had has since moved to another Department', () => {
    beforeEach(async () => {
      await handTo(jo.id);
      const garden = await createDepartment(app.db, { venueId: venue.id, name: 'Garden' });
      const kitchen = await roleNamed('Kitchen');
      await app.request('POST', `/api/venues/${venue.id}/roles/${kitchen.id}/move`, {
        as: OWNER,
        body: { departmentId: garden.id },
      });
      await discard();
    });

    it("keeps the Role it has now, because Sam's usual Role has left the Department too", async () => {
      expect(await shiftRole()).toBe('Floor');
    });
  });

  describe('when it was given to Jo and then deleted', () => {
    beforeEach(async () => {
      await handTo(jo.id);
      tick();
      await app.request('DELETE', `${rotaPath}/shifts/${monday.id}`, { as: OWNER });
      await discard();
    });

    it('gets back the Role it had with Sam', async () => {
      expect(await shiftRole()).toBe('Kitchen');
    });
  });

  describe('when it went to Jo, back to Sam keeping the Floor Role, then to Alex', () => {
    beforeEach(async () => {
      const floor = await roleNamed('Floor');
      await handTo(jo.id);
      await handTo(sam.id, floor.id);
      await handTo(alex.id);
      await discard();
    });

    it('gets back the Role it had before the first move', async () => {
      expect(await shiftRole()).toBe('Kitchen');
    });
  });

  describe('when it went to Jo and back to Sam, who now has it at another time', () => {
    beforeEach(async () => {
      const floor = await roleNamed('Floor');
      await handTo(jo.id);
      await handTo(sam.id, floor.id);
      tick();
      await app.request('PATCH', `${rotaPath}/shifts/${monday.id}`, {
        as: OWNER,
        body: { staffMemberId: sam.id, ...MONDAY, startsAt: '2026-11-16T10:00:00.000Z', roleId: floor.id },
      });
      await discard();
    });

    it('gets back the Role it had before the first move', async () => {
      expect(await shiftRole()).toBe('Kitchen');
    });
  });

  describe('when it moved before the last Send Updates and again since', () => {
    beforeEach(async () => {
      await handTo(jo.id);
      await sendUpdates();
      await handTo(alex.id);
      await discard();
    });

    it('gets back the Role staff were last told about', async () => {
      expect(await shiftRole()).toBe('Floor');
    });
  });

  describe('when it never changed hands but its Role was changed', () => {
    beforeEach(async () => {
      const bar = await roleNamed('Bar');
      await handTo(sam.id, bar.id);
      tick();
      await app.request('DELETE', `${rotaPath}/shifts/${monday.id}`, { as: OWNER });
      await discard();
    });

    it('keeps the Role', async () => {
      expect(await shiftRole()).toBe('Bar');
    });
  });
});
