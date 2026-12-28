import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createUser, createVenueFor } from '#test/seed.js';
import { startTestApp, type TestApp } from '#test/test-app.js';

const OWNER = { id: '2f1b6f0e-6a3c-4d39-9a4e-0c8f3b1d2e5a', email: 'owner@example.com' };
const OTHER_OWNER = { id: '7c0d9a54-1e2b-4f3a-8b6c-5d4e3f2a1b0c', email: 'other@example.com' };
const NOW = '2026-12-02T12:00:00.000Z';
const CHRISTMAS_2026 = '2026-12-25';
const CHRISTMAS_2027 = '2027-12-25';
const CHRISTMAS_2028 = '2028-12-25';
const AFTER_CHRISTMAS_2026 = '2027-01-05T12:00:00.000Z';
const OPEN_12_TO_16 = [{ opensAt: '12:00', closesAt: '16:00' }];

describe('Special Days that repeat every year', () => {
  let app: TestApp;
  let response: Response;
  let venue: { id: string };
  let christmas: { id: string };

  beforeEach(async () => {
    app = await startTestApp();
    app.setClock(NOW);
    await createUser(app.db, OWNER);
    venue = await createVenueFor(app.db, OWNER.id, { name: 'The Crown', timeZone: 'Europe/London' });
  });

  afterEach(() => app.close());

  function specialDaysPath(path = '') {
    return `/api/venues/${venue.id}/special-days${path}`;
  }

  function addSpecialDay(body: object, as = OWNER) {
    return app.request('POST', specialDaysPath(), { as, body });
  }

  async function specialDays() {
    return (await app.request('GET', specialDaysPath(), { as: OWNER })).json();
  }

  async function removeSpecialDayOn(date: string) {
    const listed = (await specialDays()) as { id: string; date: string }[];
    const specialDay = listed.find((each) => each.date === date) as { id: string };
    await app.request('DELETE', specialDaysPath(`/${specialDay.id}`), { as: OWNER });
  }

  describe('when a member of another venue adds a repeating Special Day to it', () => {
    beforeEach(async () => {
      await createUser(app.db, OTHER_OWNER);
      await createVenueFor(app.db, OTHER_OWNER.id, { name: 'The Anchor', timeZone: 'Europe/London' });
      response = await addSpecialDay(
        { date: CHRISTMAS_2026, note: null, periods: [], repeatsEveryYear: true },
        OTHER_OWNER,
      );
    });

    it('responds with 404 and the not_found code', async () => {
      expect([response.status, await response.json()]).toEqual([404, { code: 'not_found' }]);
    });
  });

  describe('when the Owner closes Christmas Day every year', () => {
    beforeEach(async () => {
      response = await addSpecialDay({
        date: CHRISTMAS_2026,
        note: 'Christmas Day',
        periods: [],
        repeatsEveryYear: true,
      });
      christmas = (await response.clone().json()) as { id: string };
    });

    it('responds with 201 and the repeating Special Day', async () => {
      expect([response.status, await response.json()]).toEqual([
        201,
        {
          id: expect.any(String),
          date: CHRISTMAS_2026,
          note: 'Christmas Day',
          periods: [],
          departments: [],
          repeatsEveryYear: true,
          followsBankHoliday: null,
        },
      ]);
    });

    describe('when Christmas Day 2026 has passed', () => {
      beforeEach(() => {
        app.setClock(AFTER_CHRISTMAS_2026);
      });

      it('lists it on its next date, Christmas Day 2027', async () => {
        expect(await specialDays()).toEqual([expect.objectContaining({ id: christmas.id, date: CHRISTMAS_2027 })]);
      });

      describe('when the Owner opens Christmas Day 2027 only', () => {
        beforeEach(async () => {
          await addSpecialDay({ date: CHRISTMAS_2027, note: null, periods: OPEN_12_TO_16 });
        });

        it('lists the repeating Special Day on Christmas Day 2028, after the one-off', async () => {
          expect(await specialDays()).toEqual([
            expect.objectContaining({ date: CHRISTMAS_2027, repeatsEveryYear: false }),
            expect.objectContaining({ id: christmas.id, date: CHRISTMAS_2028, repeatsEveryYear: true }),
          ]);
        });

        describe('when the Owner then opens every year from Christmas Day 2028', () => {
          beforeEach(async () => {
            response = await app.request('PUT', specialDaysPath(`/${christmas.id}`), {
              as: OWNER,
              body: { date: CHRISTMAS_2028, note: null, periods: OPEN_12_TO_16, repeatsEveryYear: true },
            });
          });

          it('responds with 200', () => {
            expect(response.status).toBe(200);
          });
        });
      });
    });

    describe('when the Owner opens Christmas Day 2027 only, 12:00–16:00', () => {
      beforeEach(async () => {
        response = await addSpecialDay({ date: CHRISTMAS_2027, note: null, periods: OPEN_12_TO_16 });
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });

      it('lists the repeating Special Day still closed, then the one-off for 2027', async () => {
        expect(await specialDays()).toEqual([
          expect.objectContaining({ id: christmas.id, date: CHRISTMAS_2026, periods: [], repeatsEveryYear: true }),
          expect.objectContaining({ date: CHRISTMAS_2027, periods: OPEN_12_TO_16, repeatsEveryYear: false }),
        ]);
      });
    });

    describe('when the Owner opens Christmas Day 2026 only, its first year', () => {
      beforeEach(async () => {
        response = await addSpecialDay({ date: CHRISTMAS_2026, note: null, periods: OPEN_12_TO_16 });
      });

      it('responds with 201', () => {
        expect(response.status).toBe(201);
      });

      it('lists the one-off for 2026, then the repeating Special Day from 2027', async () => {
        expect(await specialDays()).toEqual([
          expect.objectContaining({ date: CHRISTMAS_2026, periods: OPEN_12_TO_16, repeatsEveryYear: false }),
          expect.objectContaining({ id: christmas.id, date: CHRISTMAS_2027, periods: [], repeatsEveryYear: true }),
        ]);
      });

      describe('when the Owner removes that one-year change', () => {
        beforeEach(async () => {
          await removeSpecialDayOn(CHRISTMAS_2026);
        });

        it('lists it closed on Christmas Day 2026 again', async () => {
          expect(await specialDays()).toEqual([
            expect.objectContaining({ id: christmas.id, date: CHRISTMAS_2026, periods: [] }),
          ]);
        });
      });

      describe('when the Owner opens Christmas Day 2027 too, then removes the 2026 change', () => {
        beforeEach(async () => {
          await addSpecialDay({ date: CHRISTMAS_2027, note: null, periods: OPEN_12_TO_16 });
          await removeSpecialDayOn(CHRISTMAS_2026);
        });

        it('lists it closed on Christmas Day 2026 again, then the 2027 change', async () => {
          expect(await specialDays()).toEqual([
            expect.objectContaining({ id: christmas.id, date: CHRISTMAS_2026, periods: [] }),
            expect.objectContaining({ date: CHRISTMAS_2027, periods: OPEN_12_TO_16 }),
          ]);
        });
      });
    });

    describe('when the Owner adds another repeating Special Day on Christmas Day 2028', () => {
      beforeEach(async () => {
        response = await addSpecialDay({ date: CHRISTMAS_2028, note: null, periods: [], repeatsEveryYear: true });
      });

      it('responds with 409 and the special_day_taken code', async () => {
        expect([response.status, await response.json()]).toEqual([409, { code: 'special_day_taken' }]);
      });
    });

    describe('when the Owner stops it repeating before its first date', () => {
      beforeEach(async () => {
        response = await app.request('PUT', specialDaysPath(`/${christmas.id}`), {
          as: OWNER,
          body: { date: CHRISTMAS_2026, note: 'Christmas Day', periods: [], repeatsEveryYear: false },
        });
      });

      it('responds with 200 and the one-off Special Day', async () => {
        expect([response.status, await response.json()]).toEqual([
          200,
          {
            id: christmas.id,
            date: CHRISTMAS_2026,
            note: 'Christmas Day',
            periods: [],
            departments: [],
            repeatsEveryYear: false,
            followsBankHoliday: null,
          },
        ]);
      });

      describe('when Christmas Day 2026 has passed', () => {
        beforeEach(() => {
          app.setClock(AFTER_CHRISTMAS_2026);
        });

        it('lists nothing', async () => {
          expect(await specialDays()).toEqual([]);
        });
      });
    });

    describe('when the Owner removes it before its first date', () => {
      beforeEach(async () => {
        await app.request('DELETE', specialDaysPath(`/${christmas.id}`), { as: OWNER });
      });

      it('deletes it', async () => {
        expect(await app.db.specialDay.count()).toBe(0);
      });
    });
  });

  describe('when the Owner opens Christmas Day 2026, then closes Christmas Day every year from 2027', () => {
    beforeEach(async () => {
      await addSpecialDay({ date: CHRISTMAS_2026, note: null, periods: OPEN_12_TO_16 });
      await addSpecialDay({ date: CHRISTMAS_2027, note: null, periods: [], repeatsEveryYear: true });
      await removeSpecialDayOn(CHRISTMAS_2026);
    });

    it('still starts the yearly one in 2027 once the 2026 one is removed', async () => {
      expect(await specialDays()).toEqual([expect.objectContaining({ date: CHRISTMAS_2027 })]);
    });
  });

  describe('when the Owner closes Christmas Day every year from 2028, then removes a change to 2026', () => {
    beforeEach(async () => {
      await addSpecialDay({ date: CHRISTMAS_2028, note: null, periods: [], repeatsEveryYear: true });
      await addSpecialDay({ date: CHRISTMAS_2026, note: null, periods: OPEN_12_TO_16 });
      await removeSpecialDayOn(CHRISTMAS_2026);
    });

    it('still starts the yearly one in 2028', async () => {
      expect(await specialDays()).toEqual([expect.objectContaining({ date: CHRISTMAS_2028 })]);
    });
  });

  describe('when the Owner closes 29 February every year from 2028', () => {
    beforeEach(async () => {
      await addSpecialDay({ date: '2028-02-29', note: null, periods: [], repeatsEveryYear: true });
      app.setClock('2028-03-01T12:00:00.000Z');
    });

    it('lists it on the next leap day, in 2032', async () => {
      expect(await specialDays()).toEqual([expect.objectContaining({ date: '2032-02-29' })]);
    });
  });
});
