import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, phoneOptions, screenshotCloseUp, screenshotStep } from './journey-page';
import { startGif } from './record-gif';
import { addRole, addShift, addStaffMember, changeShift, createVenue, logIn, signUpOwner, type Owner } from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';
let page: Page;
let owner: Owner;
let venueId: string;
let samId: string;
let joId: string;
let thisWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  const roleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId })).id;
  joId = (await addStaffMember(owner, venueId, { name: 'Jo Patel', roleId })).id;
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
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

test.describe.serial('when someone else changes their Shifts before the Owner confirms Remove', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 14);
    const monday = await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: joId, date: weekStart }));
    await page.goto(`/venues/${venueId}/rota/${weekStart}`);
    await page.getByRole('button', { name: 'Remove Jo Patel from the Rota' }).click();
    const anHourLater = new Date(Date.parse(monday.endsAt) + 60 * 60 * 1000).toISOString();
    await changeShift(owner, { venueId, shift: monday, changes: { endsAt: anHourLater } });
    await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: joId, date: addDays(weekStart, 2) }));
  });

  test('Remove says nothing was removed', async ({ browserName }, testInfo) => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByRole('alertdialog', { name: 'This Rota has changed' })).toContainText(
      'Nothing was removed.',
    );
    await screenshotCloseUp(page.getByRole('alertdialog'), { name: 'rota-changed-remove', browserName, testInfo });
  });

  test('it shows the Shift they changed', async () => {
    const day = formatLocalDate(weekStart);
    await expect(page.getByRole('alertdialog', { name: 'This Rota has changed' })).toContainText(
      `Changed: Jo Patel. When: ${day}, 12:00–17:00 (was ${day}, 12:00–16:00)`,
    );
  });

  test('it shows the Shift they added', async () => {
    await expect(page.getByRole('alertdialog', { name: 'This Rota has changed' })).toContainText(
      `Added: Jo Patel, ${formatLocalDate(addDays(weekStart, 2))}, 12:00–16:00`,
    );
  });

  test('OK closes both boxes', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('focus is on their Remove button', async () => {
    await expect(page.getByRole('button', { name: 'Remove Jo Patel from the Rota' })).toBeFocused();
  });

  test('Remove asks again with both their Shifts', async () => {
    await page.getByRole('button', { name: 'Remove Jo Patel from the Rota' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Remove Jo Patel and their 2 Shifts?');
  });

  test('Remove then takes them off the Rota', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByRole('button', { name: 'Remove Jo Patel from the Rota' })).toHaveCount(0);
  });
});

test.describe.serial('when someone else gives a Shift to a person who had none before the Owner presses Remove', () => {
  let weekStart: string;

  test.beforeAll(async () => {
    weekStart = addDays(thisWeek, 28);
    const lastWeek = addDays(weekStart, -7);
    await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: samId, date: lastWeek }));
    await page.goto(`/venues/${venueId}/rota/${weekStart}`);
    await expect(page.getByRole('button', { name: 'Remove Sam Jones from the Rota' })).toBeVisible();
    await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: samId, date: weekStart }));
  });

  test('Remove says the Rota has changed', async () => {
    await page.getByRole('button', { name: 'Remove Sam Jones from the Rota' }).click();
    await expect(page.getByRole('alertdialog', { name: 'This Rota has changed' })).toContainText(
      `Added: Sam Jones, ${formatLocalDate(weekStart)}, 12:00–16:00`,
    );
  });

  test('OK shows the Shift they added', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    await expect(page.getByRole('table').getByRole('button', { name: /^Edit Sam Jones's Shift on / })).toHaveCount(1);
  });

  test('focus is on their Remove button', async () => {
    await expect(page.getByRole('button', { name: 'Remove Sam Jones from the Rota' })).toBeFocused();
  });
});

test.describe.serial('when someone else changes a Shift before the Owner removes on a phone', () => {
  let phone: Page;
  let gif: Awaited<ReturnType<typeof startGif>>;

  test.beforeAll(async ({ browser }) => {
    const weekStart = addDays(thisWeek, 42);
    const shift = await addShift(owner, { id: venueId, timeZone }, shiftOn({ staffMemberId: joId, date: weekStart }));
    phone = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(phone, owner, venueName);
    await phone.goto(`/venues/${venueId}/rota/${weekStart}`);
    await phone.getByRole('button', { name: /^Jo Patel/ }).click();
    await phone.getByRole('button', { name: 'Remove from this Week' }).click();
    await changeShift(owner, { venueId, shift, changes: { notes: 'Bring the keys' } });
    gif = await startGif(phone.getByRole('alertdialog'), { name: 'remove-rota-changed' });
  });

  test.afterAll(async () => {
    await gif.stop();
    await phone.close();
  });

  test('Remove says the note they added', async ({ browserName }, testInfo) => {
    await gif.press(phone.getByRole('alertdialog').getByRole('button', { name: 'Remove' }));
    const changed = phone.getByRole('alertdialog', { name: 'This Rota has changed' });
    await expect(changed).toContainText('Notes: Bring the keys (was no notes)');
    await screenshotCloseUp(changed, { name: 'rota-changed-remove-phone', browserName, testInfo });
  });
});

function shiftOn({ staffMemberId, date }: ShiftOnArguments) {
  return { staffMemberId, date, startTime: '12:00', endTime: '16:00' };
}

type ShiftOnArguments = { staffMemberId: string; date: string };
