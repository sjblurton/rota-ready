import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addStaffMember,
  addUnavailableDate,
  addUnavailableEveryWeek,
  createVenue,
  logIn,
  signUpOwner,
  type Owner,
} from './seed';

const venueName = 'The Anchor';
const phone360 = { width: 360, height: 740 };
const longNote = 'Family holiday in Spain, back on the late flight, so really cannot do the next morning either';
const unbrokenNote = 'Bookingreference'.repeat(6);

test.describe.serial('Unavailable lists on a phone', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;

  function form(title: string) {
    return page.getByRole('dialog', { name: title, exact: true });
  }

  function datesList() {
    return form('On dates').getByRole('list', { name: /Unavailable dates/ });
  }

  async function open(row: string) {
    await form('Unavailable')
      .getByRole('button', { name: new RegExp(`^${row}`) })
      .click();
    await expect(form(row)).toBeVisible();
  }

  async function goBack(title: string) {
    await form(title).getByRole('button', { name: 'Back' }).click();
    await expect(form(title)).toBeHidden();
  }

  async function openUnavailableOf(name: string) {
    await page
      .getByRole('list', { name: 'Staff' })
      .getByRole('button', { name: new RegExp(name) })
      .click();
    await page
      .getByRole('dialog', { name })
      .getByRole('button', { name: /^Unavailable/ })
      .click();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    await addStaffMember(owner, venueId, { name: 'Ana Ash', roleId: chef.id });
    const bo = await addStaffMember(owner, venueId, { name: 'Bo Birch', roleId: chef.id });
    const ref = { venueId, staffMemberId: bo.id };
    for (const dates of [
      { firstDate: '2099-01-05', lastDate: '2099-01-16', note: longNote },
      { firstDate: '2099-02-02', lastDate: '2099-02-02', note: unbrokenNote },
      { firstDate: '2099-03-02', lastDate: '2099-03-02' },
    ]) {
      await addUnavailableDate(owner, { ...ref, dates });
    }
    await addUnavailableEveryWeek(owner, {
      ...ref,
      entry: { days: 'monday_to_friday', time: 'before', endsAt: '12:00' },
    });
    context = await browser.newContext({ viewport: phone360, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page).toHaveURL(/\/staff$/);
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('says None when there is nothing on either list', async ({ browserName }, testInfo) => {
    await openUnavailableOf('Ana Ash');
    for (const row of ['On dates', 'Every week']) {
      await open(row);
      await expect(form(row).getByText('None', { exact: true })).toBeVisible();
      await screenshotStep(page, { browserName, testInfo });
      await goBack(row);
    }
    await goBack('Unavailable');
    await goBack('Ana Ash');
  });

  test('shows dates as rows the width of the screen, with long notes in full', async ({ browserName }, testInfo) => {
    await openUnavailableOf('Bo Birch');
    await open('On dates');
    const rows = datesList().getByRole('listitem');
    await expect(rows).toHaveCount(3);
    await expect(rows.first()).toContainText(longNote);
    const allRows = await rows.all();
    for (const row of allRows) {
      expect(await row.boundingBox()).toMatchObject({ x: 0, width: phone360.width });
      expect(await row.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
    }
    await screenshotStep(page, { browserName, testInfo });
    await screenshotCloseUp(form('On dates'), { name: 'on-dates', browserName, testInfo });
  });

  test('moves focus to a neighbouring row after removing one, then to Add dates', async () => {
    const removes = datesList().getByRole('button', { name: /^Remove/ });
    await removes.nth(1).click();
    await expect(removes).toHaveCount(2);
    await expect(removes.nth(1)).toBeFocused();
    await removes.nth(1).click();
    await expect(removes).toHaveCount(1);
    await expect(removes.first()).toBeFocused();
    await removes.first().click();
    await expect(datesList()).toHaveCount(0);
    await expect(form('On dates').getByRole('button', { name: 'Add dates' })).toBeFocused();
    await goBack('On dates');
  });

  test('shows a part of a day every week as a row, and focuses Add once it is removed', async ({
    browserName,
  }, testInfo) => {
    await open('Every week');
    const row = form('Every week').getByRole('listitem');
    await expect(row).toContainText('Mon–Fri before 12:00');
    expect(await row.boundingBox()).toMatchObject({ x: 0, width: phone360.width });
    await screenshotStep(page, { browserName, testInfo });
    await screenshotCloseUp(form('Every week'), { name: 'every-week', browserName, testInfo });
    await row.getByRole('button', { name: /^Remove/ }).click();
    await expect(row).toHaveCount(0);
    await expect(form('Every week').getByRole('button', { name: 'Add every week' })).toBeFocused();
  });
});
