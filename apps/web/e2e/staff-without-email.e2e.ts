import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { openJourneyPage, openPageIn, screenshotStep, phoneOptions } from './journey-page';
import { required } from './required';
import { addRole, addShift, createVenue, goToWeek, logIn, signUpOwner, thisWeekShownTo, type Owner } from './seed';

const venueName = 'The Rose & Crown';
const rotaWeekUrl = /\/rota\/\d{4}-\d{2}-\d{2}$/;

test.describe.serial('A Staff Member without an email address', () => {
  let page: Page;
  let owner: Owner;
  let venue: { id: string; timeZone: string };
  let shiftWeek: string;

  function addForm() {
    return page.locator('form').filter({ has: page.getByRole('button', { name: 'Add staff member' }) });
  }

  function kitsRow() {
    return page.getByRole('table', { name: 'Staff' }).getByRole('row', { name: /Kit Quiet/ });
  }

  function publishDialog() {
    return page.getByRole('alertdialog');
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

  test.describe('when the Owner adds them with only a name and a Role', () => {
    test.beforeAll(async () => {
      await page.getByRole('tab', { name: 'Staff' }).click();
      await addForm().getByLabel('Name').fill('Kit Quiet');
      await addForm().getByRole('combobox', { name: 'Role', exact: true }).click();
      await page.getByRole('option', { name: 'Floor', exact: true }).click();
      await addForm().getByRole('button', { name: 'Add staff member' }).click();
    });

    test('lists them by name on the Staff tab', async () => {
      await expect(kitsRow()).toBeVisible();
      await expect(kitsRow().getByRole('button', { name: "Kit Quiet, edit Kit Quiet's details" })).toHaveText(
        'Kit Quiet',
      );
    });

    test.describe('when the Owner Publishes a Week with a Shift for them', () => {
      test.beforeAll(async () => {
        await expect(kitsRow()).toBeVisible();
        const staffMembers = await owner.api.get(`/api/venues/${venue.id}/staff-members`);
        const [maybeKit] = (await staffMembers.json()) as { id: string }[];
        const kit = required(maybeKit, 'Kit Quiet was not added');
        await addShift(owner, venue, {
          staffMemberId: kit.id,
          date: shiftWeek,
          startTime: '09:00',
          endTime: '17:00',
        });
        await page.getByRole('tab', { name: 'Rota' }).click();
        await page.waitForURL(rotaWeekUrl);
        await goToWeek(page, { link: 'Next Week', weekStart: addDays(shiftWeek, -7) });
        await goToWeek(page, { link: 'Next Week', weekStart: shiftWeek });
        await page.getByRole('button', { name: 'Publish' }).click();
        await publishDialog().getByRole('button', { name: 'Publish' }).click();
      });

      test('asks the Owner to send them their Staff Link themselves', async () => {
        await expect(publishDialog().getByRole('list', { name: 'Send these yourself' })).toContainText('Kit Quiet');
      });

      test.describe('when they open the link the Owner copies for them, on their phone', () => {
        let phone: BrowserContext;
        let staffPage: Page;

        test.beforeAll(async ({ browser }) => {
          await publishDialog().getByRole('button', { name: "Copy Kit Quiet's Staff Link" }).click();
          const staffLink = await page.evaluate(() => navigator.clipboard.readText());
          phone = await browser.newContext(phoneOptions(browser));
          staffPage = await openPageIn(phone);
          await staffPage.goto(staffLink);
        });

        test.afterAll(async () => {
          await phone.close();
        });

        test('greets them by their first name', async () => {
          await expect(staffPage.getByRole('heading', { level: 1 })).toHaveText('Hi Kit');
        });

        test('shows them their Shift', async () => {
          await expect(
            staffPage.getByRole('region', { name: 'Your upcoming Shifts' }).getByRole('listitem'),
          ).toContainText(['09:00–17:00']);
        });
      });
    });
  });
});
