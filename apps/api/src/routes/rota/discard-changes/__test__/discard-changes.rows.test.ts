import type { DiscardPreview, RotaRow } from '@rota-ready/shared';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createActiveStaffMember,
  createRotaFor,
  createShift,
  createUser,
  createVenueFor,
  firstDepartmentPath,
} from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const WEEK_START = '2026-11-16';
const SAM = { name: 'Sam Jones', role: 'Kitchen', email: 'sam@example.com', phone: null };
const JO = { name: 'Jo Bloggs', role: 'Floor', email: 'jo@example.com', phone: null };
const ALEX = { name: 'Alex Smith', role: 'Bar', email: 'alex@example.com', phone: null };
const MONDAY = { startsAt: '2026-11-16T09:00:00.000Z', endsAt: '2026-11-16T17:00:00.000Z' };

describe('who is on the Rota after its changes are discarded', () => {
  let app: TestApp;
  let venue: { id: string };
  let rotaPath: string;
  let sam: { id: string };
  let jo: { id: string };
  let alex: { id: string };
  let monday: { id: string };
  let listed: DiscardPreview;
  let response: Response;
  let minute: number;

  function tick() {
    minute += 1;
    app.setClock(`2026-11-14T10:${String(minute).padStart(2, '0')}:00.000Z`);
  }

  async function send(method: 'POST' | 'PATCH' | 'DELETE', path: string, body?: object) {
    tick();
    await app.request(method, `${rotaPath}${path}`, { as: OWNER, body });
  }

  async function addToRota(staffMemberId: string) {
    await send('POST', '/rows', { staffMemberId });
  }

  async function removeFromRota(staffMemberId: string) {
    await send('DELETE', `/rows/${staffMemberId}`);
  }

  async function changeMondayToEndAt(endsAt: string) {
    await send('PATCH', `/shifts/${monday.id}`, {
      staffMemberId: sam.id,
      startsAt: MONDAY.startsAt,
      endsAt,
      untilClose: false,
      roleId: null,
    });
  }

  async function preview() {
    const answer = await app.request('GET', `${rotaPath}/discard-changes`, { as: OWNER });
    listed = (await answer.json()) as DiscardPreview;
  }

  async function discardWhatWasListed() {
    tick();
    response = await app.request('POST', `${rotaPath}/discard-changes`, { as: OWNER, body: { seen: listed.seen } });
  }

  async function discard() {
    await preview();
    await discardWhatWasListed();
  }

  async function onTheRota() {
    const response = await app.request('GET', rotaPath, { as: OWNER });
    const { rows } = (await response.json()) as { rows: RotaRow[] };
    return rows.map(({ staffMemberId }) => staffMemberId);
  }

  beforeEach(async () => {
    app = await startTestApp();
    minute = 0;
    tick();
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
    rotaPath = `${await firstDepartmentPath(app.db, venue.id)}/rotas/${WEEK_START}`;
    sam = await createActiveStaffMember(app.db, venue.id, SAM);
    jo = await createActiveStaffMember(app.db, venue.id, JO);
    alex = await createActiveStaffMember(app.db, venue.id, ALEX);
    const rota = await createRotaFor(app.db, { venueId: venue.id, weekStart: WEEK_START });
    monday = await createShift(app.db, { rota, staffMemberId: sam.id, ...MONDAY });
    await addToRota(sam.id);
    await addToRota(jo.id);
  });

  afterEach(() => app.close());

  describe('when Jo, who had no Shifts, was removed after the Rota was published', () => {
    beforeEach(async () => {
      await send('POST', '/publish');
      await removeFromRota(jo.id);
      await changeMondayToEndAt('2026-11-16T18:00:00.000Z');
      await discard();
    });

    it('puts Jo back on the Rota', async () => {
      expect(await onTheRota()).toEqual([sam.id, jo.id]);
    });

    it('saves that Jo came back in the Rota History', async () => {
      const entry = await app.db.rotaHistoryEntry.findFirstOrThrow({ where: { kind: 'changes_discarded' } });
      expect(entry.after).toMatchObject({ rowStaffMemberIds: [jo.id] });
    });
  });

  describe('when the Owner reads the list after removing Jo', () => {
    beforeEach(async () => {
      await send('POST', '/publish');
      await removeFromRota(jo.id);
      await changeMondayToEndAt('2026-11-16T18:00:00.000Z');
      await preview();
    });

    it('names Jo as coming back', () => {
      expect(listed.comingBack).toEqual([{ staffMemberId: jo.id, name: 'Jo Bloggs' }]);
    });
  });

  describe('when Jo is removed after the Owner saw the list', () => {
    beforeEach(async () => {
      await send('POST', '/publish');
      await changeMondayToEndAt('2026-11-16T18:00:00.000Z');
      await preview();
      await removeFromRota(jo.id);
      await discardWhatWasListed();
    });

    it('refuses with 409 and the shift_out_of_date code', async () => {
      expect([response.status, await response.json()]).toEqual([409, { code: 'shift_out_of_date' }]);
    });

    it('leaves Jo off the Rota', async () => {
      expect(await onTheRota()).toEqual([sam.id]);
    });
  });

  describe('when Jo was removed and the only changed Shift has started since', () => {
    beforeEach(async () => {
      await send('POST', '/publish');
      await removeFromRota(jo.id);
      await changeMondayToEndAt('2026-11-16T18:00:00.000Z');
      app.setClock('2026-11-16T12:00:00.000Z');
      await preview();
      response = await app.request('POST', `${rotaPath}/discard-changes`, { as: OWNER, body: { seen: listed.seen } });
    });

    it('puts Jo back on the Rota', async () => {
      expect(await onTheRota()).toEqual([sam.id, jo.id]);
    });
  });

  describe('when the Week has ended since Jo was removed', () => {
    beforeEach(async () => {
      await send('POST', '/publish');
      await removeFromRota(jo.id);
      await changeMondayToEndAt('2026-11-16T18:00:00.000Z');
      app.setClock('2026-11-23T12:00:00.000Z');
      await preview();
      response = await app.request('POST', `${rotaPath}/discard-changes`, { as: OWNER, body: { seen: listed.seen } });
    });

    it('names nobody as coming back', () => {
      expect(listed.comingBack).toEqual([]);
    });

    it('leaves Jo off the Rota', async () => {
      expect(await onTheRota()).toEqual([sam.id]);
    });
  });

  describe('when Alex was added after the Rota was published and then removed', () => {
    beforeEach(async () => {
      await send('POST', '/publish');
      await addToRota(alex.id);
      await removeFromRota(alex.id);
      await changeMondayToEndAt('2026-11-16T18:00:00.000Z');
      await discard();
    });

    it('leaves Alex off the Rota', async () => {
      expect(await onTheRota()).toEqual([sam.id, jo.id]);
    });
  });

  describe('when Jo was removed before the Rota was published', () => {
    beforeEach(async () => {
      await removeFromRota(jo.id);
      await send('POST', '/publish');
      await changeMondayToEndAt('2026-11-16T18:00:00.000Z');
      await discard();
    });

    it('leaves Jo off the Rota', async () => {
      expect(await onTheRota()).toEqual([sam.id]);
    });
  });

  describe('when Jo was removed before staff were last sent updates', () => {
    beforeEach(async () => {
      await send('POST', '/publish');
      await removeFromRota(jo.id);
      await changeMondayToEndAt('2026-11-16T18:00:00.000Z');
      await send('POST', '/send-updates');
      await changeMondayToEndAt('2026-11-16T19:00:00.000Z');
      await discard();
    });

    it('leaves Jo off the Rota', async () => {
      expect(await onTheRota()).toEqual([sam.id]);
    });
  });

  describe('when Jo has been archived since being removed', () => {
    beforeEach(async () => {
      await send('POST', '/publish');
      await removeFromRota(jo.id);
      await changeMondayToEndAt('2026-11-16T18:00:00.000Z');
      await app.request('POST', `/api/venues/${venue.id}/staff-members/${jo.id}/archive`, { as: OWNER });
      await discard();
    });

    it('leaves Jo off the Rota', async () => {
      expect(await onTheRota()).toEqual([sam.id]);
    });
  });
});
