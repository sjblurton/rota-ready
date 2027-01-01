import { randomUUID } from 'node:crypto';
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
  moveVenueToFree,
  moveVenueToPreview,
} from '#test/seed.js';
import { servedRoutes } from '#test/served-routes.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const MANAGER = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'manager@example.com' };
const OUTSIDER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'outsider@example.com' };
const NEXT_WEEK = '2026-01-12';

const ROTA = '/api/venues/:venueId/departments/:departmentId/rotas/:weekStart';
const ROUTES_FOR_WHOEVER_MAY_EDIT = [
  `DELETE ${ROTA}/drafted-shifts`,
  `DELETE ${ROTA}/rows/:staffMemberId`,
  `DELETE ${ROTA}/shifts/:shiftId`,
  `GET ${ROTA}`,
  `GET ${ROTA}/discard-changes`,
  `GET ${ROTA}/draft`,
  `GET ${ROTA}/shift-need-shortfalls`,
  'GET /api/venues/:venueId/departments/:departmentId/staff-members/:staffMemberId/recent-shift-times',
  `PATCH ${ROTA}/shifts/:shiftId`,
  `POST ${ROTA}/copy-last-week`,
  `POST ${ROTA}/discard-changes`,
  `POST ${ROTA}/draft`,
  `POST ${ROTA}/publish`,
  `POST ${ROTA}/rest-warnings`,
  `POST ${ROTA}/rows`,
  `POST ${ROTA}/send-updates`,
  `POST ${ROTA}/shift-days`,
  `POST ${ROTA}/shifts`,
];

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface OpenApiDocument {
  paths: Record<string, Record<string, { 'x-access'?: string }>>;
}

function tuesdayFor(staffMemberId: string, roleId: string | null) {
  return {
    staffMemberId,
    startsAt: '2026-01-13T09:00:00.000Z',
    endsAt: '2026-01-13T17:00:00.000Z',
    untilClose: false,
    roleId,
    notes: null,
  };
}

