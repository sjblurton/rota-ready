import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createDepartment,
  createManagerFor,
  createPublishedRotaFor,
  createRole,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  giveDepartmentAccess,
  moveVenueToFree,
  moveVenueToPro,
} from '#test/seed.js';
import { servedRoutes } from '#test/served-routes.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const MANAGER = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'manager@example.com' };
const OUTSIDER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'outsider@example.com' };
const WEEK_START = '2026-11-16';
const PUBLISHED_ROTA_ROUTE = '/api/venues/:venueId/departments/:departmentId/published-rotas/:weekStart';
const ID_HOLDING_THE_PRIVATE_DIGITS = '00001800-2400-4770-8770-000077000000';
const IDS = /[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}/g;
const DATES_AND_TIMES = /\d{4}-\d{2}-\d{2}(?:T[\d:.]+Z)?/g;

interface OpenApiDocument {
  paths: Record<string, Record<string, { 'x-access'?: string }>>;
}

interface ViewerRoute {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  route: string;
  access: string;
}

const FIELDS_A_MANAGER_MAY_GET = new Set([
  'id',
  'name',
  'timeZone',
  'plan',
  'canDraftRota',
  'memberRole',
  'staffApp',
  'letters',
  'closeDownMinutes',
  'canEdit',
  'departmentId',
  'status',
  'weekStart',
  'staff',
  'shifts',
  'staffMemberId',
  'startsAt',
  'endsAt',
  'untilClose',
  'role',
  'response',
  'started',
  'coverRequest',
  'closedDates',
  'bankHolidays',
  'date',
  'title',
  'specialDays',
  'changedPeriods',
  'opensAt',
  'closesAt',
]);

function keysOf(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap(keysOf);
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, inner]) => [key, ...keysOf(inner)]);
  }
  return [];
}

