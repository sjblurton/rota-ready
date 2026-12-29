import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, phoneOptions, screenshotStep } from './journey-page';
import { addRole, addShift, addStaffMember, createVenue, logIn, signUpOwner, thisWeekShownTo } from './seed';

const venueName = 'The Plough';
const timeZone = 'Europe/London';
const computer = { width: 1280, height: 800 };
const MONDAY = 0;
const TUESDAY = 1;
const WEDNESDAY = 2;

test.describe.serial('Where focus goes after a Shift is deleted', () => {
  let page: Page;
  let week: string;
  let rotaPath: string;

  function dayOf(offset: number) {
    return formatLocalDate(addDays(week, offset));
  }

  function shiftOf(name: string, offset: number) {
    return page.getByRole('button', { name: new RegExp(`^Edit ${name}'s Shift on ${dayOf(offset)}`) });
  }

  function addButtonOf(name: string, offset: number) {
    return page.getByRole('button', { name: `Add Shift for ${name}, ${dayOf(offset)}` });
  }

  async function deleteTheOpenShift() {
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Delete Shift' }).press('Enter');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).press('Enter');
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeHidden();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    const owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
    const ana = await addStaffMember(owner, venue.id, { name: 'Ana Ash', roleId: chef.id, email: 'ana@example.com' });
    const bo = await addStaffMember(owner, venue.id, { name: 'Bo Birch', roleId: chef.id, email: 'bo@example.com' });
    page = await openJourneyPage(browser, { viewport: computer });
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venue.id), 7);
    rotaPath = `/venues/${venue.id}/rota/${week}`;
    const shifts = [
      { staffMemberId: ana.id, offset: MONDAY, startTime: '09:00', endTime: '17:00' },
      { staffMemberId: ana.id, offset: TUESDAY, startTime: '09:00', endTime: '12:00' },
      { staffMemberId: ana.id, offset: TUESDAY, startTime: '17:00', endTime: '22:00' },
      { staffMemberId: ana.id, offset: WEDNESDAY, startTime: '09:00', endTime: '17:00' },
      { staffMemberId: bo.id, offset: MONDAY, startTime: '12:00', endTime: '16:00' },
    ];
    for (const { offset, ...shift } of shifts) {
      await addShift(owner, venue, { ...shift, date: addDays(week, offset) });
    }
    await page.goto(rotaPath);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test.describe('when the Owner deletes the only Shift of a day', () => {
    test.beforeAll(async () => {
      await shiftOf('Ana Ash', MONDAY).press('Enter');
      await deleteTheOpenShift();
    });

    test("puts focus on that day's Add Shift button", async () => {
      await expect(addButtonOf('Ana Ash', MONDAY)).toBeFocused();
    });
  });

  test.describe('when the Owner deletes one of two Shifts on a day', () => {
    test.beforeAll(async () => {
      await shiftOf('Ana Ash', TUESDAY).first().press('Enter');
      await deleteTheOpenShift();
    });

    test('puts focus on the Shift left on that day', async () => {
      await expect(shiftOf('Ana Ash', TUESDAY)).toBeFocused();
    });
  });

  test.describe("when the Owner deletes a Shift from the Staff Member's panel", () => {
    test.beforeAll(async () => {
      await page.getByRole('button', { name: /^Ana Ash/ }).press('Enter');
      await page
        .getByRole('dialog')
        .getByRole('button', { name: new RegExp(`^Edit Ana Ash's Shift on ${dayOf(WEDNESDAY)}`) })
        .press('Enter');
      await deleteTheOpenShift();
    });

    test.afterAll(async () => {
      await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    });

    test("puts focus on the panel's This Week heading", async () => {
      await expect(page.getByRole('dialog').getByRole('heading', { name: 'This Week' })).toBeFocused();
    });
  });

  test.describe('when the Owner deletes a Shift on a phone', () => {
    let computerPage: Page;

    test.beforeAll(async ({ browser, baseURL }) => {
      computerPage = page;
      const phone = await browser.newContext({
        ...phoneOptions(browser),
        ...(baseURL && { baseURL }),
        storageState: await computerPage.context().storageState(),
      });
      page = await phone.newPage();
      await page.goto(rotaPath);
      await shiftOf('Bo Birch', MONDAY).click();
      await deleteTheOpenShift();
    });

    test.afterAll(async () => {
      await page.context().close();
      page = computerPage;
    });

    test("puts focus on that day's Add Shift button", async () => {
      await expect(addButtonOf('Bo Birch', MONDAY)).toBeFocused();
    });
  });
});
