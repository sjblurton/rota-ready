import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { openJourneyPage, openPageIn, screenshotStep, phoneOptions } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';

let page: Page;
let owner: Owner;
let venueId: string;
let floorRoleId: string;
let shiftWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  floorRoleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  shiftWeek = addDays(await thisWeekShownTo(page, venueId), 14);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('when the Owner adds a Staff Member who has no email address', () => {
  test.beforeAll(async () => {
    await page.goto(`/venues/${venueId}`);
  });

  test('the Staff tab offers to add one', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByRole('button', { name: 'Add staff member' })).toBeVisible();
  });

  test('adding someone with no email address puts them on the list', async () => {
    const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Add staff member' }) });
    await form.getByLabel('Name').fill('Kit Quiet');
    await form.getByRole('combobox', { name: 'Role', exact: true }).click();
    await page.getByRole('option', { name: 'Floor', exact: true }).click();
    await form.getByRole('button', { name: 'Add staff member' }).click();
    await expect(page.getByRole('table', { name: 'Staff' }).getByRole('row', { name: /Kit Quiet/ })).toBeVisible();
  });

  test('the list shows them by name', async () => {
    await expect(
      page.getByRole('table', { name: 'Staff' }).getByRole('button', { name: "Kit Quiet, edit Kit Quiet's details" }),
    ).toHaveText('Kit Quiet');
  });
});

test.describe.serial('when the Owner Publishes a Week with a Shift for a Staff Member without an email address', () => {
  let staffLink: string;
  let phone: BrowserContext;
  let staffPage: Page;

  test.beforeAll(async () => {
    const pat = await addStaffMember(owner, venueId, { name: 'Pat Silent', roleId: floorRoleId });
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: pat.id, date: shiftWeek, startTime: '09:00', endTime: '17:00' },
    );
    await page.goto(`/venues/${venueId}/rota/${shiftWeek}`);
  });

  test.afterAll(async () => {
    await phone.close();
  });

  test('Publish asks the Owner to confirm', async () => {
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
  });

  test('confirming asks the Owner to send them their Staff Link themselves', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByRole('alertdialog').getByRole('list', { name: 'Send these yourself' })).toContainText(
      'Pat Silent',
    );
  });

  test('copying their Staff Link puts it on the clipboard', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: "Copy Pat Silent's Staff Link" }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('/s/');
    staffLink = await page.evaluate(() => navigator.clipboard.readText());
  });

  test('the copied link opens on a phone', async ({ browser }) => {
    phone = await browser.newContext(phoneOptions(browser));
    staffPage = await openPageIn(phone);
    await staffPage.goto(staffLink);
    await expect(staffPage.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('their page greets them by their first name', async () => {
    await expect(staffPage.getByRole('heading', { level: 1 })).toHaveText('Hi Pat');
  });

  test('their page shows their Shift', async () => {
    await expect(staffPage.getByRole('region', { name: 'Your upcoming Shifts' }).getByRole('listitem')).toContainText([
      '09:00–17:00',
    ]);
  });
});
