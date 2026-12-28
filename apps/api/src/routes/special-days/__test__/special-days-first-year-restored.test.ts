import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const NOW = '2026-03-20T12:00:00.000Z';
const CHRISTMAS_EVE_2026 = '2026-12-24';
const CHRISTMAS_2026 = '2026-12-25';
const CHRISTMAS_2027 = '2027-12-25';
const CHRISTMAS_2028 = '2028-12-25';
const EASTER_MONDAY_2026 = '2026-04-06';
const EASTER_MONDAY_2027 = '2027-03-29';
const SEVENTH_OF_APRIL_2026 = '2026-04-07';
const SIXTH_OF_APRIL_2027 = '2027-04-06';
const OPEN_12_TO_16 = [{ opensAt: '12:00', closesAt: '16:00' }];
const OPEN_18_TO_21 = [{ opensAt: '18:00', closesAt: '21:00' }];

const EASTER_MONDAYS = {
  division: 'england-and-wales',
  events: [EASTER_MONDAY_2026, EASTER_MONDAY_2027].map((date) => ({
    title: 'Easter Monday',
    date,
    notes: '',
    bunting: true,
  })),
};

const GOV_UK = {
  'england-and-wales': EASTER_MONDAYS,
  scotland: { division: 'scotland', events: [] },
  'northern-ireland': { division: 'northern-ireland', events: [] },
};

const CHRISTMAS_CLOSED = { date: CHRISTMAS_2026, note: 'Christmas Day', periods: [], repeatsEveryYear: true };
const EASTER_MONDAY_CLOSED = {
  date: EASTER_MONDAY_2026,
  note: 'Easter Monday',
  periods: [],
  repeatsEveryYear: true,
  followsBankHoliday: true,
};
const SIXTH_OF_APRIL_CLOSED = { date: SIXTH_OF_APRIL_2027, note: 'Stocktake', periods: [], repeatsEveryYear: true };

interface Listed {
  id: string;
  date: string;
  note: string | null;
}

