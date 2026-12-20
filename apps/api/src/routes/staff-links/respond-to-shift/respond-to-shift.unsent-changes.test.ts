import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  createActiveStaffMember,
  createPublishedRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const WEEK_START = '2026-11-16';
const WEDNESDAY_NOON = '2026-11-18T12:00:00.000Z';
const confirmed = { response: 'confirmed' };
const NINE_TO_FIVE = {
  startsAt: '2026-11-19T09:00:00.000Z',
  endsAt: '2026-11-19T17:00:00.000Z',
  untilClose: false,
};
const TEN_TO_SIX = {
  startsAt: '2026-11-19T10:00:00.000Z',
  endsAt: '2026-11-19T18:00:00.000Z',
  untilClose: false,
};

describe('PUT /api/staff-links/:token/shifts/:shiftId/response while a change waits for Send Updates', () => {
  let app: TestApp;
  let venue: { id: string };
  let sam: { id: string };
  let token: string;
  let thursday: { id: string };

  async function rotaPath() {
    return `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
  }

  function answer(shown: object, body: object = confirmed) {
    return app.request('PUT', `/api/staff-links/${token}/shifts/${thursday.id}/response`, {
      body: { ...body, shown },
    });
  }

  function storedAnswer() {
    return app.db.shift.findUniqueOrThrow({
      where: { id: thursday.id },
      select: { response: true, declineReason: true },
    });
  }

  async function moveToTenToSix() {
    await app.request('PATCH', `${await rotaPath()}/shifts/${thursday.id}`, {
      as: OWNER,
      body: { staffMemberId: sam.id, startsAt: TEN_TO_SIX.startsAt, endsAt: TEN_TO_SIX.endsAt },
    });
  }

  async function sendUpdates() {
    await app.request('POST', `${await rotaPath()}/send-updates`, { as: OWNER });
  }

  async function ownersShift() {
    const rota = await app.request('GET', await rotaPath(), { as: OWNER });
    const { shifts } = (await rota.json()) as { shifts: { id: string; response: string; changed: boolean }[] };
    return shifts.find(({ id }) => id === thursday.id);
  }

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(WEDNESDAY_NOON);
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    const link = await app.request('GET', `/api/venues/${venue.id}/staff-members/${sam.id}/staff-link`, { as: OWNER });
    ({ token } = (await link.json()) as { token: string });
    const published = await createPublishedRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    thursday = await createShift(app.db, { rota: published, staffMemberId: sam.id, ...NINE_TO_FIVE });
  });

  afterEach(() => app.close());

  describe('when Sam Confirmed the 9 to 5 Shift and the Owner moves it to 10 to 6', () => {
    beforeEach(async () => {
      expect((await answer(NINE_TO_FIVE)).status).toBe(200);
      await moveToTenToSix();
    });

    it("keeps Sam's Confirmed answer, since nothing was sent", async () => {
      expect(await storedAnswer()).toMatchObject({ response: 'confirmed' });
    });

    it("shows the Owner the Shift as Changed and Pending, not as Sam's answer to the new times", async () => {
      expect(await ownersShift()).toMatchObject({ changed: true, response: 'pending' });
    });

    describe('when Sam Declines the 9 to 5 version Sam still sees', () => {
      let response: Response;

      beforeEach(async () => {
        response = await answer(NINE_TO_FIVE, { response: 'declined', declineReason: 'Dentist' });
      });

      it('responds with 200 and the 9 to 5 Shift as Declined', async () => {
        expect([response.status, await response.json()]).toEqual([
          200,
          expect.objectContaining({ ...NINE_TO_FIVE, response: 'declined', declineReason: 'Dentist' }),
        ]);
      });

      it("still shows the Owner the Shift as Pending, since Sam's answer is for the old times", async () => {
        expect(await ownersShift()).toMatchObject({ changed: true, response: 'pending', declineReason: null });
      });

      describe('when the Owner sends updates', () => {
        beforeEach(sendUpdates);

        it("resets Sam's answer to Pending for the new times", async () => {
          expect(await storedAnswer()).toEqual({ response: 'pending', declineReason: null });
        });

        it('shows the Owner the Shift as Pending and no longer Changed', async () => {
          expect(await ownersShift()).toMatchObject({ changed: false, response: 'pending' });
        });
      });
    });

    describe('when the Owner sends updates and Sam then answers the 9 to 5 version Sam saw before', () => {
      let response: Response;

      beforeEach(async () => {
        await sendUpdates();
        response = await answer(NINE_TO_FIVE, { response: 'confirmed' });
      });

      it('responds with 409 and the shift_changed code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'shift_changed' }]);
      });

      it('saves no answer, so the new times stay Pending', async () => {
        expect(await storedAnswer()).toMatchObject({ response: 'pending' });
      });
    });

    describe('when the Owner sends updates and Sam answers the 10 to 6 version', () => {
      beforeEach(async () => {
        await sendUpdates();
      });

      it('responds with 200 and stores the answer', async () => {
        expect((await answer(TEN_TO_SIX)).status).toBe(200);
        expect(await storedAnswer()).toMatchObject({ response: 'confirmed' });
      });
    });
  });

  describe.each([
    ['only its start', { startsAt: '2026-11-19T10:00:00.000Z', endsAt: NINE_TO_FIVE.endsAt }],
    ['only its end', { startsAt: NINE_TO_FIVE.startsAt, endsAt: '2026-11-19T18:00:00.000Z' }],
  ])('when the Owner moves %s and sends updates', (_change, moved) => {
    let response: Response;

    beforeEach(async () => {
      await app.request('PATCH', `${await rotaPath()}/shifts/${thursday.id}`, {
        as: OWNER,
        body: { staffMemberId: sam.id, ...moved },
      });
      await sendUpdates();
      response = await answer(NINE_TO_FIVE);
    });

    it('refuses an answer to the version Sam saw before, with shift_changed', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_changed' }]);
    });
  });

  describe('when the Owner moves the Shift to 10 to 6 and then puts it back to 9 to 5', () => {
    beforeEach(async () => {
      await answer(NINE_TO_FIVE);
      await moveToTenToSix();
      await app.request('PATCH', `${await rotaPath()}/shifts/${thursday.id}`, {
        as: OWNER,
        body: { staffMemberId: sam.id, startsAt: NINE_TO_FIVE.startsAt, endsAt: NINE_TO_FIVE.endsAt },
      });
    });

    it("shows the Owner Sam's Confirmed answer and nothing Changed", async () => {
      expect(await ownersShift()).toMatchObject({ changed: false, response: 'confirmed' });
    });

    describe('when the Owner sends updates', () => {
      beforeEach(sendUpdates);

      it("keeps Sam's Confirmed answer, since there was nothing to send", async () => {
        expect(await storedAnswer()).toMatchObject({ response: 'confirmed' });
      });
    });
  });

  describe('when the Owner moves the Shift twice before sending updates', () => {
    beforeEach(async () => {
      await answer(NINE_TO_FIVE);
      await moveToTenToSix();
      await app.request('PATCH', `${await rotaPath()}/shifts/${thursday.id}`, {
        as: OWNER,
        body: { staffMemberId: sam.id, startsAt: '2026-11-19T11:00:00.000Z', endsAt: '2026-11-19T19:00:00.000Z' },
      });
    });

    it('lets Sam answer the 9 to 5 Shift Sam still sees', async () => {
      expect((await answer(NINE_TO_FIVE, { response: 'declined' })).status).toBe(200);
    });

    it('refuses an answer to the 10 to 6 version, which Sam was never shown', async () => {
      const response = await answer(TEN_TO_SIX);
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_changed' }]);
    });
  });

  describe('when the Shift has started by the time Sam answers the version Sam saw', () => {
    beforeEach(async () => {
      await moveToTenToSix();
      app.setClock('2026-11-19T09:30:00.000Z');
    });

    it('responds with 409 and the shift_started code, even though the Owner has moved it later', async () => {
      const response = await answer(NINE_TO_FIVE);
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_started' }]);
    });
  });

  describe('when the Owner deletes the Shift before sending updates', () => {
    beforeEach(async () => {
      await app.request('DELETE', `${await rotaPath()}/shifts/${thursday.id}`, { as: OWNER });
    });

    it('lets Sam answer the Shift Sam still sees', async () => {
      expect((await answer(NINE_TO_FIVE)).status).toBe(200);
    });
  });

  describe('when Sam answers while the Owner sends updates', () => {
    let answers: Response;

    beforeEach(async () => {
      await moveToTenToSix();
      [answers] = await Promise.all([answer(NINE_TO_FIVE), sendUpdates()]);
    });

    it("never leaves an answer on the 10 to 6 version Sam didn't see", async () => {
      expect(await storedAnswer()).toMatchObject({ response: 'pending' });
    });

    it('either saves the answer before the update or refuses it as shift_changed', () => {
      expect([200, 409]).toContain(answers.status);
    });
  });

  describe('when an old Staff Link page answers without saying what it showed', () => {
    function answerWithoutShown(body: object = confirmed) {
      return app.request('PUT', `/api/staff-links/${token}/shifts/${thursday.id}/response`, { body });
    }

    it('accepts the answer while the Shift is as Sam was last notified', async () => {
      expect((await answerWithoutShown()).status).toBe(200);
      expect(await storedAnswer()).toMatchObject({ response: 'confirmed' });
    });

    describe('when the Owner has moved the Shift and not sent the update', () => {
      let response: Response;

      beforeEach(async () => {
        await moveToTenToSix();
        response = await answerWithoutShown();
      });

      it('responds with 409 and the shift_changed code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'shift_changed' }]);
      });

      it('saves no answer', async () => {
        expect(await storedAnswer()).toMatchObject({ response: 'pending' });
      });
    });
  });

  describe('when the Owner reassigns the Shift to Jo, with notes meant for Jo, and sends no update', () => {
    let response: Response;

    beforeEach(async () => {
      const jo = await createActiveStaffMember(app.db, venue.id, {
        name: 'Jo Bloggs',
        role: 'Kitchen',
        email: 'jo@example.com',
        phone: null,
      });
      await app.request('PATCH', `${await rotaPath()}/shifts/${thursday.id}`, {
        as: OWNER,
        body: { staffMemberId: jo.id, ...NINE_TO_FIVE, notes: 'Jo only: ring the supplier' },
      });
      response = await answer(NINE_TO_FIVE);
    });

    it("shows Sam the Shift the way Sam was told, without Jo's notes or Role", async () => {
      expect([response.status, await response.json()]).toEqual([
        200,
        expect.objectContaining({ ...NINE_TO_FIVE, notes: null, role: null, response: 'confirmed' }),
      ]);
    });
  });

  describe('when a Staff Link page from before this change answers, and later when it is reassigned', () => {
    const oldStaffLinkShiftSchema = z.object({
      id: z.uuid(),
      startsAt: z.iso.datetime(),
      endsAt: z.iso.datetime(),
      untilClose: z.boolean(),
      roleId: z.uuid(),
      role: z.string(),
      departmentId: z.uuid(),
      notes: z.string().nullable(),
      response: z.enum(['pending', 'confirmed', 'declined']),
      declineReason: z.string().nullable(),
      started: z.boolean(),
      changed: z.boolean(),
      department: z.string(),
      previous: z.object({ startsAt: z.iso.datetime(), endsAt: z.iso.datetime(), untilClose: z.boolean() }).nullable(),
    });

    it("sends a body the old page's schema accepts, with Sam's own Role", async () => {
      const response = await app.request('PUT', `/api/staff-links/${token}/shifts/${thursday.id}/response`, {
        body: { response: 'confirmed' },
      });
      expect([response.status, oldStaffLinkShiftSchema.safeParse(await response.json()).success]).toEqual([200, true]);
    });

    it("leaves Jo's Role name, notes and role id out once the Shift is Jo's", async () => {
      const jo = await createActiveStaffMember(app.db, venue.id, {
        name: 'Jo Bloggs',
        role: 'Kitchen',
        email: 'jo@example.com',
        phone: null,
      });
      await app.request('PATCH', `${await rotaPath()}/shifts/${thursday.id}`, {
        as: OWNER,
        body: { staffMemberId: jo.id, ...NINE_TO_FIVE, notes: 'Jo only' },
      });
      const body = (await (await answer(NINE_TO_FIVE)).json()) as Record<string, unknown>;
      expect([body.role, body.notes, 'roleId' in body]).toEqual([null, null, false]);
    });
  });
});
