import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, screenshotStep } from './journey-page';
import {
  addRole,
  addStaffMember,
  createVenue,
  logIn,
  setCloseDownTime,
  setOpeningHours,
  signUpOwner,
  staffLinkOf,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const MONDAY = 1;

test.describe.serial('Until Close Shifts', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let plannedWeek: string;
  let samsLink: string;
  let staffLinkWindow: BrowserContext;
  let staffLinkPage: Page;
  let pageInView: Page;

  function rotaCell(staffMemberName: string, day: string) {
    return page
      .getByRole('table', { name: 'Rota' })
      .getByRole('row', { name: staffMemberName })
      .getByRole('cell')
      .nth(1 + (new Date(day).getTime() - new Date(plannedWeek).getTime()) / 86_400_000);
  }

  function addShiftForm() {
    return page.locator('form').filter({ has: page.getByRole('button', { name: 'Add Shift' }) });
  }

  function dialog() {
    return page.getByRole('dialog');
  }

  function editShiftButton(times: string) {
    return page.getByRole('button', {
      name: `Edit Sam Jones's Shift on ${formatLocalDate(plannedWeek)}, ${times}`,
    });
  }

  function samsShiftOnStaffLink() {
    return staffLinkPage
      .getByRole('list', { name: 'Your upcoming Shifts' })
      .getByRole('listitem')
      .filter({ hasText: formatLocalDate(plannedWeek) });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    const bar = await addRole(owner, venueId, 'Bar');
    const sam = await addStaffMember(owner, venueId, {
      name: 'Sam Jones',
      roleId: bar.id,
      email: 'sam@example.com',
    });
    samsLink = await staffLinkOf(owner, venueId, sam.id);
    await setOpeningHours(owner, venueId, {
      weekdays: [MONDAY],
      periods: [
        { opensAt: '12:00', closesAt: '15:00' },
        { opensAt: '18:00', closesAt: '23:00' },
      ],
    });
    await setCloseDownTime(owner, venueId, 30);
    page = await openJourneyPage(browser);
    pageInView = page;
    await logIn(page, owner, venueName);
  });

  test.afterAll(async () => {
    await staffLinkWindow?.close();
    await page.close();
    await owner.api.dispose();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(pageInView, browserName, testInfo);
  });

  test('shows when an Until Close Shift will end before it is added', async () => {
    plannedWeek = addDays(await thisWeekShownTo(page, venueId), 14);
    await page.goto(`/venues/${venueId}/rota/${plannedWeek}`);
    const form = addShiftForm();
    await form.getByLabel('Staff Member').selectOption({ label: 'Sam Jones' });
    await form.getByLabel('Start').selectOption('17:00');
    await form.getByRole('checkbox', { name: 'Until close' }).click();
    await expect(form.getByLabel('End')).toHaveCount(0);
    await expect(form).toContainText("Ends at 23:30: close plus 30 minutes' Close-down Time.");
  });

  test('adds it and shows it in the grid as 17:00–close', async () => {
    await addShiftForm().getByRole('button', { name: 'Add Shift' }).click();
    await expect(rotaCell('Sam Jones', plannedWeek)).toHaveText('17:00–close');
  });

  test("refuses an Until Close Shift that starts after the day's last period", async () => {
    const form = addShiftForm();
    await form.getByLabel('Day').selectOption({ label: formatLocalDate(addDays(plannedWeek, 1)) });
    await form.getByRole('button', { name: 'Add Shift' }).click();
    await expect(form.getByRole('checkbox', { name: 'Until close' })).toHaveAccessibleDescription(
      "The Venue has no opening period ending after this start, so there's no close to end at. Choose an end time instead.",
    );
    await expect(rotaCell('Sam Jones', addDays(plannedWeek, 1))).toHaveText('');
  });

  test('opens the Shift with Until close ticked', async () => {
    await editShiftButton('17:00–close').click();
    await expect(dialog().getByRole('checkbox', { name: 'Until close' })).toBeChecked();
    await expect(dialog()).toContainText("Ends at 23:30: close plus 30 minutes' Close-down Time.");
  });

  test('gives it an end time instead, and shows that time in the grid', async () => {
    await dialog().getByRole('checkbox', { name: 'Until close' }).click();
    await dialog().getByLabel('End').selectOption('22:00');
    await dialog().getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(rotaCell('Sam Jones', plannedWeek)).toHaveText('17:00–22:00');
  });

  test('makes it Until Close again', async () => {
    await editShiftButton('17:00–22:00').click();
    await dialog().getByRole('checkbox', { name: 'Until close' }).click();
    await dialog().getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(rotaCell('Sam Jones', plannedWeek)).toHaveText('17:00–close');
  });

  test("Publishes the Week and shows the Shift on Sam's Staff Link as 17:00–close", async ({
    browser,
  }) => {
    await page.getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    staffLinkWindow = await browser.newContext();
    staffLinkPage = await staffLinkWindow.newPage();
    await staffLinkPage.goto(samsLink);
    pageInView = staffLinkPage;
    await expect(samsShiftOnStaffLink()).toContainText('17:00–close');
  });

  test('lists Sam to notify, with the Shift that was 17:00–close', async () => {
    pageInView = page;
    await editShiftButton('17:00–close').click();
    await dialog().getByRole('checkbox', { name: 'Until close' }).click();
    await dialog().getByLabel('End').selectOption('22:00');
    await dialog().getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog()).toHaveCount(0);
    await page.getByRole('button', { name: 'Send Updates' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Send Updates' }).click();
    await expect(
      page
        .getByRole('alertdialog')
        .getByRole('list', { name: 'Staff Members to notify' })
        .getByRole('listitem'),
    ).toHaveText([`Sam Jones${formatLocalDate(plannedWeek)}, 17:00–22:00: was 17:00–closeCopy link`]);
  });

  test("shows on Sam's Staff Link that the Shift was 17:00–close", async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
    await staffLinkPage.reload();
    pageInView = staffLinkPage;
    await expect(samsShiftOnStaffLink()).toContainText('17:00–22:00');
    await expect(samsShiftOnStaffLink()).toContainText('was 17:00–close');
  });
});
