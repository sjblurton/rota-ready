import { randomUUID } from 'node:crypto';
import { departmentAccessLevel, type DepartmentDaysWorked } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createArchivedStaffMember,
  createDepartment,
  createRole,
  createManagerFor,
  createPublishedRotaFor,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  giveDepartmentAccess,
  moveVenueToPro,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const EDITOR = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'editor@example.com' };
const VIEWER = { id: '9e1f3a5b-7c2d-4e6f-8a0b-2c4d6e8f0a1b', email: 'viewer@example.com' };
const NO_ACCESS = { id: '3a5c7e9f-1b2d-4c6e-8f0a-4b6d8f0a2c4e', email: 'no-access@example.com' };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Kitchen', email: 'jo@example.com', phone: null };
const WEEK = '2026-12-28';

describe('GET /api/venues/:venueId/departments/:departmentId/staff-members/:staffMemberId/days-worked/:weekStart: who may ask', () => {
  let app: TestApp;
  let venue: { id: string };
  let sam: { id: string };
  let kitchen: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    for (const user of [OWNER, OTHER_OWNER, EDITOR, VIEWER, NO_ACCESS]) {
      await createUser(app.db, user);
    }
    venue = await moveVenueToPro(app.db, (await createVenueFor(app.db, OWNER.id, { name: 'The Crown' })).id);
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    kitchen = await firstDepartmentOf(app.db, venue.id);
    for (const [manager, level] of [
      [EDITOR, 'edit'],
      [VIEWER, 'view'],
    ] as const) {
      await createManagerFor(app.db, { userId: manager.id, venueId: venue.id });
      await giveDepartmentAccess(app.db, { userId: manager.id, departmentId: kitchen.id, level });
    }
    await createManagerFor(app.db, { userId: NO_ACCESS.id, venueId: venue.id });
  });

  afterEach(() => app.close());

  type AskArguments = {
    as?: { id: string; email: string };
    venueId?: string;
    staffMemberId?: string;
    departmentId?: string;
  };

  function pathTo({ venueId = venue.id, staffMemberId = sam.id, departmentId = kitchen.id }: AskArguments) {
    return `/api/venues/${venueId}/departments/${departmentId}/staff-members/${staffMemberId}/days-worked/${WEEK}`;
  }

  async function ask({ as, ...at }: AskArguments) {
    const response = await app.request('GET', pathTo(at), { ...(as && { as }) });
    return response.status;
  }

  async function christmasDayAsTheEditorSeesIt() {
    const response = await app.request('GET', pathTo({}), { as: EDITOR });
    const { bigDays } = (await response.json()) as DepartmentDaysWorked;
    return bigDays.find(({ date }) => date === '2026-12-25')?.lastTime.state;
  }

  async function barOnlyStaffMember() {
    const bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
    await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
    return createActiveStaffMember(app.db, venue.id, { ...JO, role: 'Bartender' });
  }

  it('answers the Owner', async () => {
    expect(await ask({ as: OWNER })).toBe(200);
  });

  it('answers a Manager with Can edit', async () => {
    expect(await ask({ as: EDITOR })).toBe(200);
  });

  it('refuses a Manager with Can view, with a 404', async () => {
    expect(await ask({ as: VIEWER })).toBe(404);
  });

  it('refuses a Manager with No access, with a 404', async () => {
    expect(await ask({ as: NO_ACCESS })).toBe(404);
  });

  it('refuses someone signed out, with a 401', async () => {
    expect(await ask({})).toBe(401);
  });

  describe('when a Manager who can edit the first Department asks for a Staff Member who works only in another Department', () => {
    it('gets a 404, as for a Staff Member of another Venue', async () => {
      const barOnly = await barOnlyStaffMember();
      expect(await ask({ as: EDITOR, staffMemberId: barOnly.id })).toBe(404);
    });

    it('is answered when they were added to a Rota of the Department the Manager can edit', async () => {
      const barOnly = await barOnlyStaffMember();
      const department = await firstDepartmentOf(app.db, venue.id);
      const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK, departmentId: department.id });
      await app.db.rotaRow.create({ data: { rotaId: rota.id, staffMemberId: barOnly.id } });
      expect(await ask({ as: EDITOR, staffMemberId: barOnly.id })).toBe(200);
    });

    it('is answered when they were removed from that Rota and only a deleted Shift is left', async () => {
      const barOnly = await barOnlyStaffMember();
      const department = await firstDepartmentOf(app.db, venue.id);
      const rota = await createPublishedRotaFor(app.db, {
        venueId: venue.id,
        weekStart: WEEK,
        departmentId: department.id,
      });
      const shift = await createShift(app.db, {
        rota,
        staffMemberId: barOnly.id,
        startsAt: '2026-12-29T10:00:00.000Z',
        endsAt: '2026-12-29T15:00:00.000Z',
      });
      await app.db.shift.update({ where: { id: shift.id }, data: { deletedAt: new Date('2026-12-01T00:00:00.000Z') } });
      await app.db.rotaRow.deleteMany({ where: { rotaId: rota.id, staffMemberId: barOnly.id } });
      expect(await ask({ as: EDITOR, staffMemberId: barOnly.id })).toBe(200);
    });

    it('is still answered for the Owner', async () => {
      const barOnly = await barOnlyStaffMember();
      expect(await ask({ as: OWNER, staffMemberId: barOnly.id })).toBe(200);
    });
  });

  describe('when that Manager asks for a Staff Member of their Department who also works a Shift in another one', () => {
    let body: string;
    let barDepartmentId: string;

    beforeEach(async () => {
      const bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
      barDepartmentId = bar.id;
      const bartender = await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
      await app.db.staffMemberRole.create({ data: { staffMemberId: sam.id, roleId: bartender.id } });
      const rota = await createPublishedRotaFor(app.db, {
        venueId: venue.id,
        weekStart: '2026-12-21',
        departmentId: bar.id,
      });
      await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        role: 'Bartender',
        startsAt: '2026-12-26T18:00:00.000Z',
        endsAt: '2026-12-26T23:00:00.000Z',
      });
      await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: '2026-12-21', departmentId: kitchen.id });
      await app.db.rotaRow.createMany({
        data: (await app.db.rota.findMany({ where: { departmentId: kitchen.id } })).map(({ id }) => ({
          rotaId: id,
          staffMemberId: sam.id,
        })),
      });
      body = await (await app.request('GET', pathTo({}), { as: EDITOR })).text();
    });

    it('counts the Shift and says nothing of the other Department', () => {
      expect([body.includes('"planned"'), body.includes(barDepartmentId)]).toEqual([true, false]);
    });

    it('sends the weekend days and nothing else, with no big days', () => {
      expect(JSON.parse(body)).toEqual({
        weekends: [
          { weekStart: WEEK, isDraft: true, saturday: 'off', sunday: 'off' },
          { weekStart: '2026-12-21', isDraft: false, saturday: 'planned', sunday: 'off' },
        ],
        bigDays: [],
      });
    });
  });

  describe('when the only Department the Manager can edit is archived', () => {
    beforeEach(async () => {
      const department = await firstDepartmentOf(app.db, venue.id);
      await app.db.department.update({
        where: { id: department.id },
        data: { archivedAt: new Date('2026-12-01T00:00:00.000Z') },
      });
    });

    it('refuses them, with a 404', async () => {
      expect(await ask({ as: EDITOR })).toBe(404);
    });
  });

  describe('when that Manager asks through a Department they cannot edit', () => {
    it('gets a 404, though the Staff Member is one they can see', async () => {
      const bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
      expect(await ask({ as: EDITOR, departmentId: bar.id })).toBe(404);
    });
  });

  describe('when the Owner asks through a Department of another Venue', () => {
    it('gets a 404', async () => {
      const otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
      const otherDepartment = await firstDepartmentOf(app.db, otherVenue.id);
      expect(await ask({ as: OWNER, departmentId: otherDepartment.id })).toBe(404);
    });
  });

  describe('when a Department with a Christmas Day Shift is archived', () => {
    let bar: { id: string };
    let christmasDay: string | undefined;

    beforeEach(async () => {
      app.setClock('2026-12-28T12:00:00.000Z');
      const events = [{ title: 'Christmas Day', date: '2026-12-25', notes: '', bunting: true }];
      const division = (name: string) => ({ division: name, events });
      app.govUk.answerWith({
        'england-and-wales': division('england-and-wales'),
        scotland: division('scotland'),
        'northern-ireland': division('northern-ireland'),
      });
      bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
      await createRole(app.db, { venueId: venue.id, name: 'Bartender', departmentId: bar.id });
      const rota = await createPublishedRotaFor(app.db, {
        venueId: venue.id,
        weekStart: '2026-12-21',
        departmentId: bar.id,
      });
      await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        role: 'Bartender',
        startsAt: '2026-12-25T12:00:00.000Z',
        endsAt: '2026-12-25T17:00:00.000Z',
      });
    });

    describe('when the Owner archives it now, ending the access the Manager had to it', () => {
      beforeEach(async () => {
        await giveDepartmentAccess(app.db, {
          userId: EDITOR.id,
          departmentId: bar.id,
          level: departmentAccessLevel.edit,
        });
        await app.db.role.updateMany({
          where: { departmentId: bar.id },
          data: { archivedAt: new Date('2026-12-28T00:00:00.000Z') },
        });
        await app.request('POST', `/api/venues/${venue.id}/departments/${bar.id}/archive`, { as: OWNER });
        christmasDay = await christmasDayAsTheEditorSeesIt();
      });

      it('still sends them Christmas Day as worked', () => {
        expect(christmasDay).toBe('worked');
      });
    });

    describe('when it was archived earlier, and the Manager has no access to it', () => {
      beforeEach(async () => {
        await app.db.department.update({
          where: { id: bar.id },
          data: { archivedAt: new Date('2026-12-28T00:00:00.000Z') },
        });
        christmasDay = await christmasDayAsTheEditorSeesIt();
      });

      it('sends them Christmas Day as worked', () => {
        expect(christmasDay).toBe('worked');
      });
    });
  });

  describe('when the Manager can edit an active Department too, and their first Department is archived', () => {
    it('gets a 404 for a Staff Member who works only in the archived one', async () => {
      const bar = await createDepartment(app.db, { venueId: venue.id, name: 'Bar' });
      await giveDepartmentAccess(app.db, { userId: EDITOR.id, departmentId: bar.id, level: 'edit' });
      const department = await firstDepartmentOf(app.db, venue.id);
      await app.db.department.update({
        where: { id: department.id },
        data: { archivedAt: new Date('2026-12-01T00:00:00.000Z') },
      });
      expect(await ask({ as: EDITOR, departmentId: bar.id })).toBe(404);
    });
  });

  describe('when the Owner of another Venue asks', () => {
    it('gets a 404', async () => {
      expect(await ask({ as: OTHER_OWNER })).toBe(404);
    });
  });

  describe('when the Owner asks for a Staff Member of another Venue through their own Venue', () => {
    it('gets a 404', async () => {
      const otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
      const stranger = await createActiveStaffMember(app.db, otherVenue.id, JO);
      expect(await ask({ as: OWNER, staffMemberId: stranger.id })).toBe(404);
    });
  });

  describe('when the Owner asks for a Staff Member who does not exist', () => {
    it('gets a 404', async () => {
      expect(await ask({ as: OWNER, staffMemberId: randomUUID() })).toBe(404);
    });
  });

  describe('when the Owner asks for an archived Staff Member', () => {
    it('gets a 404', async () => {
      const archived = await createArchivedStaffMember(app.db, venue.id, { name: JO.name, role: JO.role, phone: null });
      expect(await ask({ as: OWNER, staffMemberId: archived.id })).toBe(404);
    });
  });
});
