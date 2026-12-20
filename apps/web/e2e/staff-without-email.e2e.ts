import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, openPageIn, screenshotStep, phoneOptions } from './journey-page';
import { required } from './required';
import { addRole, addShift, createVenue, logIn, signUpOwner, thisWeekShownTo, type Owner } from './seed';

const venueName = 'The Rose & Crown';
const rotaWeekUrl = /\/rota\/\d{4}-\d{2}-\d{2}$/;

test.describe.serial('A Staff Member without an email address', () => {
  let page: Page;
  let owner: Owner;
  let venue: { id: string; timeZone: string };
  let shiftWeek: string;
  let staffLink: string;

  function addForm() {
    return page.locator('form').filter({ has: page.getByRole('button', { name: 'Add staff member' }) });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    shiftWeek = addDays(await thisWeekShownTo(page, venue.id), 14);
    await addRole(owner, { venueId: venue.id, name: 'Floor' });
    await page.goto(`/venues/${venue.id}`);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('adds a Staff Member with only a name and a Role', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await addForm().getByLabel('Name').fill('Kit Quiet');
    await addForm().getByRole('combobox', { name: 'Role', exact: true }).click();
    await page.getByRole('option', { name: 'Floor', exact: true }).click();
    await addForm().getByRole('button', { name: 'Add staff member' }).click();
    const row = page.getByRole('table', { name: 'Staff' }).getByRole('row', { name: /Kit Quiet/ });
    await expect(row).toBeVisible();
    await expect(row.getByRole('button', { name: "Kit Quiet, edit Kit Quiet's details" })).toHaveText('Kit Quiet');
  });

  test('gives them a Shift and Publishes the Week', async () => {
    const staffMember = await owner.api.get(`/api/venues/${venue.id}/staff-members`);
    const [maybeKit] = (await staffMember.json()) as { id: string }[];
    const kit = required(maybeKit, 'Kit Quiet was not added');
    await addShift(owner, venue, { staffMemberId: kit.id, date: shiftWeek, startTime: '09:00', endTime: '17:00' });
    await page.getByRole('tab', { name: 'Rota' }).click();
    await page.waitForURL(rotaWeekUrl);
    await page.getByRole('link', { name: 'Next Week' }).click();
    const weekBeforeShift = addDays(shiftWeek, -7);
    await expect(
      page.getByRole('heading', { name: `Week of ${formatLocalDate(weekBeforeShift, { withYear: true })}` }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(
      page.getByRole('heading', { name: `Week of ${formatLocalDate(shiftWeek, { withYear: true })}` }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByRole('alertdialog').getByRole('list', { name: 'Staff Members to notify' })).toContainText(
      'Kit Quiet',
    );
  });

  test('copies their link, which opens their Shifts', async ({ browser }) => {
    await page.getByRole('alertdialog').getByRole('button', { name: "Copy Kit Quiet's Staff Link" }).click();
    staffLink = await page.evaluate(() => navigator.clipboard.readText());
    const linkWindow = await browser.newContext(phoneOptions(browser));
    const linkPage = await openPageIn(linkWindow);
    await linkPage.goto(staffLink);
    await expect(linkPage.getByRole('heading', { level: 1 })).toHaveText('Hi Kit');
    await expect(linkPage.getByRole('region', { name: 'Your upcoming Shifts' }).getByRole('listitem')).toContainText([
      '09:00–17:00',
    ]);
    await linkWindow.close();
  });
});