describe("Removing a change to a yearly Special Day's first year", () => {
  let app: TestApp;
  let venue: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    app.govUk.answerWith(GOV_UK);
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
  });

  afterEach(() => app.close());

  function specialDaysPath(path = '') {
    return `/api/venues/${venue.id}/special-days${path}`;
  }

  async function add(body: object) {
    const response = await app.request('POST', specialDaysPath(), { as: OWNER, body });
    return (await response.json()) as Listed;
  }

  function openOneYear(date: string) {
    return add({ date, note: null, periods: OPEN_12_TO_16 });
  }

  function edit(id: string, body: object) {
    return app.request('PUT', specialDaysPath(`/${id}`), { as: OWNER, body });
  }

  function remove({ id }: Listed) {
    return app.request('DELETE', specialDaysPath(`/${id}`), { as: OWNER });
  }

  async function datesAndNotes() {
    const listed = (await (await app.request('GET', specialDaysPath(), { as: OWNER })).json()) as Listed[];
    return listed.map(({ date, note }) => [date, note]);
  }

  describe('when Christmas Day is closed every year from 2026', () => {
    let christmas: Listed;

    beforeEach(async () => {
      christmas = await add(CHRISTMAS_CLOSED);
    });

    describe('when the Owner opens 2026 only, then removes that change', () => {
      beforeEach(async () => {
        await remove(await openOneYear(CHRISTMAS_2026));
      });

      it('closes it from 2026 again', async () => {
        expect(await datesAndNotes()).toEqual([[CHRISTMAS_2026, 'Christmas Day']]);
      });
    });

    describe('when the Owner moves a one-off onto Christmas Day 2026, then removes it', () => {
      beforeEach(async () => {
        const oneOff = await openOneYear(CHRISTMAS_EVE_2026);
        await edit(oneOff.id, { date: CHRISTMAS_2026, note: null, periods: OPEN_12_TO_16 });
        await remove(oneOff);
      });

      it('closes it from 2026 again', async () => {
        expect(await datesAndNotes()).toEqual([[CHRISTMAS_2026, 'Christmas Day']]);
      });
    });

    describe('when the Owner opens 2026 and 2027', () => {
      let first: Listed;
      let second: Listed;

      beforeEach(async () => {
        first = await openOneYear(CHRISTMAS_2026);
        second = await openOneYear(CHRISTMAS_2027);
      });

      describe('when the Owner removes the 2026 change', () => {
        beforeEach(async () => {
          await remove(first);
        });

        it('closes 2026 again and keeps the 2027 change', async () => {
          expect(await datesAndNotes()).toEqual([
            [CHRISTMAS_2026, 'Christmas Day'],
            [CHRISTMAS_2027, null],
          ]);
        });

        describe('when the Owner then removes the 2027 change', () => {
          beforeEach(async () => {
            await remove(second);
          });

          it('leaves only the yearly one, from 2026', async () => {
            expect(await datesAndNotes()).toEqual([[CHRISTMAS_2026, 'Christmas Day']]);
          });
        });
      });

      describe('when the Owner removes the 2027 change', () => {
        beforeEach(async () => {
          await remove(second);
        });

        it('starts the yearly one in 2027, after the 2026 change', async () => {
          expect(await datesAndNotes()).toEqual([
            [CHRISTMAS_2026, null],
            [CHRISTMAS_2027, 'Christmas Day'],
          ]);
        });

        describe('when the Owner then removes the 2026 change', () => {
          beforeEach(async () => {
            await remove(first);
          });

          it('leaves only the yearly one, from 2026', async () => {
            expect(await datesAndNotes()).toEqual([[CHRISTMAS_2026, 'Christmas Day']]);
          });
        });
      });
    });

    describe('when the Owner moves the 2026 change to another date', () => {
      let oneOff: Listed;

      beforeEach(async () => {
        oneOff = await openOneYear(CHRISTMAS_2026);
      });

      it.each([CHRISTMAS_EVE_2026, CHRISTMAS_2027])('closes 2026 again when it moves to %s', async (date) => {
        await edit(oneOff.id, { date, note: 'Party', periods: OPEN_12_TO_16 });

        expect(await datesAndNotes()).toContainEqual([CHRISTMAS_2026, 'Christmas Day']);
      });
    });

    describe('when the Owner changes 2026 only, then edits the yearly one', () => {
      let oneOff: Listed;

      beforeEach(async () => {
        oneOff = await openOneYear(CHRISTMAS_2026);
      });

      describe('when only its note and hours change', () => {
        beforeEach(async () => {
          await edit(christmas.id, {
            date: CHRISTMAS_2027,
            note: 'Short day',
            periods: OPEN_18_TO_21,
            repeatsEveryYear: true,
          });
          await remove(oneOff);
        });

        it('starts from 2026 again once the change is removed', async () => {
          expect(await datesAndNotes()).toEqual([[CHRISTMAS_2026, 'Short day']]);
        });
      });

      describe('when it is set to start in 2028', () => {
        beforeEach(async () => {
          await edit(christmas.id, { ...CHRISTMAS_CLOSED, date: CHRISTMAS_2028 });
          await remove(oneOff);
        });

        it('stays in 2028 once the change is removed', async () => {
          expect(await datesAndNotes()).toEqual([[CHRISTMAS_2028, 'Christmas Day']]);
        });
      });

      describe('when it stops repeating', () => {
        beforeEach(async () => {
          await edit(christmas.id, { ...CHRISTMAS_CLOSED, date: CHRISTMAS_2027, repeatsEveryYear: false });
          await remove(oneOff);
        });

        it('stays on 2027 once the change is removed', async () => {
          expect(await datesAndNotes()).toEqual([[CHRISTMAS_2027, 'Christmas Day']]);
        });
      });
    });
  });

  describe('when a change to 2026 exists before Christmas Day is closed every year from 2027', () => {
    beforeEach(async () => {
      const oneOff = await openOneYear(CHRISTMAS_2026);
      await add({ ...CHRISTMAS_CLOSED, date: CHRISTMAS_2027 });
      await remove(oneOff);
    });

    it('still starts the yearly one in 2027', async () => {
      expect(await datesAndNotes()).toEqual([[CHRISTMAS_2027, 'Christmas Day']]);
    });
  });

  describe('when Christmas Day is closed every year from 2027 and then 2026 is changed and removed', () => {
    beforeEach(async () => {
      await add({ ...CHRISTMAS_CLOSED, date: CHRISTMAS_2027 });
      await remove(await openOneYear(CHRISTMAS_2026));
    });

    it('still starts the yearly one in 2027', async () => {
      expect(await datesAndNotes()).toEqual([[CHRISTMAS_2027, 'Christmas Day']]);
    });
  });

  describe('when a change to Easter Monday 2026 becomes a yearly 6 April and then moves to 7 April', () => {
    beforeEach(async () => {
      await app.request('GET', `/api/venues/${venue.id}/bank-holidays`, { as: OWNER });
      await add(EASTER_MONDAY_CLOSED);
      const oneOff = await openOneYear(EASTER_MONDAY_2026);
      const stocktake = { note: 'Stocktake', periods: [], repeatsEveryYear: true };
      await edit(oneOff.id, { ...stocktake, date: EASTER_MONDAY_2026 });
      await edit(oneOff.id, { ...stocktake, date: SEVENTH_OF_APRIL_2026 });
    });

    it('closes Easter Monday from 2026 again', async () => {
      expect(await datesAndNotes()).toEqual([
        [EASTER_MONDAY_2026, 'Easter Monday'],
        [SEVENTH_OF_APRIL_2026, 'Stocktake'],
      ]);
    });
  });

  describe.each([
    { order: 'Easter Monday is added first', yearly: [EASTER_MONDAY_CLOSED, SIXTH_OF_APRIL_CLOSED] },
    { order: '6 April is added first', yearly: [SIXTH_OF_APRIL_CLOSED, EASTER_MONDAY_CLOSED] },
  ])('when two yearly Special Days have fallen on 6 April and $order', ({ yearly }) => {
    beforeEach(async () => {
      await app.request('GET', `/api/venues/${venue.id}/bank-holidays`, { as: OWNER });
      for (const specialDay of yearly) {
        await add(specialDay);
      }
      await remove(await openOneYear(EASTER_MONDAY_2026));
    });

    it('moves back only the one the change had pushed along', async () => {
      expect(await datesAndNotes()).toEqual([
        [EASTER_MONDAY_2026, 'Easter Monday'],
        [SIXTH_OF_APRIL_2027, 'Stocktake'],
      ]);
    });
  });
});
