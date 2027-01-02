import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { servedRoutes } from '#test/served-routes.js';
import {
  createManagerFor,
  createUser,
  createVenueFor,
  firstDepartmentOf,
  giveDepartmentAccess,
  moveVenueToPro,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';
import { accessErrors, type Access } from '#src/contracts/checks/access.js';

type VenueAccess = Exclude<Access, 'public' | 'identity' | 'user' | 'operator' | 'staffLink'>;

const WHAT_A_MANAGER_GETS = {
  venueOwner: 'a 404',
  venueViewer: 'only the Departments they can open',
  departmentViewer: 'a 404 unless they can open the Department in the path',
  departmentEditor: 'a 404 unless they have Can edit on the Department in the path',
  venueEditor: 'a 404 unless they have Can edit on a Department',
} as const satisfies Record<VenueAccess, string>;

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const MANAGER = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'manager@example.com' };
const MANAGER_OF_ANOTHER_VENUE = { id: '9e1f3a5b-7c2d-4e6f-8a0b-2c4d6e8f0a1b', email: 'other-manager@example.com' };
const OTHER_OWNER = { id: '3a5c7e9f-1b2d-4c6e-8f0a-4b6d8f0a2c4e', email: 'other-owner@example.com' };
const OUTSIDER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'outsider@example.com' };

interface OpenApiDocument {
  paths: Record<string, Record<string, { 'x-access'?: string }>>;
}

interface RouteToTry {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  route: string;
  declaredAccess: string | undefined;
}

type DeclaredAccessOfArguments = { method: string; route: string };

function declaredAccessOf(document: OpenApiDocument, { method, route }: DeclaredAccessOfArguments) {
  const path = route.replaceAll(/:(\w+)/g, '{$1}');
  return document.paths[path]?.[method]?.['x-access'];
}

describe('when the app is running, every route it serves', () => {
  let app: TestApp;
  let venueId: string;
  let departmentId: string;
  let routes: RouteToTry[];

  function concretePath(route: string) {
    const known: Record<string, string> = { venueId, departmentId, weekStart: '2026-01-05' };
    return route.replaceAll(/:(\w+)/g, (_, name: string) => known[name] ?? randomUUID());
  }

  type AnswerToArguments = { id: string; email: string };

  async function answerTo(as: AnswerToArguments, { method, route }: RouteToTry) {
    const response = await app.request(method, concretePath(route), { as, body: method === 'GET' ? undefined : {} });
    return { status: response.status, body: await response.text() };
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, MANAGER);
    await createUser(app.db, OUTSIDER);
    await createUser(app.db, MANAGER_OF_ANOTHER_VENUE);
    await createUser(app.db, OTHER_OWNER);
    const otherVenue = await moveVenueToPro(
      app.db,
      (await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' })).id,
    );
    await createManagerFor(app.db, { userId: MANAGER_OF_ANOTHER_VENUE.id, venueId: otherVenue.id });
    await giveDepartmentAccess(app.db, {
      userId: MANAGER_OF_ANOTHER_VENUE.id,
      departmentId: (await firstDepartmentOf(app.db, otherVenue.id)).id,
      level: 'edit',
    });
    const venue = await moveVenueToPro(app.db, (await createVenueFor(app.db, OWNER.id, { name: 'The Crown' })).id);
    venueId = venue.id;
    await createManagerFor(app.db, { userId: MANAGER.id, venueId: venue.id });
    const department = await firstDepartmentOf(app.db, venue.id);
    departmentId = department.id;
    await giveDepartmentAccess(app.db, { userId: MANAGER.id, departmentId: department.id, level: 'edit' });
    const document = (await (await app.request('GET', '/api/openapi.json')).json()) as OpenApiDocument;
    routes = servedRoutes(app.app)
      .filter((served) => !['get /api/openapi.json', 'get /api/docs'].includes(served))
      .map((served) => {
        const [method, route] = served.split(' ') as [string, string];
        return {
          method: method.toUpperCase() as RouteToTry['method'],
          route,
          declaredAccess: declaredAccessOf(document, { method, route }),
        };
      });
  });

  afterEach(() => app.close());

  it('walks the Venue routes this test looks for', () => {
    expect(routes.map(({ method, route }) => `${method} ${route}`)).toEqual(
      expect.arrayContaining(['GET /api/venues/:venueId/roles', 'PATCH /api/venues/:venueId']),
    );
  });

  it('says who may use it', () => {
    expect(
      routes.filter(({ declaredAccess }) => !declaredAccess || !Object.hasOwn(accessErrors, declaredAccess)),
    ).toEqual([]);
  });

  it('declares, when it is under a Venue, an access this test knows what a Manager gets from', () => {
    expect(
      routes.filter(
        ({ route, declaredAccess }) =>
          route.startsWith('/api/venues/:venueId') &&
          !(declaredAccess && Object.hasOwn(WHAT_A_MANAGER_GETS, declaredAccess)),
      ),
    ).toEqual([]);
  });

  describe('when a Manager with Can edit on every Department asks for a Venue route that only the Owner may use', () => {
    let owned: RouteToTry[];
    let outsiderAnswers: { status: number; body: string }[];
    let managerAnswers: { status: number; body: string }[];

    beforeEach(async () => {
      owned = routes.filter(({ declaredAccess }) => declaredAccess === 'venueOwner');
      outsiderAnswers = await Promise.all(owned.map((route) => answerTo(OUTSIDER, route)));
      managerAnswers = await Promise.all(owned.map((route) => answerTo(MANAGER, route)));
    });

    it('walks every Owner route', () => {
      expect(owned.length).toBeGreaterThan(30);
    });

    it('gets a 404', () => {
      expect(managerAnswers.map(({ status }) => status)).toEqual(owned.map(() => 404));
    });

    it('gets the same body as an outsider', () => {
      expect(managerAnswers).toEqual(outsiderAnswers);
    });
  });

  describe('when a Manager of another Venue asks for each Venue route of this Venue', () => {
    let owned: RouteToTry[];
    let outsiderAnswers: { status: number; body: string }[];
    let managerAnswers: { status: number; body: string }[];

    beforeEach(async () => {
      owned = routes.filter(({ route }) => route.startsWith('/api/venues/:venueId'));
      outsiderAnswers = await Promise.all(owned.map((route) => answerTo(OUTSIDER, route)));
      managerAnswers = await Promise.all(owned.map((route) => answerTo(MANAGER_OF_ANOTHER_VENUE, route)));
    });

    it('gets a 404 from each', () => {
      expect(managerAnswers.map(({ status }) => status)).toEqual(owned.map(() => 404));
    });

    it('gets the same body as an outsider', () => {
      expect(managerAnswers).toEqual(outsiderAnswers);
    });
  });
});
