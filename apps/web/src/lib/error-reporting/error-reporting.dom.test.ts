import { reportBrowserErrorRequestSchema } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Reporting = typeof import('./error-reporting');

const sentReport = reportBrowserErrorRequestSchema.pick({ message: true, stack: true, browser: true });

const VENUE_ID = '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a';

describe('error reporting', () => {
  let reporting: Reporting;
  let sent: ReturnType<typeof sentReport.parse>[];
  let staffLinkToken: string;

  beforeEach(async () => {
    sent = [];
    staffLinkToken = 'abc/def';
    vi.resetModules();
    vi.stubGlobal('fetch', (_url: string, { body }: { body: string }) => {
      sent.push(sentReport.parse(JSON.parse(body)));
      return Promise.resolve(new Response());
    });
    reporting = await import('./error-reporting');
    reporting.startErrorReporting({
      site: () => ({ screen: '/s/:token', venueId: null, staffLinkToken }),
      isAlreadyHandled: () => false,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe.each([
    ['a Venue path with ids', `/api/venues/${VENUE_ID}/roles/${VENUE_ID}/archive`, '/api/venues/:id/roles/:id/archive'],
    ['a week start', `/api/venues/${VENUE_ID}/rotas/2026-12-14/statuses`, '/api/venues/:id/rotas/:date/statuses'],
    ['a query string', `/api/venues/${VENUE_ID}/roles?archived=true`, '/api/venues/:id/roles'],
    ['a Staff Link token', '/api/staff-links/Zk3x9QpL2mVb7Rt', '/api/staff-links/:token'],
    ['a path with no ids', '/api/me', '/api/me'],
  ])('when the API fails on %s', (_name, path, expected) => {
    beforeEach(() => {
      reporting.reportApiServerError({ method: 'GET', path }, 500);
    });

    it('keeps the words of the path and strips the rest', () => {
      expect(sent[0]?.message).toBe(`GET ${expected} failed with 500`);
    });
  });

  describe.each([
    ['Chrome', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36', 'Chrome 131'],
    ['Edge', 'Mozilla/5.0 AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0', 'Edge 131'],
    ['Firefox', 'Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0', 'Firefox 133'],
    ['Safari', 'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15', 'Safari 18'],
    ['something else', 'curl/8.0', 'Other'],
  ])('when a crash happens in %s', (_name, userAgent, expected) => {
    beforeEach(() => {
      vi.stubGlobal('navigator', { userAgent });
      reporting.reportCrash(new Error('Broke'));
    });

    it('names the browser and its major version', () => {
      expect(sent[0]?.browser).toBe(expected);
    });
  });

  describe.each([
    ['raw', 'at /s/abc/def'],
    ['encoded', 'at /s/abc%2Fdef'],
  ])('when the text of a crash holds the %s Staff Link token', (_name, text) => {
    beforeEach(() => {
      reporting.reportCrash(new Error(text));
    });

    it('replaces the token in the message', () => {
      expect(sent[0]?.message).toBe('at /s/:token');
    });

    it('leaves no token in the stack', () => {
      expect(sent[0]?.stack).not.toMatch(/abc(\/|%2F)def/);
    });
  });

  describe('when the page is not a Staff Link page', () => {
    beforeEach(async () => {
      staffLinkToken = '';
      const { supabase } = await import('@/lib/supabase/supabase');
      vi.spyOn(supabase.auth, 'getSession').mockResolvedValue({
        data: { session: { access_token: 'signed-in' } as never },
        error: null,
      });
      reporting.reportCrash(new Error('at /s/abc'));
      await vi.waitFor(() => expect(sent).toHaveLength(1));
    });

    it('leaves the text alone', () => {
      expect(sent[0]?.message).toBe('at /s/abc');
    });
  });
});
