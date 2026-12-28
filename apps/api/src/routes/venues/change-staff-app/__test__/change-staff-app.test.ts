import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createManagerFor, createUser, createVenueFor, moveVenueToPro } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const MANAGER = { id: '5d9c7e1b-3a4f-4c28-b7d6-1e0f9a8b7c6d', email: 'manager@example.com' };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };

describe('PUT /api/venues/:venueId/staff-app', () => {
  let app: TestApp;
  let response: Response;
  let venueId: string;
  let samId: string;

  function change(body: { letters?: string; name?: string }, as = OWNER) {
    return app.request('PUT', `/api/venues/${venueId}/staff-app`, { as, body });
  }

  async function manifestName() {
    const manifest = await app.request('GET', `/api/staff-apps/${samId}/manifest`);
    return ((await manifest.json()) as { name: string }).name;
  }

  async function icon() {
    return (await app.request('GET', `/api/staff-apps/${samId}/icon`)).text();
  }

  async function storedStaffApp() {
    return app.db.venue.findUniqueOrThrow({ where: { id: venueId }, select: { appName: true, appLetters: true } });
  }

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    venueId = (await createVenueFor(app.db, OWNER.id, { name: 'The Red Lion' })).id;
    samId = (await createActiveStaffMember(app.db, venueId, SAM)).id;
  });

  afterEach(() => app.close());

  describe('when the Owner changes the App letters and App name', () => {
    beforeEach(async () => {
      response = await change({ letters: 'L', name: 'Lion Staff' });
    });

    it('returns the Venue with the new ones', async () => {
      expect(await response.json()).toMatchObject({ staffApp: { letters: 'L', name: 'Lion Staff' } });
    });

    it('gives a new install the new name', async () => {
      expect(await manifestName()).toBe('Lion Staff');
    });

    it('draws the new letters on the icon', async () => {
      expect(await icon()).toContain('>L</text>');
    });
  });

  describe('when the letters are characters that mean something in SVG', () => {
    beforeEach(async () => {
      await change({ letters: '<&', name: 'Red Lion' });
    });

    it('draws them as text', async () => {
      expect(await icon()).toContain('>&lt;&amp;</text>');
    });
  });

  describe("when the Owner saves what the Venue's name already gives", () => {
    beforeEach(async () => {
      await change({ letters: 'RL', name: 'Red Lion' });
      await app.request('PATCH', `/api/venues/${venueId}`, { as: OWNER, body: { name: 'The Old Mill' } });
    });

    it('keeps following the Venue name after a rename', async () => {
      expect([await manifestName(), await storedStaffApp()]).toEqual(['Old Mill', { appName: null, appLetters: null }]);
    });
  });

  describe('when the Owner sends only the App letters', () => {
    beforeEach(async () => {
      await change({ name: 'Lion Staff' });
      response = await change({ letters: 'L' });
    });

    it('leaves the App name as stored', async () => {
      expect(await storedStaffApp()).toEqual({ appName: 'Lion Staff', appLetters: 'L' });
    });
  });

  describe('when the Owner clears both after choosing their own', () => {
    beforeEach(async () => {
      await change({ letters: 'L', name: 'Lion Staff' });
      response = await change({ letters: ' ', name: '' });
    });

    it("goes back to the ones made from the Venue's name", async () => {
      expect(await response.json()).toMatchObject({ staffApp: { letters: 'RL', name: 'Red Lion' } });
    });

    it('stores neither, so they follow a rename', async () => {
      expect(await storedStaffApp()).toEqual({ appName: null, appLetters: null });
    });
  });

  describe.each([
    { what: 'three App letters', body: { letters: 'ABC', name: 'Lion' } },
    { what: 'an App name over 12 characters', body: { letters: 'L', name: 'The Red Lions' } },
    { what: 'an App name padded out with line breaks', body: { name: `Red${'\n'.repeat(1000)}Lion` } },
  ])('when the Owner sends $what', ({ body }) => {
    beforeEach(async () => {
      response = await change(body);
    });

    it('refuses it and keeps the old ones', async () => {
      expect([response.status, await storedStaffApp()]).toEqual([400, { appName: null, appLetters: null }]);
    });
  });

  describe("when another Venue's Owner tries to change them", () => {
    beforeEach(async () => {
      await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor' });
      response = await change({ letters: 'X', name: 'Taken over' }, OTHER_OWNER);
    });

    it('responds with 404 and changes nothing', async () => {
      expect([response.status, await storedStaffApp()]).toEqual([404, { appName: null, appLetters: null }]);
    });
  });

  describe("when the Venue's Manager tries to change them", () => {
    beforeEach(async () => {
      await createUser(app.db, MANAGER);
      await moveVenueToPro(app.db, venueId);
      await createManagerFor(app.db, { userId: MANAGER.id, venueId });
      response = await change({ letters: 'X', name: 'Taken over' }, MANAGER);
    });

    it('responds with 404 and changes nothing', async () => {
      expect([response.status, await storedStaffApp()]).toEqual([404, { appName: null, appLetters: null }]);
    });
  });
});
