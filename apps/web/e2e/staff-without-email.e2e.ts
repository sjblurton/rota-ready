import { expect, test, type Page } from '@playwright/test';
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

  test('a name and a Role are enough to list them by name', async () => {
    const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Add staff member' }) });
    await form.getByLabel('Name').fill('Kit Quiet');
    await form.getByRole('combobox', { name: 'Role', exact: true }).click();
    await page.getByRole('option', { name: 'Floor', exact: true }).click();
    await form.getByRole('button', { name: 'Add staff member' }).click();
    const row = page.getByRole('table', { name: 'Staff' }).getByRole('row', { name: /Kit Quiet/ });
    await expect(row).toBeVisible();
    await expect(row.getByRole('button', { name: "Kit Quiet, edit Kit Quiet's details" })).toHaveText('Kit Quiet');
  });
});

test.describe.serial('when the Owner Publishes a Week with a Shift for a Staff Member without an email address', () => {
  test.beforeAll(async () => {
    const pat = await addStaffMember(owner, venueId, { name: 'Pat Silent', roleId: floorRoleId });
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: pat.id, date: shiftWeek, startTime: '09:00', endTime: '17:00' },
    );
    await page.goto(`/venues/${venueId}/rota/${shiftWeek}`);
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

  test('the link the Owner copies greets them on their phone and shows their Shift', async ({ browser }) => {
    await page.getByRole('alertdialog').getByRole('button', { name: "Copy Pat Silent's Staff Link" }).click();
    const staffLink = await page.evaluate(() => navigator.clipboard.readText());
    const phone = await browser.newContext(phoneOptions(browser));
    const staffPage = await openPageIn(phone);
    await staffPage.goto(staffLink);
    await expect(staffPage.getByRole('heading', { level: 1 })).toHaveText('Hi Pat');
    await expect(staffPage.getByRole('region', { name: 'Your upcoming Shifts' }).getByRole('listitem')).toContainText([
      '09:00–17:00',
    ]);
    await phone.close();
  });
});
