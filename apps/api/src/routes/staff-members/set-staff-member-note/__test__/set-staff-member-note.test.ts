import type { StaffMember } from '@rota-ready/shared';
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createActiveStaffMember, createArchivedStaffMember, createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };

const ALEX = { name: 'Alex Smith', role: 'Bar', email: 'alex@example.com', phone: null };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };

const NOTE = 'Prefers not to close two nights running.';

describe('PUT /api/venues/:venueId/staff-members/:staffMemberId/note', () => {
  let app: TestApp;
  let response: Response;
  let ownVenue: { id: string };
  let otherVenue: { id: string };
  let alexId: string;

  beforeEach(async () => {
    app = await startTestApp();
    await createUser(app.db, OWNER);
    await createUser(app.db, OTHER_OWNER);
    ownVenue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    otherVenue = await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
    alexId = (await createActiveStaffMember(app.db, ownVenue.id, ALEX)).id;
  });

  afterEach(() => app.close());

  type NotePathArguments = { venueId: string; staffMemberId: string };

  function notePath({ venueId, staffMemberId }: NotePathArguments) {
    return `/api/venues/${venueId}/staff-members/${staffMemberId}/note`;
  }

  type NotesAsListedArguments = { id: string; email: string };

  async function notesAsListed(venueId: string, as: NotesAsListedArguments) {
    const list = await app.request('GET', `/api/venues/${venueId}/staff-members`, { as });
    return ((await list.json()) as StaffMember[]).map(({ note }) => note);
  }

  describe('when no token is sent', () => {
    beforeEach(async () => {
      response = await app.request('PUT', notePath({ venueId: ownVenue.id, staffMemberId: alexId }), {
        body: { note: NOTE },
      });
    });

    it('responds with 401', () => {
      expect(response.status).toBe(401);
    });
  });

  describe('when a member of another venue requests it', () => {
    beforeEach(async () => {
      const samId = (await createActiveStaffMember(app.db, otherVenue.id, SAM)).id;
      response = await app.request('PUT', notePath({ venueId: otherVenue.id, staffMemberId: samId }), {
        as: OWNER,
        body: { note: NOTE },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });

    it("leaves the other venue's Staff Member without a note", async () => {
      expect(await notesAsListed(otherVenue.id, OTHER_OWNER)).toEqual([null]);
    });
  });

  describe("when the Owner sends another venue's Staff Member ID through their own venue's URL", () => {
    beforeEach(async () => {
      const samId = (await createActiveStaffMember(app.db, otherVenue.id, SAM)).id;
      response = await app.request('PUT', notePath({ venueId: ownVenue.id, staffMemberId: samId }), {
        as: OWNER,
        body: { note: NOTE },
      });
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe.each([
    { scenario: 'does not exist', staffMemberId: () => Promise.resolve(randomUUID()) },
    { scenario: 'ID is not a UUID', staffMemberId: () => Promise.resolve('not-a-uuid') },
    {
      scenario: 'is archived',
      staffMemberId: async (venueId: string) =>
        (await createArchivedStaffMember(app.db, venueId, { ...SAM, name: 'Jo Archived' })).id,
    },
  ])('when the Staff Member $scenario', ({ staffMemberId }) => {
    beforeEach(async () => {
      response = await app.request(
        'PUT',
        notePath({ venueId: ownVenue.id, staffMemberId: await staffMemberId(ownVenue.id) }),
        {
          as: OWNER,
          body: { note: NOTE },
        },
      );
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner saves a note with spaces around it', () => {
    beforeEach(async () => {
      response = await app.request('PUT', notePath({ venueId: ownVenue.id, staffMemberId: alexId }), {
        as: OWNER,
        body: { note: `  ${NOTE}  ` },
      });
    });

    it('returns Alex with the trimmed note', async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        expect.objectContaining({ id: alexId, note: NOTE }),
      ]);
    });

    it('lists Alex with the note', async () => {
      expect(await notesAsListed(ownVenue.id, OWNER)).toEqual([NOTE]);
    });

    describe('and Alex opens their Staff Link', () => {
      let staffLinkPage: string;

      beforeEach(async () => {
        const link = await app.request('GET', `/api/venues/${ownVenue.id}/staff-members/${alexId}/staff-link`, {
          as: OWNER,
        });
        const { token } = (await link.json()) as { token: string };
        staffLinkPage = await (await app.request('GET', `/api/staff-links/${token}`)).text();
      });

      it('never shows them the note', () => {
        expect([staffLinkPage.includes('Alex'), staffLinkPage.includes('close two nights')]).toEqual([true, false]);
      });
    });

    describe('and then clears it', () => {
      beforeEach(async () => {
        response = await app.request('PUT', notePath({ venueId: ownVenue.id, staffMemberId: alexId }), {
          as: OWNER,
          body: { note: ' '.repeat(3) },
        });
      });

      it('lists Alex with no note', async () => {
        expect(await notesAsListed(ownVenue.id, OWNER)).toEqual([null]);
      });
    });
  });

  describe('when the Owner saves a note of exactly 500 characters', () => {
    beforeEach(async () => {
      response = await app.request('PUT', notePath({ venueId: ownVenue.id, staffMemberId: alexId }), {
        as: OWNER,
        body: { note: 'a'.repeat(500) },
      });
    });

    it('saves it', async () => {
      expect(await notesAsListed(ownVenue.id, OWNER)).toEqual(['a'.repeat(500)]);
    });
  });

  describe('when the Owner saves a note of 500 characters followed by spaces', () => {
    beforeEach(async () => {
      response = await app.request('PUT', notePath({ venueId: ownVenue.id, staffMemberId: alexId }), {
        as: OWNER,
        body: { note: `${'a'.repeat(500)}   ` },
      });
    });

    it('saves the 500 characters', async () => {
      expect(await notesAsListed(ownVenue.id, OWNER)).toEqual(['a'.repeat(500)]);
    });
  });

  describe('when the Owner sends a note of 501 characters', () => {
    beforeEach(async () => {
      response = await app.request('PUT', notePath({ venueId: ownVenue.id, staffMemberId: alexId }), {
        as: OWNER,
        body: { note: 'a'.repeat(501) },
      });
    });

    it('responds with 400 and the invalid_request code', async () => {
      expect([response.status, await response.json()]).toEqual([400, { code: 'invalid_request' }]);
    });

    it('leaves Alex without a note', async () => {
      expect(await notesAsListed(ownVenue.id, OWNER)).toEqual([null]);
    });
  });

  describe('when the Owner saves a note with a version older than the saved one', () => {
    beforeEach(async () => {
      const path = notePath({ venueId: ownVenue.id, staffMemberId: alexId });
      await app.request('PUT', path, { as: OWNER, body: { note: 'Theirs', version: 1 } });
      response = await app.request('PUT', path, { as: OWNER, body: { note: NOTE, version: 1 } });
    });

    it('responds with 409 and the staff_member_out_of_date code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'staff_member_out_of_date' }]);
    });

    it('keeps the saved note', async () => {
      expect(await notesAsListed(ownVenue.id, OWNER)).toEqual(['Theirs']);
    });
  });

  describe('when the Owner saves a note with the version they saw', () => {
    beforeEach(async () => {
      response = await app.request('PUT', notePath({ venueId: ownVenue.id, staffMemberId: alexId }), {
        as: OWNER,
        body: { note: NOTE, version: 1 },
      });
    });

    it('saves the note', async () => {
      expect(await notesAsListed(ownVenue.id, OWNER)).toEqual([NOTE]);
    });
  });
});
