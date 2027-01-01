import { randomUUID } from 'node:crypto';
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
  moveVenueToFree,
  moveVenueToPreview,
} from '#test/seed.js';
import { servedRoutes } from '#test/served-routes.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const MANAGER = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'manager@example.com' };
const NEXT_WEEK = '2026-01-12';
const OUTSIDER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'outsider@example.com' };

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

interface OpenApiDocument {
  paths: Record<string, Record<string, { 'x-access'?: string }>>;
}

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

describe('when a Manager can edit the Kitchen and view the Bar, asking each route for a Rota', () => {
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

  async function guardedRoutes() {
    const document = (await (await app.request('GET', '/api/openapi.json')).json()) as OpenApiDocument;
    return servedRoutes(app.app).filter((served) => {
      const [method, route] = served.split(' ') as [string, string];
      return document.paths[route.replaceAll(/:(\w+)/g, '{$1}')]?.[method]?.['x-access'] === 'departmentEditor';
    });
  }

  type AnswersFromArguments = { departmentId: string; as?: { id: string; email: string } | undefined };

  async function answersFrom({ departmentId, as }: AnswersFromArguments) {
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
    await createActiveStaffMember(app.db, venueId, {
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
    await createUser(app.db, OUTSIDER);
  });

  afterEach(() => app.close());

  describe('when the routes that ask for Can edit are looked up', () => {
    let routes: string[];

    beforeEach(async () => {
      routes = await guardedRoutes();
    });

    it('finds the routes this test looks for', () => {
      expect(routes.map((served) => served.replace(/^\w+/, (method) => method.toUpperCase())).toSorted()).toEqual(
        ROUTES_FOR_WHOEVER_MAY_EDIT,
      );
    });
  });

  describe('when the Manager asks for the Bar, which they can only view', () => {
    let forBar: Awaited<ReturnType<typeof answersFrom>>;
    let forNothing: Awaited<ReturnType<typeof answersFrom>>;

    beforeEach(async () => {
      forBar = await answersFrom({ departmentId: bar.id, as: MANAGER });
      forNothing = await answersFrom({ departmentId: randomUUID(), as: MANAGER });
    });

    it('is refused by each with a 404', () => {
      expect(forBar.map(({ status }) => status)).toEqual(forBar.map(() => 404));
    });

    it('is told what a Department that does not exist is told', () => {
      expect(forBar).toEqual(forNothing);
    });
  });

  describe('when the Manager has no access to the Bar', () => {
    let answers: Awaited<ReturnType<typeof answersFrom>>;

    beforeEach(async () => {
      await app.db.departmentAccess.deleteMany({ where: { departmentId: bar.id } });
      answers = await answersFrom({ departmentId: bar.id, as: MANAGER });
    });

    it('gets a 404 from each', () => {
      expect(answers.map(({ status }) => status)).toEqual(answers.map(() => 404));
    });
  });

  describe('when the Venue is on Free', () => {
    let manager: Awaited<ReturnType<typeof answersFrom>>;
    let outsider: Awaited<ReturnType<typeof answersFrom>>;

    beforeEach(async () => {
      await moveVenueToFree(app.db, venueId);
      manager = await answersFrom({ departmentId: kitchen.id, as: MANAGER });
      outsider = await answersFrom({ departmentId: kitchen.id, as: OUTSIDER });
    });

    it('refuses the Manager with a 404 from each', () => {
      expect(manager.map(({ status }) => status)).toEqual(manager.map(() => 404));
    });

    it('tells the Manager what an outsider is told', () => {
      expect(manager).toEqual(outsider);
    });
  });

  describe('when nobody is signed in', () => {
    let answers: Awaited<ReturnType<typeof answersFrom>>;

    beforeEach(async () => {
      answers = await answersFrom({ departmentId: kitchen.id });
    });

    it('gets a 401 from each', () => {
      expect(answers.map(({ status }) => status)).toEqual(answers.map(() => 401));
    });
  });

  describe('when the Owner takes Can edit away after the Manager has added a Shift', () => {
    let after: Response;

    beforeEach(async () => {
      await asManager(
        'POST',
        `${rotaPath(kitchen.id)}/shifts`,
        tuesdayFor({ staffMemberId: chef.id, roleId: chefRole.id }),
      );
      await app.request('PUT', `/api/venues/${venueId}/managers/${MANAGER.id}/access/${kitchen.id}`, {
        as: OWNER,
        body: { level: departmentAccessLevel.view },
      });
      after = await asManager('POST', `${rotaPath(kitchen.id)}/publish`);
    });

    it('refuses the very next request', () => {
      expect(after.status).toBe(404);
    });
  });
});
