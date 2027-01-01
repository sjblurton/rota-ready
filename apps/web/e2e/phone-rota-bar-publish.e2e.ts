import { addDays, type Shift } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { openPageIn, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  deleteShift,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  weekHeadingName,
  type Owner,
} from './seed';

const venueName = 'The Bell';
const timeZone = 'Europe/London';
const phone360 = { width: 360, height: 740 };
const reason = 'Add a Shift before you Publish.';
const shiftName = /Ana Ash's Shift on .*09:00–13:00/;

let context: BrowserContext;
let page: Page;
let owner: Owner;
let venueId: string;
let emptyWeek: string;
let oneShiftWeek: string;
let emptiedBeforePressWeek: string;
let emptiedWhileOpenWeek: string;
let shiftEmptiedBeforePress: Shift;
let shiftEmptiedWhileOpen: Shift;
let publish: Locator;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  const chef = await addRole(owner, { venueId, name: 'Chef' });
  const ana = await addStaffMember(owner, venueId, { name: 'Ana Ash', roleId: chef.id, email: 'ana@example.com' });
  context = await browser.newContext({ viewport: phone360, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  page = await openPageIn(context);
  await logIn(page, owner, venueName);
  const thisWeek = await thisWeekShownTo(page, venueId);
  emptyWeek = addDays(thisWeek, 7);
  oneShiftWeek = addDays(thisWeek, 14);
  emptiedBeforePressWeek = addDays(thisWeek, 21);
  emptiedWhileOpenWeek = addDays(thisWeek, 28);
  const shiftIn = (week: string) =>
    addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: ana.id, date: addDays(week, 2), startTime: '09:00', endTime: '13:00' },
    );
  await shiftIn(thisWeek);
  await shiftIn(oneShiftWeek);
  shiftEmptiedBeforePress = await shiftIn(emptiedBeforePressWeek);
  shiftEmptiedWhileOpen = await shiftIn(emptiedWhileOpenWeek);
  publish = page.getByRole('region', { name: 'Rota actions' }).getByRole('button', { name: 'Publish' });
});

test.afterAll(async () => {
  await context.close();
  await owner.api.dispose();
});

test.describe.serial('when the Week is empty', () => {
  test.beforeAll(async () => {
    await openWeek(emptyWeek);
  });

  test('Publish is disabled', async ({ browserName }, testInfo) => {
    await expect(publish).toBeDisabled();
    await screenshotStep(page, { browserName, testInfo });
  });

  test('Publish is described by the reason', async () => {
    await expect(publish).toHaveAccessibleDescription(reason);
  });

  test('the reason is written on the page', async () => {
    await expect(page.getByRole('main').getByText(reason)).toBeVisible();
  });
});

test.describe.serial('when the last Shift of the Week is deleted', () => {
  test.beforeAll(async () => {
    await openWeek(oneShiftWeek);
  });

  test('Publish starts enabled', async () => {
    await expect(publish).toBeEnabled();
  });

  test('pressing the Shift opens Edit Shift', async () => {
    await page.getByRole('table', { name: 'Rota' }).getByRole('button', { name: shiftName }).click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
  });

  test('Delete Shift asks to confirm', async () => {
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Delete Shift' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
  });

  test('confirming disables Publish', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(publish).toBeDisabled();
  });

  test('Publish is described by the reason', async () => {
    await expect(publish).toHaveAccessibleDescription(reason);
  });
});

test.describe.serial('when another Manager empties the Week before Publish is pressed', () => {
  test.beforeAll(async () => {
    await openWeek(emptiedBeforePressWeek);
    await expect(page.getByRole('button', { name: shiftName })).toBeVisible();
    await deleteShift(owner, { venueId, shift: shiftEmptiedBeforePress });
  });

  test('the screen still has Publish enabled', async () => {
    await expect(publish).toBeEnabled();
  });

  test('Publish opens a confirmation that says why it cannot', async () => {
    await publish.click();
    await expect(page.getByRole('alertdialog').getByText(reason)).toBeVisible();
  });

  test('the confirmation has Publish disabled', async () => {
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Publish' })).toBeDisabled();
  });

  test('that button is described by the reason', async () => {
    const confirm = page.getByRole('alertdialog').getByRole('button', { name: 'Publish' });
    await expect(confirm).toHaveAccessibleDescription(reason);
  });

  test('Back closes the confirmation', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });
});

test.describe.serial('when another Manager empties the Week while Publish is open', () => {
  test.beforeAll(async () => {
    await openWeek(emptiedWhileOpenWeek);
    await publish.click();
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Publish' })).toBeEnabled();
    await deleteShift(owner, { venueId, shift: shiftEmptiedWhileOpen });
  });

  test('confirming says the Week has no Shifts', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByText(`This Week has no Shifts. ${reason}`)).toBeVisible();
  });

  test('the confirmation closes', async () => {
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
  });

  test('Publish in the bar is disabled', async () => {
    await expect(publish).toBeDisabled();
  });

  test('the deleted Shift is gone from the Rota', async () => {
    await expect(page.getByRole('button', { name: /Ana Ash's Shift on / })).toHaveCount(0);
  });
});

async function openWeek(week: string) {
  await page.goto(`/venues/${venueId}/rota/${week}`);
  await expect(page.getByRole('heading', { name: weekHeadingName(week) })).toBeVisible();
}
