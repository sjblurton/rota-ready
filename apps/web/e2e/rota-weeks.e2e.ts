import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import {
  addRole,
  addStaffMember,
  createVenue,
  goToWeek,
  logIn,
  signUpOwner,
  weekHeadingName,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';

let page: Page;
let owner: Owner;
let venueId: string;
let thisWeek: string;
let nextWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  const floorRoleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
  await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floorRoleId });
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  await page.getByRole('tab', { name: 'Rota' }).click();
  await page.waitForURL(/\/rota\/\d{4}-\d{2}-\d{2}$/);
  thisWeek = page.url().slice(-10);
  nextWeek = addDays(thisWeek, 7);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('when the Owner is on this Week', () => {
  test.beforeAll(async () => {
    await openWeek(thisWeek);
  });

  test('the Rota columns run Monday to Sunday', async () => {
    await expect(page.getByRole('table', { name: 'Rota' }).getByRole('columnheader')).toHaveText([
      'Staff Member',
      ...[0, 1, 2, 3, 4, 5, 6].map((day) => new RegExp(`^${formatLocalDate(addDays(thisWeek, day))}`)),
    ]);
  });

  test('there is no Today link', async () => {
    await expect(page.getByRole('link', { name: 'Today' })).toHaveCount(0);
  });

  test('Next Week moves to the next Week', async () => {
    await goToWeek(page, { link: 'Next Week', weekStart: nextWeek });
    await expect(page.getByRole('heading', { name: weekHeadingName(nextWeek) })).toBeVisible();
  });

  test('Previous Week moves back to this Week', async () => {
    await goToWeek(page, { link: 'Previous Week', weekStart: thisWeek });
    await expect(page.getByRole('heading', { name: weekHeadingName(thisWeek) })).toBeVisible();
  });
});

test.describe.serial('when the Owner is two Weeks ahead', () => {
  test.beforeAll(async () => {
    await openWeek(thisWeek);
    await goToWeek(page, { link: 'Next Week', weekStart: nextWeek });
    await goToWeek(page, { link: 'Next Week', weekStart: addDays(thisWeek, 14) });
  });

  test('the Week links fit on a phone', async () => {
    await resizeWindow(page, { width: 390, height: 844 });
    const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(pageWidth).toBeLessThanOrEqual(390);
  });

  test('Today returns to this Week on a computer', async () => {
    await resizeWindow(page, { width: 1280, height: 720 });
    await goToWeek(page, { link: 'Today', weekStart: thisWeek });
    await expect(page.getByRole('heading', { name: weekHeadingName(thisWeek) })).toBeVisible();
  });
});

test.describe.serial('when the Week address is not a Monday', () => {
  test.beforeAll(async () => {
    await page.goto(`/venues/${venueId}/rota/${addDays(thisWeek, 1)}`);
  });

  test('the page says it could not be found', async () => {
    await expect(page.getByRole('alert').getByRole('heading', { level: 2 })).toHaveText("We couldn't find this page");
  });

  test('Go to this Week opens this Week', async () => {
    await page.getByRole('link', { name: 'Go to this Week' }).click();
    await expect(page.getByRole('heading', { name: weekHeadingName(thisWeek) })).toBeVisible();
  });
});

test.describe.serial('when the Owner leaves a later Week for Settings', () => {
  test.beforeAll(async () => {
    await openWeek(thisWeek);
    await goToWeek(page, { link: 'Next Week', weekStart: nextWeek });
  });

  test('the Settings tab opens Settings', async () => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(page.getByRole('tab', { name: 'Settings' })).toHaveAttribute('aria-selected', 'true');
  });

  test('the Rota tab returns to that Week', async () => {
    await page.getByRole('tab', { name: 'Rota' }).click();
    await expect(page.getByRole('heading', { name: weekHeadingName(nextWeek) })).toBeVisible();
  });
});

test.describe.serial('when the Owner leaves a later Week for Help', () => {
  let laterWeek: string;

  test.beforeAll(async () => {
    laterWeek = addDays(thisWeek, 14);
    await openWeek(laterWeek);
  });

  test('Help opens Getting started', async () => {
    await page.getByRole('banner').getByRole('link', { name: 'Help' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Getting started');
  });

  test('Back to your Venue returns to that Week', async () => {
    await page.getByRole('link', { name: 'Back to your Venue' }).click();
    await expect(page.getByRole('heading', { name: weekHeadingName(laterWeek) })).toBeVisible();
  });

  test('the Settings tab then opens Settings', async () => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(page.getByRole('tab', { name: 'Settings' })).toHaveAttribute('aria-selected', 'true');
  });

  test('the Rota tab still returns to that Week', async () => {
    await page.getByRole('tab', { name: 'Rota' }).click();
    await expect(page.getByRole('heading', { name: weekHeadingName(laterWeek) })).toBeVisible();
  });
});

test.describe.serial('when the Owner logs out on a later Week', () => {
  test.beforeAll(async () => {
    await openWeek(nextWeek);
  });

  test('Log out shows Log in', async () => {
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  });

  test('logging in again opens this Week', async () => {
    await logIn(page, owner, venueName);
    await expect(page.getByRole('heading', { name: weekHeadingName(thisWeek) })).toBeVisible();
  });
});

test.describe.serial('when another Owner logs in after a later Week was viewed', () => {
  let otherOwner: Owner;

  test.beforeAll(async ({ baseURL }) => {
    otherOwner = await signUpOwner(baseURL);
    await createVenue(otherOwner, { name: 'The Swan', timeZone });
    await openWeek(nextWeek);
  });

  test.afterAll(async () => {
    await otherOwner.api.dispose();
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
    await logIn(page, owner, venueName);
  });

  test('Log out shows Log in', async () => {
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  });

  test('logging in as them opens their Venue', async () => {
    await logIn(page, otherOwner, 'The Swan');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The Swan');
  });

  test('their Rota tab opens this Week', async () => {
    await page.getByRole('tab', { name: 'Rota' }).click();
    await expect(page.getByRole('heading', { name: weekHeadingName(thisWeek) })).toBeVisible();
  });
});

async function openWeek(weekStart: string) {
  await page.goto(`/venues/${venueId}/rota/${weekStart}`);
  await expect(page.getByRole('heading', { name: weekHeadingName(weekStart) })).toBeVisible();
}