describe('when the app is running, every route open to a Manager who can view a Department', () => {
  let app: TestApp;
  let venueId: string;
  let floor: { id: string };
  let kitchen: { id: string };
  let routes: ViewerRoute[];

  type ConcretePathArguments = { route: string; departmentId: string };

  function concretePath({ route, departmentId }: ConcretePathArguments) {
    const known: Record<string, string> = { venueId, departmentId, weekStart: WEEK_START };
    return route.replaceAll(/:(\w+)/g, (_, name: string) => known[name] ?? randomUUID());
  }

  type AnswerToArguments = { id: string; email: string };

  async function answerTo(as: AnswerToArguments, { method, route }: ViewerRoute, departmentId: string) {
    const response = await app.request(method, concretePath({ route, departmentId }), { as });
    return { status: response.status, body: await response.text() };
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, MANAGER);
    await createUser(app.db, OUTSIDER);
    const venue = await moveVenueToPro(app.db, (await createVenueFor(app.db, OWNER.id, { name: 'The Crown' })).id);
    venueId = venue.id;
    floor = await firstDepartmentOf(app.db, venue.id);
    kitchen = await createDepartment(app.db, { venueId: venue.id, name: 'Kitchen' });
    await createManagerFor(app.db, { userId: MANAGER.id, venueId: venue.id });
    await giveDepartmentAccess(app.db, { userId: MANAGER.id, departmentId: floor.id, level: 'view' });
    const document = (await (await app.request('GET', '/api/openapi.json')).json()) as OpenApiDocument;
    routes = servedRoutes(app.app).flatMap((served) => {
      const [method, route] = served.split(' ') as [string, string];
      const access = document.paths[route.replaceAll(/:(\w+)/g, '{$1}')]?.[method]?.['x-access'];
      return access === 'venueViewer' || access === 'departmentViewer'
        ? [{ method: method.toUpperCase() as ViewerRoute['method'], route, access }]
        : [];
    });
  });

  afterEach(() => app.close());

  it('is the Venue, its Departments, their Rota statuses and a Published Rota, and nothing that changes anything', () => {
    expect(routes.map(({ method, route }) => `${method} ${route}`).toSorted()).toEqual([
      'GET /api/venues/:venueId',
      'GET /api/venues/:venueId/departments',
      'GET /api/venues/:venueId/departments/:departmentId/published-rotas/:weekStart',
      'GET /api/venues/:venueId/rotas/:weekStart/statuses',
    ]);
  });

  describe('when the Manager can view Floor and has no access to Kitchen', () => {
    let answers: { route: ViewerRoute; floor: Awaited<ReturnType<typeof answerTo>> }[];

    beforeEach(async () => {
      answers = await Promise.all(
        routes.map(async (route) => ({ route, floor: await answerTo(MANAGER, route, floor.id) })),
      );
    });

    it('is answered by each', () => {
      expect(answers.map(({ floor: { status } }) => status)).toEqual(routes.map(() => 200));
    });

    it('is told nothing of Kitchen by any', () => {
      const text = answers.map(({ floor: { body } }) => body).join('\n');
      expect([text.includes(kitchen.id), text.includes('Kitchen')]).toEqual([false, false]);
    });

    it('gets, for Kitchen, the answer a Department that does not exist gets', async () => {
      const departmentRoutes = routes.filter(({ access }) => access === 'departmentViewer');
      const forKitchen = await Promise.all(departmentRoutes.map((route) => answerTo(MANAGER, route, kitchen.id)));
      const forNobody = await Promise.all(departmentRoutes.map((route) => answerTo(MANAGER, route, randomUUID())));
      expect([forKitchen.map(({ status }) => status), forKitchen]).toEqual([
        departmentRoutes.map(() => 404),
        forNobody,
      ]);
    });
  });

  describe('when the Manager has no access to any Department', () => {
    beforeEach(async () => {
      await app.db.departmentAccess.deleteMany({ where: { userId: MANAGER.id } });
    });

    it('gets a 404 for the Department in the path', async () => {
      const departmentRoutes = routes.filter(({ access }) => access === 'departmentViewer');
      const answered = await Promise.all(departmentRoutes.map((route) => answerTo(MANAGER, route, floor.id)));
      expect(answered.map(({ status }) => status)).toEqual(departmentRoutes.map(() => 404));
    });

    it('gets an empty list from each route that lists Departments', async () => {
      const lists = new Set(['/api/venues/:venueId/departments', '/api/venues/:venueId/rotas/:weekStart/statuses']);
      const answered = await Promise.all(
        routes.filter(({ route }) => lists.has(route)).map((route) => answerTo(MANAGER, route, floor.id)),
      );
      expect(answered).toEqual([
        { status: 200, body: '[]' },
        { status: 200, body: '[]' },
      ]);
    });
  });

  describe('when the Venue is on Free', () => {
    beforeEach(async () => {
      await moveVenueToFree(app.db, venueId);
    });

    it('gets the answer an outsider gets, from each', async () => {
      const asManager = await Promise.all(routes.map((route) => answerTo(MANAGER, route, floor.id)));
      const asOutsider = await Promise.all(routes.map((route) => answerTo(OUTSIDER, route, floor.id)));
      expect([asManager.map(({ status }) => status), asManager]).toEqual([routes.map(() => 404), asOutsider]);
    });
  });

  describe('when the Owner asks', () => {
    it('gets every Department from the lists', async () => {
      const departments = (await (
        await app.request('GET', `/api/venues/${venueId}/departments`, { as: OWNER })
      ).json()) as { id: string }[];
      expect(departments.map(({ id }) => id).toSorted()).toEqual([floor.id, kitchen.id].toSorted());
    });
  });

  describe('when a Published Rota names a Staff Member with contact details', () => {
    let body: string;

    beforeEach(async () => {
      const venue = { id: venueId };
      const sam = await createActiveStaffMember(app.db, venue.id, {
        name: 'Sam Jones',
        role: 'Waiter',
        email: 'sam@example.com',
        phone: '07700 900123',
      });
      await app.db.staffMember.update({
        where: { id: sam.id },
        data: { note: 'allergic to nuts', targetMinutes: 1800, maximumMinutes: 2400 },
      });
      await createRole(app.db, { venueId: venue.id, name: 'Cook', departmentId: kitchen.id });
      const rota = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
      await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        startsAt: '2026-11-17T09:00:00Z',
        endsAt: '2026-11-17T17:00:00Z',
      });
      const askedFor = await createShift(app.db, {
        rota,
        staffMemberId: sam.id,
        startsAt: '2026-11-18T09:00:00Z',
        endsAt: '2026-11-18T17:00:00Z',
      });
      await app.db.shift.updateMany({ data: { notes: 'bring keys' } });
      await app.db.shift.update({
        where: { id: askedFor.id },
        data: {
          id: ID_HOLDING_THE_PRIVATE_DIGITS,
          coverAskedAt: new Date('2026-11-16T10:00:00Z'),
          respondedAt: new Date('2026-11-16T10:00:00Z'),
          coverReason: 'family wedding',
        },
      });
      app.setClock('2026-11-16T12:00:00.000Z');
      await app.request('POST', `/api/venues/${venueId}/special-days`, {
        as: OWNER,
        body: { date: '2026-11-20', note: 'Quiz night', periods: [{ opensAt: '12:00', closesAt: '15:00' }] },
      });
      const route = { method: 'GET', route: PUBLISHED_ROTA_ROUTE, access: 'departmentViewer' } as const;
      body = (await answerTo(MANAGER, route, floor.id)).body;
    });

    it("sends only fields a Manager may get, from each route, so a field added to the Owner's Rota later cannot leak", async () => {
      const bodies = await Promise.all(
        routes.map(async (route) => JSON.parse((await answerTo(MANAGER, route, floor.id)).body) as unknown),
      );
      const sent = new Set(bodies.flatMap(keysOf));
      expect([...sent].filter((key) => !FIELDS_A_MANAGER_MAY_GET.has(key))).toEqual([]);
    });

    it('says which Shifts need cover', () => {
      const { shifts } = JSON.parse(body) as { shifts: { coverRequest?: object }[] };
      expect(shifts.map(({ coverRequest }) => coverRequest)).toEqual([undefined, {}]);
    });

    it('sends the name and the times, and no contact detail, note, reason, hours or Staff Link', () => {
      expect(body).toContain('Sam Jones');
      expect(body).toContain(ID_HOLDING_THE_PRIVATE_DIGITS);
      const wording = body.replaceAll(IDS, '').replaceAll(DATES_AND_TIMES, '');
      const forbidden = [
        'sam@example.com',
        '07700',
        'allergic',
        'staffLink',
        '1800',
        '2400',
        'bring keys',
        'family wedding',
      ];
      expect(forbidden.filter((text) => wording.includes(text))).toEqual([]);
    });
  });
});
