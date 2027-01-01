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

interface RotaDates {
  unavailable: { dates: { firstDate: string; note: string | null }[] };
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

describe('when a Manager can edit the Kitchen and view the Bar', () => {
  let app: TestApp;
  let venueId: string;
  let kitchen: { id: string };
  let bar: { id: string };
  let chef: { id: string };
  let bartender: { id: string };
  let barRole: { id: string };
  let chefRole: { id: string };

  const rotaPath = (departmentId: string) => `/api/venues/${venueId}/departments/${departmentId}/rotas/${NEXT_WEEK}`;

  function asManager(method: Method, path: string, body?: object) {
    return app.request(method, path, { as: MANAGER, body });
  }

  async function managerReads<Body>(path: string) {
    return (await (await asManager('GET', path)).json()) as Body;
  }

  function addChefsShift() {
    return asManager(
      'POST',
      `${rotaPath(kitchen.id)}/shifts`,
      tuesdayFor({ staffMemberId: chef.id, roleId: chefRole.id }),
    );
  }

  function addChefsDayOff() {
    const thursday = new Date('2026-01-15T00:00:00Z');
    return app.db.unavailableDate.create({
      data: { staffMemberId: chef.id, firstDate: thursday, lastDate: thursday, note: 'Hospital appointment' },
    });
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

  describe('when a second Manager who can edit the Kitchen adds a Shift', () => {
    const SECOND = { id: '3c2b1a09-8f7e-4d6c-9b5a-4e3d2c1b0a98', email: 'second@example.com' };
    let response: Response;

    beforeEach(async () => {
      await createUser(app.db, SECOND);
      await createManagerFor(app.db, { userId: SECOND.id, venueId });
      await giveDepartmentAccess(app.db, {
        userId: SECOND.id,
        departmentId: kitchen.id,
        level: departmentAccessLevel.edit,
      });
      await addChefsShift();
      response = await app.request('POST', `${rotaPath(kitchen.id)}/shifts`, {
        as: SECOND,
        body: {
          ...tuesdayFor({ staffMemberId: chef.id, roleId: chefRole.id }),
          startsAt: '2026-01-14T09:00:00.000Z',
          endsAt: '2026-01-14T17:00:00.000Z',
        },
      });
    });

    it('is accepted beside the first', () => {
      expect(response.status).toBe(201);
    });

    it('records each Manager as themselves', async () => {
      const entries = await app.db.rotaHistoryEntry.findMany({ orderBy: { occurredAt: 'asc' } });
      expect(new Set(entries.map(({ userId }) => userId))).toEqual(new Set([MANAGER.id, SECOND.id]));
    });
  });

  describe('when the Manager saves a Shift that was saved since they opened it', () => {
    let response: Response;

    beforeEach(async () => {
      await addChefsShift();
      const { id } = await app.db.shift.findFirstOrThrow();
      const save = (endsAt: string) =>
        asManager('PATCH', `${rotaPath(kitchen.id)}/shifts/${id}`, {
          ...tuesdayFor({ staffMemberId: chef.id, roleId: chefRole.id }),
          endsAt,
          version: 1,
        });
      await save('2026-01-13T18:00:00.000Z');
      response = await save('2026-01-13T19:00:00.000Z');
    });

    it('is refused as out of date', async () => {
      expect([response.status, await response.json()]).toMatchObject([409, { code: 'shift_out_of_date' }]);
    });
  });

  describe('when the Manager adds a Kitchen Shift while the Chef works the Bar then', () => {
    let refusal: unknown;

    beforeEach(async () => {
      const rota = await createRotaFor(app.db, { venueId, weekStart: NEXT_WEEK, departmentId: bar.id });
      await createShift(app.db, {
        rota,
        staffMemberId: chef.id,
        startsAt: '2026-01-13T12:00:00.000Z',
        endsAt: '2026-01-13T18:00:00.000Z',
        untilClose: false,
        role: 'Bartender',
      });
      await app.db.departmentAccess.deleteMany({ where: { departmentId: bar.id } });
      refusal = await (await addChefsShift()).json();
    });

    it('names the Bar and the times, and nothing else', () => {
      expect(refusal).toEqual({
        code: 'shift_overlaps_other_department',
        otherDepartmentShift: {
          department: 'Bar',
          startsAt: '2026-01-13T12:00:00.000Z',
          endsAt: '2026-01-13T18:00:00.000Z',
          untilClose: false,
        },
      });
    });
  });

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

    it('leaves the note out of what Claude is sent', () => {
      expect([prompt.includes('Priya Shah'), prompt.includes('Prefers early starts')]).toEqual([true, false]);
    });

    it("lists the Chef's Kitchen Role alone", () => {
      expect(prompt).toContain('- s1: Priya Shah; can work: Chef; usual Role: Chef;');
    });

    it('names the other Department of their Shift and not its Role', () => {
      expect([prompt.includes('12:00–18:00: s1, Bar Department'), prompt.includes('Bartender')]).toEqual([true, false]);
    });
  });

  describe('when the Bartender is Unavailable', () => {
    let rota: { unavailable: { dates: unknown[]; everyWeek: unknown[] }; closes: { departmentId: string }[] };

    beforeEach(async () => {
      await app.db.unavailableDate.create({
        data: {
          staffMemberId: bartender.id,
          firstDate: new Date('2026-01-13T00:00:00Z'),
          lastDate: new Date('2026-01-13T00:00:00Z'),
          note: 'Hospital appointment',
        },
      });
      await app.db.unavailableEveryWeek.create({ data: { staffMemberId: bartender.id, days: 'monday' } });
      rota = await managerReads(rotaPath(kitchen.id));
    });

    it("leaves the dates out of the Manager's Kitchen Rota", () => {
      expect(rota.unavailable.dates).toEqual([]);
    });

    it('leaves out what repeats every week', () => {
      expect(rota.unavailable.everyWeek).toEqual([]);
    });

    it("leaves out the Bar's closing times", () => {
      expect(rota.closes.map(({ departmentId }) => departmentId)).toEqual([kitchen.id]);
    });
  });

  describe('when the Manager reads the Rota of a Week with a noted day off for the Chef', () => {
    let rota: RotaDates;

    beforeEach(async () => {
      await addChefsDayOff();
      rota = await managerReads(rotaPath(kitchen.id));
    });

    it('sends the date without its note', () => {
      expect(rota.unavailable.dates).toMatchObject([{ firstDate: '2026-01-15', note: null }]);
    });
  });

  describe('when the Manager copies into a Week with a noted day off for the Chef', () => {
    let copied: { rota: RotaDates };

    beforeEach(async () => {
      await addChefsDayOff();
      const rota = await createRotaFor(app.db, { venueId, weekStart: '2026-01-05', departmentId: kitchen.id });
      await createShift(app.db, {
        rota,
        staffMemberId: chef.id,
        startsAt: '2026-01-06T09:00:00.000Z',
        endsAt: '2026-01-06T17:00:00.000Z',
        untilClose: false,
        role: 'Chef',
      });
      copied = (await (await asManager('POST', `${rotaPath(kitchen.id)}/copy-last-week`)).json()) as typeof copied;
    });

    it('sends the date without its note', () => {
      expect(copied.rota.unavailable.dates).toMatchObject([{ firstDate: '2026-01-15', note: null }]);
    });
  });

  describe('when the Manager reads the Staff Members', () => {
    let listed: unknown;

    beforeEach(async () => {
      listed = await managerReads(`/api/venues/${venueId}/staff-members`);
    });

    it('lists those of the Kitchen alone', () => {
      expect(listed).toMatchObject([{ name: 'Priya Shah' }]);
    });

    it('sends no email', () => {
      expect(listed).toMatchObject([{ email: null }]);
    });

    it('sends no phone number', () => {
      expect(listed).toMatchObject([{ phone: null }]);
    });

    it('sends no note', () => {
      expect(listed).toMatchObject([{ note: null }]);
    });
  });

  describe('when the Manager reads the Roles', () => {
    let roles: { name: string }[];

    beforeEach(async () => {
      roles = await managerReads(`/api/venues/${venueId}/roles`);
    });

    it('lists those of the Kitchen alone', () => {
      expect(roles.map(({ name }) => name)).toEqual(['Chef', 'Pot Wash']);
    });
  });

  describe('when the Manager reads the Departments', () => {
    let departments: unknown;

    beforeEach(async () => {
      departments = await managerReads(`/api/venues/${venueId}/departments`);
    });

    it('says which of them they can edit', () => {
      expect(departments).toMatchObject([
        { name: 'Kitchen', canEdit: true },
        { name: 'Bar', canEdit: false },
      ]);
    });
  });
});
