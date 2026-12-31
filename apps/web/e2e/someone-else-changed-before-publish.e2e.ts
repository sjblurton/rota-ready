import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, phoneOptions, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  changeShift,
  createVenue,
  deleteShift,
  logIn,
  publishWeek,
  signUpOwner,
  type Owner,
} from './seed';

const timeZone = 'Europe/London';
let page: Page;
let owner: Owner;
let venueId: string;
let samId: string;
let joId: string;
let thisWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: 'The Rose & Crown', timeZone })).id;
  const roleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId })).id;
  joId = (await addStaffMember(owner, venueId, { name: 'Jo Patel', roleId })).id;
  page = await openJourneyPage(browser);
  await logIn(page, owner, 'The Rose & Crown');
  await page.getByRole('tab', { name: 'Rota' }).click();
  await page.waitForURL(/\/rota\/\d{4}-\d{2}-\d{2}$/);
  thisWeek = page.url().slice(-10);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('when someone else changes the Draft before the Owner Publishes', () => {
  let weekStart: string;
  let tuesday: string;
  let wednesday: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 7);
    tuesday = addDays(weekStart, 1);
    wednesday = addDays(weekStart, 2);
    const venue = { id: venueId, timeZone };
    const sam = await addShift(owner, venue, shiftOn(samId, weekStart));
    const jo = await addShift(owner, venue, shiftOn(joId, tuesday));
    await openWeek(weekStart);
    const anHourLater = new Date(Date.parse(sam.endsAt) + 60 * 60 * 1000).toISOString();
    await changeShift(owner, { venueId, shift: sam, changes: { endsAt: anHourLater } });
    await deleteShift(owner, { venueId, shift: jo });
    await addShift(owner, venue, shiftOn(joId, wednesday));
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
  });

  test('Publish says the Rota has changed', async ({ browserName }, testInfo) => {
    await publishDialog().getByRole('button', { name: 'Publish' }).click();
    await expect(changedDialog()).toContainText('Nothing was published.');
    await screenshotCloseUp(changedDialog(), { name: 'rota-changed', browserName, testInfo });
  });

  test('it shows the Shift they changed', async () => {
    const day = formatLocalDate(weekStart);
    await expect(changedDialog()).toContainText(
      `Changed: Sam Jones. When: ${day}, 12:00–17:00 (was ${day}, 12:00–16:00)`,
    );
  });

  test('it shows the Shift they deleted', async () => {
    await expect(changedDialog()).toContainText(`Deleted: Jo Patel, ${formatLocalDate(tuesday)}, 12:00–16:00`);
  });

  test('it shows the Shift they added', async () => {
    await expect(changedDialog()).toContainText(`Added: Jo Patel, ${formatLocalDate(wednesday)}, 12:00–16:00`);
  });

  test('OK goes back to the Publish dialog', async () => {
    await changedDialog().getByRole('button', { name: 'OK' }).click();
    await expect(publishDialog()).toBeVisible();
    await expect(changedDialog()).toBeHidden();
  });

  test('focus is on its Publish button', async () => {
    await expect(publishDialog().getByRole('button', { name: 'Publish' })).toBeFocused();
  });

  test('Publish then Publishes', async () => {
    await publishDialog().getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByRole('alertdialog')).toContainText("Rota Ready won't message anyone");
  });
});

test.describe.serial('when someone else Publishes before the Owner does', () => {
  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 14);
    await addShift(owner, { id: venueId, timeZone }, shiftOn(samId, weekStart));
    await openWeek(weekStart);
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(publishDialog().getByRole('button', { name: 'Publish' })).toBeEnabled();
    await publishWeek(owner, { venueId, weekStart });
  });

  test('Publish says nothing was sent', async () => {
    await publishDialog().getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByText("This Week's Rota is already Published. Nothing was sent this time.")).toBeVisible();
  });
});

test.describe.serial('when the Owner is on a phone', () => {
  let phone: Page;

  test.beforeAll(async ({ browser }) => {
    const weekStart = addDays(thisWeek, 21);
    const sam = await addShift(owner, { id: venueId, timeZone }, shiftOn(samId, weekStart));
    phone = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(phone, owner, 'The Rose & Crown');
    await phone.goto(`/venues/${venueId}/rota/${weekStart}`);
    await expect(phone.getByRole('button', { name: 'Publish', exact: true })).toBeEnabled();
    await changeShift(owner, { venueId, shift: sam, changes: { notes: 'Bring the keys' } });
    await phone.getByRole('button', { name: 'Publish', exact: true }).click();
  });

  test.afterAll(async () => {
    await phone.close();
  });

  test('Publish says the note they added', async ({ browserName }, testInfo) => {
    const publish = phone.getByRole('alertdialog', { name: 'Publish this Rota?' });
    await publish.getByRole('button', { name: 'Publish' }).click();
    const changed = phone.getByRole('alertdialog', { name: 'This Rota has changed' });
    await expect(changed).toContainText('Notes: Bring the keys (was no notes)');
    await screenshotCloseUp(changed, { name: 'rota-changed-phone', browserName, testInfo });
  });
});

function shiftOn(staffMemberId: string, date: string) {
  return { staffMemberId, date, startTime: '12:00', endTime: '16:00' };
}

async function openWeek(weekStart: string) {
  await page.goto(`/venues/${venueId}/rota/${weekStart}`);
  await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeEnabled();
}

function publishDialog() {
  return page.getByRole('alertdialog', { name: /^Publish the Week of/ });
}

function changedDialog() {
  return page.getByRole('alertdialog', { name: 'This Rota has changed' });
}
