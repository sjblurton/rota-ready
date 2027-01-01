import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn } from '../journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from '../seed';
import { expectFitsAtEverySize, expectHeaderRows, headerRows } from './larger-text';
import { openPath } from './open-page';

const venueName = 'The Old Coach House';
const timeZone = 'Europe/London';
let context: BrowserContext;
let page: Page;
let owner: Owner;
let venueId: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  const chef = await addRole(owner, { venueId, name: 'Chef' });
  const ana = await addStaffMember(owner, venueId, { name: 'Ana Ash', roleId: chef.id });
  context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  });
  page = await openPageIn(context);
  await logIn(page, owner, venueName);
  await addShift(
    owner,
    { id: venueId, timeZone },
    { staffMemberId: ana.id, date: await thisWeekShownTo(page, venueId), startTime: '09:00', endTime: '13:00' },
  );
});

test.afterAll(async () => {
  await context.close();
  await owner.api.dispose();
});

test.describe.serial('when someone logged in opens Privacy', () => {
  test.beforeAll(async () => {
    await openPath(page, '/privacy');
    await expect(page.getByRole('link', { name: 'Back to your Venue' })).toBeVisible();
  });

  test('the public header takes one row for someone logged in', async () => {
    await expectHeaderRows(
      page,
      headerRows.map((size) => ({ ...size, rows: 1 })),
    );
  });

  test('the public header fits for someone logged in', async ({ browserName }, testInfo) => {
    await expectFitsAtEverySize(page, { browserName, testInfo });
  });
});

test.describe.serial('when the Owner is on the Rota', () => {
  test.beforeAll(async () => {
    await page.goto(`/venues/${venueId}/rota`);
  });

  test('a Staff Member’s Weekends fit', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: /^Ana Ash/ }).click();
    const panel = page.getByRole('dialog', { name: 'Ana Ash' });
    await expect(panel.getByRole('columnheader', { name: 'Sunday' })).toBeVisible();
    await expectFitsAtEverySize(page, { browserName, testInfo });
  });
});