describe('when a Manager can edit the Kitchen and view the Bar', () => {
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

  async function managerReads<Body>(path: string) {
    return (await (await asManager('GET', path)).json()) as Body;
  }

  function shiftCount() {
    return app.db.shift.count();
  }

  async function guardedRoutes() {
    const document = (await (await app.request('GET', '/api/openapi.json')).json()) as OpenApiDocument;
    return servedRoutes(app.app).filter((served) => {
      const [method, route] = served.split(' ') as [string, string];
      return document.paths[route.replaceAll(/:(\w+)/g, '{$1}')]?.[method]?.['x-access'] === 'departmentEditor';
    });
  }

  type AnswersArguments = { departmentId: string; as?: { id: string; email: string } | undefined };

  async function answersFrom({ departmentId, as }: AnswersArguments) {
    const known: Record<string, string> = { venueId, departmentId, weekStart: NEXT_WEEK };
    const routes = await guardedRoutes();
    return Promise.all(
      routes.map(async (served) => {
        const [verb, route] = served.split(' ') as [string, string];
        const method = verb.toUpperCase() as Method;
        const path = route.replaceAll(/:(\w+)/g, (_, name: string) => known[name] ?? randomUUID());
        const response = await app.request(method, path, { ...(as && { as }), ...(method !== 'GET' && { body: {} }) });
        return { route, status: response.status, body: await response.text() };
      }),
    );
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, MANAGER);
    await createUser(app.db, OUTSIDER);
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
    await giveDepartmentAccess(app.db, { userId: MANAGER.id, departmentId: kitchen.id, level: 'edit' });
    await giveDepartmentAccess(app.db, { userId: MANAGER.id, departmentId: bar.id, level: 'view' });
  });

  afterEach(() => app.close());

  describe('when someone who may not edit a Department asks each route that changes or reads its Rota', () => {
    it('finds the routes this test looks for', async () => {
      const routes = await guardedRoutes();
      expect(routes.map((served) => served.replace(/^\w+/, (method) => method.toUpperCase())).toSorted()).toEqual(
        ROUTES_FOR_WHOEVER_MAY_EDIT,
      );
    });

    it('gives a Manager who can only view it what a Department that does not exist gets', async () => {
      const forBar = await answersFrom({ departmentId: bar.id, as: MANAGER });
      const forNothing = await answersFrom({ departmentId: randomUUID(), as: MANAGER });
      expect([forBar.map(({ status }) => status), forBar]).toEqual([forBar.map(() => 404), forNothing]);
    });

    it('gives a Manager with no access to it a 404 from each', async () => {
      await app.db.departmentAccess.deleteMany({ where: { departmentId: bar.id } });
      const answers = await answersFrom({ departmentId: bar.id, as: MANAGER });
      expect(answers.map(({ status }) => status)).toEqual(answers.map(() => 404));
    });

    it('gives a Manager of a Venue on Free what an outsider gets', async () => {
      await moveVenueToFree(app.db, venueId);
      const manager = await answersFrom({ departmentId: kitchen.id, as: MANAGER });
      const outsider = await answersFrom({ departmentId: kitchen.id, as: OUTSIDER });
      expect([manager.map(({ status }) => status), manager]).toEqual([manager.map(() => 404), outsider]);
    });

    it('gives nobody signed in a 401 from each', async () => {
      const answers = await answersFrom({ departmentId: kitchen.id });
      expect(answers.map(({ status }) => status)).toEqual(answers.map(() => 401));
    });
  });

  describe('when the Owner takes Can edit away after the Manager has added a Shift', () => {
    let after: Response;

    beforeEach(async () => {
      await asManager('POST', `${rotaPath(kitchen.id)}/shifts`, tuesdayFor(chef.id, chefRole.id));
      const manager = await app.db.venueMember.findFirstOrThrow({ where: { userId: MANAGER.id } });
      await app.request('PUT', `/api/venues/${venueId}/managers/${manager.userId}/access/${kitchen.id}`, {
        as: OWNER,
        body: { level: 'view' },
      });
      after = await asManager('POST', `${rotaPath(kitchen.id)}/publish`);
    });

    it('refuses the very next request', () => {
      expect(after.status).toBe(404);
    });
  });

  describe('when the Manager adds a Shift and Publishes', () => {
    let published: string;

    beforeEach(async () => {
      await asManager('POST', `${rotaPath(kitchen.id)}/shifts`, tuesdayFor(chef.id, chefRole.id));
      published = await (await asManager('POST', `${rotaPath(kitchen.id)}/publish`)).text();
    });

    it('emails the Staff Member', () => {
      expect(app.outbox.sent.map(({ to }) => to)).toEqual(['priya@example.com']);
    });

    it('sends the Manager no Staff Link or phone number', () => {
      expect(JSON.parse(published)).toMatchObject({
        emails: [{ name: 'Priya Shah', status: 'sent', staffLinkToken: null, phone: null }],
      });
    });

    it('records the Manager in the Rota History', async () => {
      const entries = await app.db.rotaHistoryEntry.findMany();
      expect([entries.length, new Set(entries.map(({ userId }) => userId))]).toEqual([2, new Set([MANAGER.id])]);
    });
  });

  describe('when the Manager changes a Published Shift and sends updates', () => {
    let sent: unknown;

    beforeEach(async () => {
      await asManager('POST', `${rotaPath(kitchen.id)}/shifts`, tuesdayFor(chef.id, chefRole.id));
      await asManager('POST', `${rotaPath(kitchen.id)}/publish`);
      const shift = await app.db.shift.findFirstOrThrow();
      await asManager('PATCH', `${rotaPath(kitchen.id)}/shifts/${shift.id}`, {
        ...tuesdayFor(chef.id, chefRole.id),
        endsAt: '2026-01-13T18:00:00.000Z',
        version: shift.version,
      });
      app.outbox.sent.length = 0;
      sent = await (await asManager('POST', `${rotaPath(kitchen.id)}/send-updates`)).json();
    });

    it('emails the change', () => {
      expect(app.outbox.sent.map(({ to }) => to)).toEqual(['priya@example.com']);
    });

    it('sends the Manager no Staff Link', () => {
      expect(sent).toMatchObject({ emails: [{ staffLinkToken: null, phone: null }] });
    });
  });

  describe('when the Manager reaches past the Kitchen from its Rota', () => {
    it.each([
      ['a Shift in a Bar Role', () => ['shifts', tuesdayFor(chef.id, barRole.id)] as const],
      ['a Shift for somebody who only works the Bar', () => ['shifts', tuesdayFor(bartender.id, chefRole.id)] as const],
      [
        'several days for somebody who only works the Bar',
        () => ['shift-days', { shifts: [tuesdayFor(bartender.id, chefRole.id)] }] as const,
      ],
      [
        'rest warnings for somebody who only works the Bar',
        () => ['rest-warnings', tuesdayFor(bartender.id, chefRole.id)] as const,
      ],
      ['a row for somebody who only works the Bar', () => ['rows', { staffMemberId: bartender.id }] as const],
      [
        'a Kitchen Role for somebody who only works the Bar',
        () => ['rows', { staffMemberId: bartender.id, roleId: porterRole.id }] as const,
      ],
      ['a Bar Role for a Chef', () => ['rows', { staffMemberId: chef.id, roleId: barRole.id }] as const],
    ])('refuses %s with a 404, saving nothing', async (_, reach) => {
      const [endpoint, body] = reach();
      const response = await asManager('POST', `${rotaPath(kitchen.id)}/${endpoint}`, body);
      const saved = [await shiftCount(), await app.db.rotaRow.count(), await app.db.staffMemberRole.count()];
      expect([response.status, saved]).toEqual([404, [0, 0, 2]]);
    });
  });

  describe('when the Manager moves a Kitchen Shift past the Kitchen', () => {
    let path: string;

    beforeEach(async () => {
      const added = await asManager('POST', `${rotaPath(kitchen.id)}/shifts`, tuesdayFor(chef.id, chefRole.id));
      const { id } = (await added.json()) as { id: string };
      path = `${rotaPath(kitchen.id)}/shifts/${id}`;
    });

    it.each([
      ['to a Bar Role', () => tuesdayFor(chef.id, barRole.id)],
      ['to somebody who only works the Bar', () => tuesdayFor(bartender.id, chefRole.id)],
    ])('refuses %s with a 404', async (_, changed) => {
      const response = await asManager('PATCH', path, changed());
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

    it('is given it', async () => {
      const roles = await app.db.staffMemberRole.findMany({ where: { staffMemberId: chef.id } });
      expect([response.status, roles.map(({ roleId }) => roleId).toSorted()]).toEqual([
        201,
        [chefRole.id, porterRole.id].toSorted(),
      ]);
    });
  });

  describe('when somebody on the Kitchen Rota no longer works a Kitchen Role', () => {
    let response: Response;

    beforeEach(async () => {
      const rota = await createRotaFor(app.db, { venueId, weekStart: NEXT_WEEK, departmentId: kitchen.id });
      await app.db.rotaRow.create({ data: { rotaId: rota.id, staffMemberId: bartender.id } });
      response = await asManager('POST', `${rotaPath(kitchen.id)}/shifts`, tuesdayFor(bartender.id, chefRole.id));
    });

    it('can still be given a Kitchen Shift', () => {
      expect(response.status).toBe(201);
    });
  });

  describe('when the Chef has a Shift in the Bar at the same time', () => {
    let refusal: unknown;

    beforeEach(async () => {
      const rota = await createRotaFor(app.db, { venueId, weekStart: NEXT_WEEK, departmentId: bar.id });
      await createShift(app.db, {
        rota,
        staffMemberId: chef.id,
        startsAt: '2026-01-13T12:00:00.000Z',
        endsAt: '2026-01-13T18:00:00.000Z',
        role: 'Bartender',
      });
      await app.db.departmentAccess.deleteMany({ where: { departmentId: bar.id } });
      refusal = await (
        await asManager('POST', `${rotaPath(kitchen.id)}/shifts`, tuesdayFor(chef.id, chefRole.id))
      ).json();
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

    it('drafts without telling Claude the Bar Role', async () => {
      await createShiftNeed(app.db, { venueId, roleName: 'Chef' });
      app.answerModel.callToolWith([[]]);
      await (await asManager('POST', `${rotaPath(kitchen.id)}/draft`, {})).text();
      const prompt = app.answerModel.toolCallRequests[0]?.prompt;
      expect([prompt?.includes('12:00–18:00: s1, Bar Department'), prompt?.includes('Bartender')]).toEqual([
        true,
        false,
      ]);
    });
  });

  describe('when the Bartender is Unavailable', () => {
    beforeEach(async () => {
      await app.db.unavailableDate.create({
        data: {
          staffMemberId: bartender.id,
          firstDate: new Date('2026-01-13T00:00:00Z'),
          lastDate: new Date('2026-01-13T00:00:00Z'),
          note: 'Hospital appointment',
        },
      });
    });

    it("leaves it out of the Manager's Kitchen Rota, with the Bar's closing times", async () => {
      const rota = await managerReads<{ unavailable: { dates: unknown[] }; closes: { departmentId: string }[] }>(
        rotaPath(kitchen.id),
      );
      expect([rota.unavailable.dates, rota.closes.map(({ departmentId }) => departmentId)]).toEqual([[], [kitchen.id]]);
    });
  });

  describe('when the Manager reads what the Kitchen Rota is built from', () => {
    it('lists the Staff Members of the Kitchen alone, with no email, phone number or note', async () => {
      expect(await managerReads(`/api/venues/${venueId}/staff-members`)).toMatchObject([
        { name: 'Priya Shah', email: null, phone: null, note: null },
      ]);
    });

    it('lists the Roles of the Kitchen alone', async () => {
      const roles = await managerReads<{ name: string }[]>(`/api/venues/${venueId}/roles`);
      expect(roles.map(({ name }) => name)).toEqual(['Chef', 'Pot Wash']);
    });

    it('says which Departments they can edit', async () => {
      expect(await managerReads(`/api/venues/${venueId}/departments`)).toMatchObject([
        { name: 'Kitchen', canEdit: true },
        { name: 'Bar', canEdit: false },
      ]);
    });
  });
});
