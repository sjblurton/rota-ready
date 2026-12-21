import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createActiveStaffMember, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const MARS_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'mars@example.com' };
const OPERATORS = ['dev@seeded.com', 'second@seeded.com'];
const NOW = '2026-12-01T09:00:00Z';
const HOUR_MS = 60 * 60 * 1000;

function report(overrides: Record<string, unknown> = {}) {
  return {
    kind: 'uncaught',
    message: 'Cannot read properties of undefined',
    stack: 'TypeError: Cannot read properties of undefined\n    at index-abc.js:1:2',
    screen: '/venues/:venueId/rota/:weekStart',
    appVersion: 'a1b2c3d',
    browser: 'Chrome 131',
    venueId: null,
    ...overrides,
  };
}

describe('the email about a new error', () => {
  let app: TestApp;
  let venue: { id: string };

  function send(overrides: Record<string, unknown> = {}) {
    return app.request('POST', '/api/browser-errors', { as: OWNER, body: report(overrides) });
  }

  async function waitForEmails(count: number) {
    await vi.waitFor(() => expect(app.outbox.sent.length).toBeGreaterThanOrEqual(count));
  }

  async function sendAndWaitForAnotherNewError() {
    await send({ message: 'A later error nobody has seen' });
    await waitForEmails(OPERATORS.length);
  }

  async function start(operatorEmails: readonly string[]) {
    app = await startTestApp({ operatorEmails });
    app.setClock(NOW);
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown' });
  }

  afterEach(() => app.close());

  describe('when the first error of a kind is saved', () => {
    beforeEach(async () => {
      await start(OPERATORS);
      await send({ venueId: venue.id, browser: 'Chrome 131', message: 'Cannot read properties of undefined' });
      await waitForEmails(OPERATORS.length);
    });

    it('sends one email to each address in OPERATOR_EMAILS', () => {
      expect(app.outbox.sent.map(({ to }) => to)).toEqual(OPERATORS);
    });

    it('says it came from the browser, with the message, the screen, the time and the app version', () => {
      expect(app.outbox.sent[0]?.text).toContain('browser');
      expect(app.outbox.sent[0]?.text).toContain('Cannot read properties of undefined');
      expect(app.outbox.sent[0]?.text).toContain('/venues/:venueId/rota/:weekStart');
      expect(app.outbox.sent[0]?.text).toContain('2026-12-01T09:00:00.000Z');
      expect(app.outbox.sent[0]?.text).toContain('a1b2c3d');
    });

    it('links to the Operator page', () => {
      expect(app.outbox.sent[0]?.text).toContain(`${app.webUrl}/operator`);
    });

    it('holds no User, email address or Venue detail', () => {
      const { subject, text } = app.outbox.sent[0] ?? { subject: '', text: '' };
      const everything = `${subject}\n${text}`;
      expect(everything).not.toContain(OWNER.email);
      expect(everything).not.toContain(OWNER.id);
      expect(everything).not.toContain(venue.id);
      expect(everything).not.toContain('The Crown');
    });
  });

  describe('when the same error happens again', () => {
    beforeEach(async () => {
      await start(OPERATORS);
      await send();
      await waitForEmails(OPERATORS.length);
      await send();
      await send();
      await sendAndWaitForAnotherNewError();
    });

    it('sends only the emails for the two new errors', () => {
      expect(app.outbox.sent).toHaveLength(OPERATORS.length * 2);
    });
  });

  describe('when two saves of a new error arrive at the same moment', () => {
    beforeEach(async () => {
      await start(OPERATORS);
      await Promise.all(Array.from({ length: 6 }, () => send()));
      await waitForEmails(OPERATORS.length);
      await sendAndWaitForAnotherNewError();
    });

    it('emails once for it', () => {
      const aboutIt = app.outbox.sent.filter(({ text }) => text.includes('Cannot read properties of undefined'));
      expect(aboutIt).toHaveLength(OPERATORS.length);
    });

    it('counts every save on the group', async () => {
      const group = await app.db.errorGroup.findFirstOrThrow({
        where: { message: 'Cannot read properties of undefined' },
      });
      expect(group.count).toBe(6);
    });
  });

  describe('when a group stored before values were replaced gets the same error again', () => {
    const RAW = 'Failed to fetch dynamically imported module: https://rotaready.dev/assets/RotaPage-Dk3j9Xq2.js';
    let oldGroupId: string;

    beforeEach(async () => {
      await start(OPERATORS);
      const old = await app.db.errorGroup.create({
        data: {
          source: 'browser',
          message: RAW,
          screen: '/venues/:venueId/rota/:weekStart',
          count: 4,
          firstSeenAt: new Date('2026-11-01T09:00:00Z'),
          lastSeenAt: new Date('2026-11-02T09:00:00Z'),
          mutedAt: new Date('2026-11-03T09:00:00Z'),
        },
      });
      oldGroupId = old.id;
      await send({ message: RAW });
      await sendAndWaitForAnotherNewError();
    });

    it('keeps one group, with its mute, and counts the new occurrence on it', async () => {
      const groups = await app.db.errorGroup.findMany({ where: { message: { contains: 'RotaPage' } } });
      expect(groups).toMatchObject([{ id: oldGroupId, count: 5, mutedAt: new Date('2026-11-03T09:00:00Z') }]);
    });

    it('sends no email about it', () => {
      expect(app.outbox.sent.filter(({ text }) => text.includes('RotaPage'))).toEqual([]);
    });
  });

  describe('when five browser errors have used the browser budget and then an API error happens', () => {
    beforeEach(async () => {
      await start(['dev@seeded.com']);
      for (let index = 1; index <= 5; index += 1) {
        await send({ message: `Made up error ${String.fromCodePoint(64 + index)}` });
        await vi.waitFor(() => expect(app.outbox.sent).toHaveLength(index));
      }
      await createUser(app.db, MARS_OWNER);
      const marsVenue = await createVenueFor(app.db, MARS_OWNER.id, { name: 'Mars Bar', timeZone: 'Mars/Phobos' });
      const staffMember = await createActiveStaffMember(app.db, marsVenue.id, {
        name: 'Susan Clarke',
        role: 'Bar',
        email: 'susan@example.com',
        phone: null,
      });
      await app.request('POST', `/api/venues/${marsVenue.id}/staff-members/${staffMember.id}/unavailable-dates`, {
        as: MARS_OWNER,
        body: { firstDate: '2026-08-04', lastDate: '2026-08-10' },
      });
    });

    it('still emails about the API error', async () => {
      await vi.waitFor(() => expect(app.outbox.sent).toHaveLength(6));
      expect(app.outbox.sent[5]?.subject).toBe('Rota Ready: new error in the API');
    });
  });

  describe('when OPERATOR_EMAILS is empty', () => {
    let response: Response;

    beforeEach(async () => {
      await start([]);
      response = await send();
    });

    it('saves the error and sends nothing', async () => {
      expect(response.status).toBe(204);
      expect(await app.db.errorGroup.count()).toBe(1);
      expect(app.outbox.sent).toEqual([]);
    });
  });

  describe('when the error is muted', () => {
    beforeEach(async () => {
      await start(OPERATORS);
      await send();
      await waitForEmails(OPERATORS.length);
      await app.db.errorGroup.updateMany({ data: { mutedAt: new Date(NOW) } });
      await send();
      await send({ message: 'A later error nobody has seen' });
      await waitForEmails(OPERATORS.length * 2);
    });

    it('sends nothing more for it, and counts it', async () => {
      const aboutIt = app.outbox.sent.filter(({ text }) => text.includes('Cannot read properties of undefined'));
      expect(aboutIt).toHaveLength(OPERATORS.length);
      expect(
        (await app.db.errorGroup.findFirstOrThrow({ where: { message: 'Cannot read properties of undefined' } })).count,
      ).toBe(2);
    });
  });

  describe('when sending the email fails', () => {
    let response: Response;

    beforeEach(async () => {
      await start(OPERATORS);
      for (const address of OPERATORS) {
        app.outbox.failFor(address);
      }
      response = await send();
      await vi.waitFor(() => expect(app.logs()).toContain('Could not email the Operator'));
    });

    it('still responds with 204 and saves the error', async () => {
      expect(response.status).toBe(204);
      expect(await app.db.errorGroup.count()).toBe(1);
    });

    it('records no error about the failure', async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(await app.db.errorGroup.count()).toBe(1);
    });
  });

  describe('when more than five new errors appear within an hour', () => {
    beforeEach(async () => {
      await start(['dev@seeded.com']);
      for (let index = 1; index <= 7; index += 1) {
        await send({ message: `Error number ${String.fromCodePoint(64 + index)}` });
        await vi.waitFor(() => expect(app.outbox.sent.length).toBe(Math.min(index, 5)));
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    it('sends five emails and no more', () => {
      expect(app.outbox.sent).toHaveLength(5);
    });

    it('says in the fifth that more new errors may be waiting', () => {
      expect(app.outbox.sent[3]?.text).not.toContain('may be waiting');
      expect(app.outbox.sent[4]?.text).toContain('More new errors may be waiting on the Operator page');
    });

    it('sends again once an hour has passed', async () => {
      app.setClock(new Date(new Date(NOW).getTime() + HOUR_MS + 1000).toISOString());
      await send({ message: 'Error number H' });
      await vi.waitFor(() => expect(app.outbox.sent).toHaveLength(6));
    });
  });
});
