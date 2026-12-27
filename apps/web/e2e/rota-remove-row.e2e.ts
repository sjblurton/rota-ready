import { addDays } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const timeZone = 'Europe/London';

type ShiftOnArguments = { staffMemberId: string; date: string };

test.describe.serial('Remove from Rota', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let lastWeek: string;
  let plannedWeek: string;

  function rotaRow(name: string) {
    return page.getByRole('table', { name: 'Rota' }).getByRole('row', { name });
  }

  function removeButton(name: string) {
    return page.getByRole('button', { name: `Remove ${name} from the Rota` });
  }

  function confirmDialog() {
    return page.getByRole('alertdialog');
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: chef.id, email: 'sam@example.com' });
    const jo = await addStaffMember(owner, venueId, { name: 'Jo Bloggs', roleId: chef.id, email: 'jo@example.com' });
    const kim = await addStaffMember(owner, venueId, { name: 'Kim Lee', roleId: chef.id, email: 'kim@example.com' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    const thisWeek = await thisWeekShownTo(page, venueId);
    lastWeek = addDays(thisWeek, -7);
    plannedWeek = addDays(thisWeek, 14);
    const shiftOn = ({ staffMemberId, date }: ShiftOnArguments) =>
      addShift(owner, venue, { staffMemberId, date, startTime: '09:00', endTime: '17:00' });
    await shiftOn({ staffMemberId: sam.id, date: lastWeek });
    await shiftOn({ staffMemberId: jo.id, date: plannedWeek });
    await shiftOn({ staffMemberId: jo.id, date: addDays(plannedWeek, 2) });
    await shiftOn({ staffMemberId: kim.id, date: addDays(plannedWeek, 1) });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('removes Sam, who has no Shifts this Week, straight away', async () => {
    await page.goto(`/venues/${venueId}/rota/${plannedWeek}`);
    await expect(rotaRow('Sam Jones')).toBeVisible();
    await removeButton('Sam Jones').click();
    await expect(rotaRow('Sam Jones')).toHaveCount(0);
    await expect(page.getByLabel('Add a row').getByRole('option', { name: 'Sam Jones' })).toHaveCount(1);
  });

  test('asks before removing Jo, with the count of their Shifts', async () => {
    await removeButton('Jo Bloggs').click();
    await expect(confirmDialog()).toContainText('Remove Jo Bloggs and their 2 Shifts?');
    await expect(confirmDialog()).toContainText("Their Shifts on this Rota are deleted too. This can't be undone.");
  });

  test('removes Jo and their Shifts once confirmed', async () => {
    await confirmDialog().getByRole('button', { name: 'Remove' }).click();
    await expect(confirmDialog()).toHaveCount(0);
    await expect(rotaRow('Jo Bloggs')).toHaveCount(0);
    await expect(rotaRow('Kim Lee')).toBeVisible();
  });

  test('keeps Kim on a Published Rota, struck through with a Removed Shift, until Send Updates', async () => {
    await publishWeek(owner, { venueId, weekStart: plannedWeek });
    await page.reload();
    await removeButton('Kim Lee').click();
    await expect(confirmDialog()).toContainText(
      'Their Shift on this Rota is deleted too. Their Staff Link shows it as removed once you Send Updates.',
    );
    await confirmDialog().getByRole('button', { name: 'Remove' }).click();
    await expect(rotaRow('Kim Lee')).toContainText('Removed from Rota');
    await expect(rotaRow('Kim Lee')).toContainText('09:00–17:00Removed');
    await expect(removeButton('Kim Lee')).toHaveCount(0);
  });

  test('takes Kim off the Rota once updates are sent', async () => {
    await page.getByRole('button', { name: 'Send Updates' }).click();
    await confirmDialog().getByRole('button', { name: 'Send Updates' }).click();
    await confirmDialog().getByRole('button', { name: 'Done' }).click();
    await expect(confirmDialog()).toHaveCount(0);
    await expect(rotaRow('Kim Lee')).toHaveCount(0);
    await expect(page.getByText('Nobody is on this Rota yet.', { exact: false })).toBeVisible();
  });

  test('offers no Remove on a Week that has ended', async () => {
    await page.goto(`/venues/${venueId}/rota/${lastWeek}`);
    await expect(rotaRow('Sam Jones')).toBeVisible();
    await expect(removeButton('Sam Jones')).toHaveCount(0);
  });
});
