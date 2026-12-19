import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { servedRoutes } from '#test/served-routes.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

interface OpenApiPaths {
  paths: Record<string, Record<string, unknown>>;
}

const ROUTES_WITHOUT_A_CONTRACT = ['get /api/openapi.json', 'get /api/docs'];

function documentedRoutes({ paths }: OpenApiPaths) {
  return Object.entries(paths).flatMap(([path, operations]) =>
    Object.keys(operations).map((method) => `${method} ${path.replaceAll(/\{(\w+)\}/g, ':$1')}`),
  );
}

describe('when the app is running, the routes it serves', () => {
  let app: TestApp;
  let served: string[];
  let documented: string[];

  beforeEach(async () => {
    app = await startTestApp();
    served = servedRoutes(app.app);
    documented = documentedRoutes((await (await app.request('GET', '/api/openapi.json')).json()) as OpenApiPaths);
  });

  afterEach(() => app.close());

  it('serves the routes this test looks for', () => {
    expect(served).toEqual(expect.arrayContaining(['get /api/venues/:venueId/roles', ...ROUTES_WITHOUT_A_CONTRACT]));
  });

  it('are all in /api/openapi.json, except the ones named as having no contract', () => {
    expect(served.filter((route) => !documented.includes(route) && !ROUTES_WITHOUT_A_CONTRACT.includes(route))).toEqual(
      [],
    );
  });

  it('include nothing in /api/openapi.json that the app does not serve', () => {
    expect(documented.filter((route) => !served.includes(route))).toEqual([]);
  });
});
