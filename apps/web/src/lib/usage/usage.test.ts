import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const VENUE_ID = '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a';

vi.mock('@/lib/supabase/supabase', () => ({ accessToken: () => Promise.resolve('token') }));

function sentBodies(fetchStub: ReturnType<typeof vi.fn>) {
  return fetchStub.mock.calls.map(([, init]) => JSON.parse((init as RequestInit).body as string) as unknown);
}

describe('recording usage', () => {
  let recordPageView: typeof import('./usage').recordPageView;
  let recordUsageEvent: typeof import('./usage').recordUsageEvent;
  let fetchStub: ReturnType<typeof vi.fn>;
  const forbidden = () => {
    throw new Error('Usage recording touched device storage');
  };

  beforeEach(async () => {
    vi.resetModules();
    ({ recordPageView, recordUsageEvent } = await import('./usage'));
    fetchStub = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
    vi.stubGlobal('fetch', fetchStub);
    vi.stubGlobal('localStorage', new Proxy({}, { get: forbidden, set: forbidden }));
    vi.stubGlobal('sessionStorage', new Proxy({}, { get: forbidden, set: forbidden }));
    vi.stubGlobal('indexedDB', new Proxy({}, { get: forbidden }));
    vi.stubGlobal('document', {
      get cookie() {
        return forbidden();
      },
      set cookie(_value: string) {
        forbidden();
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('when a page is viewed', () => {
    beforeEach(async () => {
      recordPageView(
        { screen: '/venues/:venueId/rota', venueId: VENUE_ID, staffLinkToken: null },
        `/venues/${VENUE_ID}/rota/2026-12-14`,
      );
      await vi.waitFor(() => expect(fetchStub).toHaveBeenCalled());
    });

    it('sends the screen pattern and the Venue, and nothing from the path', () => {
      expect(sentBodies(fetchStub)).toEqual([
        { kind: 'page_view', screen: '/venues/:venueId/rota', venueId: VENUE_ID },
      ]);
    });

    it('sends no cookies and keeps nothing on the device', () => {
      expect(fetchStub.mock.calls[0]?.[1]).not.toHaveProperty('credentials');
    });

    describe('when the same path resolves again', () => {
      beforeEach(() => {
        recordPageView(
          { screen: '/venues/:venueId/rota', venueId: VENUE_ID, staffLinkToken: null },
          `/venues/${VENUE_ID}/rota/2026-12-14`,
        );
      });

      it('records it once', () => {
        expect(fetchStub).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('when a Staff Link page is viewed', () => {
    beforeEach(async () => {
      recordPageView({ screen: '/s/:token', venueId: null, staffLinkToken: 'abc/def' }, '/s/abc%2Fdef');
      await vi.waitFor(() => expect(fetchStub).toHaveBeenCalled());
    });

    it('posts to the Staff Link endpoint without a login', () => {
      const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit];
      expect([url.endsWith('/api/staff-links/abc%2Fdef/page-views'), init.headers]).toEqual([
        true,
        { 'content-type': 'application/json' },
      ]);
    });

    it('sends an empty body', () => {
      expect(sentBodies(fetchStub)).toEqual([{}]);
    });
  });

  describe('when a named event happens', () => {
    beforeEach(async () => {
      recordUsageEvent('rota_published', VENUE_ID);
      await vi.waitFor(() => expect(fetchStub).toHaveBeenCalled());
    });

    it('sends only the name and the Venue', () => {
      expect(sentBodies(fetchStub)).toEqual([{ kind: 'event', name: 'rota_published', venueId: VENUE_ID }]);
    });
  });

  describe('the recording code', () => {
    it('does not mention device storage', () => {
      const source = readFileSync(new URL('./usage.ts', import.meta.url), 'utf8');
      expect(source).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|cookieStore/);
    });
  });
});
