import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, phoneOptions, screenshotStep, waitForAnimations } from './journey-page';
import { resizeWindow } from './resize-window';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  setOpeningHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Wren';
const staffName = 'Jo Bloggs';
const timeZone = 'Europe/London';

const screens = [
  { name: 'a 320 px phone', isPhone: true, size: { width: 320, height: 640 } },
  { name: 'a 390 px phone', isPhone: true, size: { width: 390, height: 700 } },
  { name: 'a short computer window', isPhone: false, size: { width: 1280, height: 600 } },
];

for (const { name, isPhone, size } of screens) {
  test.describe.serial(`when Add a Shift for two days is scrolled to its end on ${name}`, () => {
    let page: Page;
    let owner: Owner;
    let placeBefore: unknown;

    const form = () => page.getByRole('dialog', { name: 'Add a Shift' });
    const untilClose = () => form().getByRole('checkbox', { name: 'Until close' });

    test.beforeAll(async ({ browser, baseURL }) => {
      page = await openJourneyPage(browser, isPhone ? phoneOptions(browser) : undefined);
      let week: string;
      ({ owner, week } = await openRota(page, baseURL));
      await resizeWindow(page, size);
      await page
        .getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}`) })
        .first()
        .click();
      await form().getByLabel('Start hour').selectOption('17');
      await untilClose().click();
      const secondDay = new RegExp(`^${formatLocalDate(addDays(week, 2))}`);
      await form().getByRole('button', { name: secondDay }).click();
      await scrollToEnd(form().getByLabel('Notes (optional)'));
      placeBefore = await untilClose().boundingBox();
    });

    test.afterEach(async ({ browserName }, testInfo) => {
      await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    });

    test.afterAll(async () => {
      await page.close();
      await owner.api.dispose();
    });

    test('leaves the tick box there when Until close is unticked', async () => {
      await untilClose().click();
      await expect(untilClose()).not.toBeChecked();
      expect(await untilClose().boundingBox()).toEqual(placeBefore);
    });
  });

  test.describe.serial(`when a second day is chosen for an Until close Shift on ${name}`, () => {
    let page: Page;
    let owner: Owner;
    let secondDay: string;
    let placeBefore: unknown;

    const form = () => page.getByRole('dialog', { name: 'Add a Shift' });
    const dayButton = () => form().getByRole('button', { name: new RegExp(`^${secondDay}`) });

    test.beforeAll(async ({ browser, baseURL }) => {
      page = await openJourneyPage(browser, isPhone ? phoneOptions(browser) : undefined);
      let week: string;
      ({ owner, week } = await openRota(page, baseURL));
      secondDay = formatLocalDate(addDays(week, 2));
      await resizeWindow(page, size);
      await page
        .getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}`) })
        .first()
        .click();
      await form().getByLabel('Start hour').selectOption('17');
      await form().getByRole('checkbox', { name: 'Until close' }).click();
      await dayButton().scrollIntoViewIfNeeded();
      await waitForAnimations(form());
      placeBefore = await dayButton().boundingBox();
    });

    test.afterEach(async ({ browserName }, testInfo) => {
      await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    });

    test.afterAll(async () => {
      await page.close();
      await owner.api.dispose();
    });

    test('leaves the day where it was pressed', async () => {
      await dayButton().click();
      await expect(dayButton()).toHaveAttribute('aria-pressed', 'true');
      expect(await dayButton().boundingBox()).toEqual(placeBefore);
    });
  });

  test.describe.serial(`when Edit Shift is scrolled to its end on ${name}`, () => {
    let page: Page;
    let owner: Owner;
    let placeBefore: unknown;

    const form = () => page.getByRole('dialog', { name: 'Edit Shift' });
    const untilClose = () => form().getByRole('checkbox', { name: 'Until close' });

    test.beforeAll(async ({ browser, baseURL }) => {
      page = await openJourneyPage(browser, isPhone ? phoneOptions(browser) : undefined);
      ({ owner } = await openRota(page, baseURL));
      await resizeWindow(page, size);
      await page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift`) }).click();
      await untilClose().click();
      await scrollToEnd(form().getByLabel('Notes (optional)'));
      placeBefore = await untilClose().boundingBox();
    });

    test.afterEach(async ({ browserName }, testInfo) => {
      await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    });

    test.afterAll(async () => {
      await page.close();
      await owner.api.dispose();
    });

    test('leaves the tick box there when Until close is unticked', async () => {
      await untilClose().click();
      await expect(untilClose()).not.toBeChecked();
      expect(await untilClose().boundingBox()).toEqual(placeBefore);
    });
  });
}

async function openRota(page: Page, baseURL: string | undefined) {
  const owner = await signUpOwner(baseURL);
  const venue = await createVenue(owner, { name: venueName, timeZone });
  const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
  const jo = await addStaffMember(owner, venue.id, { name: staffName, roleId: chef.id });
  await setOpeningHours(owner, venue.id, {
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    periods: [{ opensAt: '12:00', closesAt: '23:00' }],
  });
  await logIn(page, owner, venueName);
  const week = addDays(await thisWeekShownTo(page, venue.id), 7);
  const times = { staffMemberId: jo.id, date: week, startTime: '12:00', endTime: '16:00' };
  await addShift(owner, { id: venue.id, timeZone }, times);
  await page.goto(`/venues/${venue.id}/rota/${week}`);
  return { owner, week };
}

async function scrollToEnd(inside: Locator) {
  await waitForAnimations(inside.page().getByRole('dialog'));
  await inside.evaluate((element) => {
    let scroller = element.parentElement;
    while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) {
      scroller = scroller.parentElement;
    }
    scroller?.scrollTo({ top: scroller.scrollHeight });
  });
}
