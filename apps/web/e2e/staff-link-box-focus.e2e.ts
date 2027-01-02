import { expect, test, type Browser, type Page } from '@playwright/test';
import { addDays, apiErrorCode } from '@rota-ready/shared';
import { openJourneyPage, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  signUpOwner,
  staffLinkOf,
  staffMemberNamed,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Red Lion';

let owner: Owner;
let venueId: string;
let roleId: string;
let week: string;
let page: Page;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
  venueId = venue.id;
  roleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
  const ownersPage = await openJourneyPage(browser);
  await logIn(ownersPage, owner, venueName);
  week = addDays(await thisWeekShownTo(ownersPage, venueId), 14);
  await ownersPage.close();
  for (const name of ['Lea Fox', 'Ola Dunn', 'Rui Costa']) {
    const { id } = await addStaffMember(owner, venueId, { name, roleId });
    await addShift(owner, venue, {
      staffMemberId: id,
      date: addDays(week, 2),
      startTime: '12:00',
      endTime: '17:00',
    });
  }
  await publishWeek(owner, { venueId, weekStart: week });
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await owner.api.dispose();
});

test.describe.serial('when a cover request is sent from the Reason box by keyboard', () => {
  test.beforeAll(async ({ browser }) => {
    await openBox(browser, 'Lea Fox');
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('Enter closes the box', async () => {
    await page.getByLabel('Reason (optional)').press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('keyboard focus stays on the card', async () => {
    await afterTheBoxHandsFocusBack();
    await expect(page.getByRole('button', { name: /^I can work it/ })).toBeFocused();
  });
});

test.describe.serial('when the Shift has started by the time the request is sent', () => {
  test.beforeAll(async ({ browser }) => {
    await openBox(browser, 'Ola Dunn');
    await page.route(/\/cover-request$/, (route) =>
      route.fulfill({ status: 409, json: { code: apiErrorCode.shift_started } }),
    );
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('Enter closes the box', async () => {
    await page.getByLabel('Reason (optional)').press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('keyboard focus goes to the card', async () => {
    await afterTheBoxHandsFocusBack();
    await expect(page.getByRole('listitem').filter({ hasText: 'This Shift has started.' })).toBeFocused();
  });
});

test.describe.serial('when the box is closed with nothing sent', () => {
  test.beforeAll(async ({ browser }) => {
    await openBox(browser, 'Rui Costa');
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('Cancel closes the box', async () => {
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).press('Enter');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('keyboard focus goes back to Ask for cover', async () => {
    await afterTheBoxHandsFocusBack();
    await expect(page.getByRole('button', { name: /^Ask for cover for your Shift/ })).toBeFocused();
  });
});

async function openBox(browser: Browser, name: string) {
  const { id: staffMemberId } = await staffMemberNamed(owner, { venueId, name });
  page = await openJourneyPage(browser);
  await page.goto(await staffLinkOf(owner, { venueId, staffMemberId }));
  await page.getByRole('button', { name: /^Ask for cover for your Shift/ }).press('Enter');
}

async function afterTheBoxHandsFocusBack() {
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 0)));
}
