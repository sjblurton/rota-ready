import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const SOURCE_MAP = JSON.stringify({
  version: 3,
  file: 'index-abc.js',
  sources: ['../../src/rota.tsx'],
  names: [],
  mappings: 'AAMA',
});

type ReportWithStackArguments = { stack: string; message?: string };

function reportWithStack({ stack, message = 'Cannot read properties of undefined' }: ReportWithStackArguments) {
  return {
    kind: 'uncaught',
    message,
    stack,
    screen: '/venues/:venueId/rota/:weekStart',
    appVersion: 'a1b2c3d',
    browser: 'Chrome 131',
    venueId: null,
  };
}

describe('POST /api/browser-errors stack mapping', () => {
  let app: TestApp;

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
  });

  afterEach(() => app.close());

  async function savedOccurrences() {
    return app.db.errorOccurrence.findMany({ orderBy: { occurredAt: 'asc' } });
  }

  describe('when the web app serves the map for the bundle in the stack', () => {
    beforeEach(async () => {
      app.webMaps.serve({ path: '/assets/index-abc.js.map', body: SOURCE_MAP });
      await app.request('POST', '/api/browser-errors', {
        as: OWNER,
        body: reportWithStack({
          stack:
            'TypeError: x\n    at render (http://web.test/assets/index-abc.js:1:1)\n    at http://web.test/assets/index-abc.js:1:1',
        }),
      });
    });

    it('stores the frames as source locations', async () => {
      const [saved] = await savedOccurrences();
      expect(saved?.stack).toBe('TypeError: x\n    at render (src/rota.tsx:7:1)\n    at src/rota.tsx:7:1');
    });

    it('marks the stack as mapped', async () => {
      const [saved] = await savedOccurrences();
      expect(saved?.stackMapped).toBe(true);
    });

    it('asked the web app for the map once', () => {
      expect(app.webMaps.requested()).toEqual(['http://web.test/assets/index-abc.js.map']);
    });
  });

  describe('when a second error comes from the same bundle', () => {
    beforeEach(async () => {
      app.webMaps.serve({ path: '/assets/index-abc.js.map', body: SOURCE_MAP });
      for (const message of ['first', 'second']) {
        await app.request('POST', '/api/browser-errors', {
          as: OWNER,
          body: reportWithStack({ stack: 'TypeError: x\n    at http://web.test/assets/index-abc.js:1:1', message }),
        });
      }
    });

    it('reuses the cached map', () => {
      expect(app.webMaps.requested()).toHaveLength(1);
    });

    it('maps both errors', async () => {
      expect((await savedOccurrences()).map(({ stackMapped }) => stackMapped)).toEqual([true, true]);
    });
  });

  describe('when the stack names another host', () => {
    const stack = [
      'TypeError: x',
      '    at http://evil.test/assets/index-abc.js:1:1',
      '    at http://web.test.evil.test/assets/index-abc.js:1:1',
      '    at http://web.test@evil.test/assets/index-abc.js:1:1',
    ].join('\n');

    beforeEach(async () => {
      app.webMaps.serve({ path: '/assets/index-abc.js.map', body: SOURCE_MAP });
      await app.request('POST', '/api/browser-errors', { as: OWNER, body: reportWithStack({ stack }) });
    });

    it('makes no request to any host', () => {
      expect(app.webMaps.requested()).toEqual([]);
    });

    it('leaves every frame unmapped', async () => {
      const [saved] = await savedOccurrences();
      expect([saved?.stack.includes('src/rota.tsx'), saved?.stackMapped]).toEqual([false, false]);
    });
  });

  describe('when the web app has no map for the bundle', () => {
    const stack = 'TypeError: x\n    at http://web.test/assets/old-deploy.js:1:1';

    beforeEach(async () => {
      await app.request('POST', '/api/browser-errors', { as: OWNER, body: reportWithStack({ stack }) });
    });

    it('keeps the minified stack', async () => {
      const [saved] = await savedOccurrences();
      expect(saved).toMatchObject({ stack, stackMapped: false });
    });

    it('still records the error', async () => {
      expect(await app.db.errorGroup.count()).toBe(1);
    });
  });

  describe('when the map is not a source map', () => {
    beforeEach(async () => {
      app.webMaps.serve({ path: '/assets/index-abc.js.map', body: '<!doctype html>' });
      await app.request('POST', '/api/browser-errors', {
        as: OWNER,
        body: reportWithStack({ stack: 'TypeError: x\n    at http://web.test/assets/index-abc.js:1:1' }),
      });
    });

    it('keeps the minified stack', async () => {
      const [saved] = await savedOccurrences();
      expect(saved?.stackMapped).toBe(false);
    });
  });

  describe('when the stack has frames in many different bundles', () => {
    beforeEach(async () => {
      const frames = Array.from({ length: 20 }, (_, n) => `    at http://web.test/assets/chunk-${n}.js:1:1`);
      await app.request('POST', '/api/browser-errors', {
        as: OWNER,
        body: reportWithStack({ stack: ['TypeError: x', ...frames].join('\n') }),
      });
    });

    it('asks for at most five maps', () => {
      expect(app.webMaps.requested()).toHaveLength(5);
    });
  });

  describe('when many reports arrive at once for the same bundle', () => {
    beforeEach(async () => {
      app.webMaps.serve({ path: '/assets/index-abc.js.map', body: SOURCE_MAP });
      await Promise.all(
        ['a', 'b', 'c'].map((message) =>
          app.request('POST', '/api/browser-errors', {
            as: OWNER,
            body: reportWithStack({ stack: 'TypeError: x\n    at http://web.test/assets/index-abc.js:1:1', message }),
          }),
        ),
      );
    });

    it('fetches the map once', () => {
      expect(app.webMaps.requested()).toHaveLength(1);
    });
  });

  describe('when a report names a Venue the User is not in', () => {
    beforeEach(async () => {
      const other = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
      await app.request('POST', '/api/browser-errors', {
        as: OWNER,
        body: {
          ...reportWithStack({ stack: 'TypeError: x\n    at http://web.test/assets/index-abc.js:1:1' }),
          venueId: other.id,
        },
      });
    });

    it('fetches no map', () => {
      expect(app.webMaps.requested()).toEqual([]);
    });
  });
});
