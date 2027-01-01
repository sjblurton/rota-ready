import { Validator } from '@seriousme/openapi-schema-validator';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startTestApp, type TestApp } from '#test/test-app.js';

interface Operation {
  summary: string;
  'x-access': string;
  security: Record<string, string[]>[];
  parameters: { name: string; in: string }[];
  requestBody: {
    required: boolean;
    content: { 'application/json': { schema: { properties: Record<string, unknown> } } };
  };
  responses: Record<string, { content?: { 'application/json': { schema: { properties: Record<string, unknown> } } } }>;
}

type Document = { paths: Record<string, Record<string, Operation>> };

describe('GET /api/openapi.json', () => {
  let app: TestApp;
  let response: Response;
  let document: Document;

  beforeEach(async () => {
    app = await startTestApp();
    response = await app.request('GET', '/api/openapi.json');
    document = (await response.json()) as Document;
  });

  afterEach(() => app.close());

  it('responds with 200 without a token', () => {
    expect(response.status).toBe(200);
  });

  describe('when the document is validated', () => {
    let validator: Validator;
    let result: Awaited<ReturnType<Validator['validate']>>;

    beforeEach(async () => {
      validator = new Validator();
      result = await validator.validate(document);
    });

    it('is valid', () => {
      expect(result).toEqual({ valid: true });
    });

    it('is OpenAPI 3.1', () => {
      expect(validator.version).toBe('3.1');
    });
  });

  it('lists each Roles endpoint with its summary', () => {
    const summaries = Object.entries(document.paths).flatMap(([path, operations]) =>
      Object.entries(operations).map(([method, { summary }]) => [`${method} ${path}`, summary]),
    );
    expect(Object.fromEntries(summaries)).toMatchObject({
      'get /api/venues/{venueId}/roles': "List the Venue's active Roles, sorted by name",
      'post /api/venues/{venueId}/roles': 'Add a Role to the Venue',
      'patch /api/venues/{venueId}/roles/{roleId}': 'Rename an active Role',
      'post /api/venues/{venueId}/roles/{roleId}/merge': 'Merge a Role into another Role in the same Department',
      'post /api/venues/{venueId}/roles/{roleId}/move': 'Move an active Role to another Department',
      'post /api/venues/{venueId}/roles/{roleId}/archive': "Archive a Role that is no active Staff Member's usual Role",
    });
  });

  it('lists each Rota and Shift endpoint once, under its Department', () => {
    const rotaPaths = Object.keys(document.paths).filter((path) => path.includes('/rotas/'));
    expect(rotaPaths.toSorted()).toEqual([
      '/api/staff-links/{token}/departments/{departmentId}/rotas/{weekStart}',
      '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}',
      '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/copy-last-week',
      '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/discard-changes',
      '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/draft',
      '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/drafted-shifts',
      '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/publish',
      '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/rest-warnings',
      '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/rows',
      '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/rows/{staffMemberId}',
      '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/send-updates',
      '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/shift-days',
      '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/shift-need-shortfalls',
      '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/shifts',
      '/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/shifts/{shiftId}',
      '/api/venues/{venueId}/rotas/{weekStart}/statuses',
    ]);
  });

  describe('when the Publish operation is read', () => {
    let publish: Operation;

    beforeEach(() => {
      publish = document.paths['/api/venues/{venueId}/departments/{departmentId}/rotas/{weekStart}/publish']
        ?.post as Operation;
    });

    it('says the body is optional', () => {
      expect(publish.requestBody.required).toBe(false);
    });
  });

  describe('when the rename Role operation is read', () => {
    let rename: Operation;

    beforeEach(() => {
      rename = document.paths['/api/venues/{venueId}/roles/{roleId}']?.patch as Operation;
    });

    it('declares Venue Owner access behind a bearer token', () => {
      expect([rename['x-access'], rename.security]).toEqual(['venueOwner', [{ supabaseAccessToken: [] }]]);
    });

    it('declares the venueId and roleId path parameters', () => {
      expect(rename.parameters.map((parameter) => [parameter.in, parameter.name])).toEqual([
        ['path', 'venueId'],
        ['path', 'roleId'],
      ]);
    });

    it('says the body is required', () => {
      expect(rename.requestBody.required).toBe(true);
    });

    it('declares the body schema', () => {
      expect(rename.requestBody.content['application/json'].schema.properties).toEqual({
        name: { type: 'string', minLength: 1, maxLength: 50 },
      });
    });

    it('declares the Role it responds with', () => {
      expect(Object.keys(rename.responses['200']?.content?.['application/json'].schema.properties ?? {})).toEqual([
        'id',
        'name',
        'departmentId',
      ]);
    });

    it('lists every error code under its status', () => {
      const codesByStatus = Object.entries(rename.responses)
        .filter(([status]) => status !== '200')
        .map(([status, { content }]) => [status, content?.['application/json'].schema.properties.code]);
      expect(Object.fromEntries(codesByStatus)).toEqual({
        '400': { type: 'string', enum: ['invalid_request'] },
        '401': { type: 'string', enum: ['unauthorized'] },
        '403': { type: 'string', enum: ['forbidden'] },
        '404': { type: 'string', enum: ['not_found'] },
        '409': { type: 'string', enum: ['role_name_taken'] },
      });
    });
  });
});

describe('GET /api/docs', () => {
  let app: TestApp;
  let response: Response;
  let page: string;

  beforeEach(async () => {
    app = await startTestApp();
    response = await app.request('GET', '/api/docs');
    page = await response.text();
  });

  afterEach(() => app.close());

  it('responds with an HTML page without a token', () => {
    expect([response.status, response.headers.get('content-type')]).toEqual([200, 'text/html; charset=utf-8']);
  });

  it('loads Scalar with the OpenAPI document', () => {
    expect([page.includes('@scalar/api-reference'), page.includes('/api/openapi.json')]).toEqual([true, true]);
  });
});
