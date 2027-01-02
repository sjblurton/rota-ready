import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  changeShift,
  createVenue,
  logIn,
  setOpeningHours,
  setStaffMemberRoles,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const timeZone = 'Europe/London';

let page: Page;
let owner: Owner;
let venueId: string;
let floorRoleId: string;
let barRoleId: string;
let samId: string;
let joId: string;
let thisWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: 'The Red Lion', timeZone })).id;
  await setOpeningHours(owner, venueId, {
    weekdays: [1, 2, 3, 4, 5, 6, 7],
    periods: [{ opensAt: '11:00', closesAt: '23:00' }],
  });
  floorRoleId = (await addRole(owner, { venueId, name: 'Floor' })).id;
  barRoleId = (await addRole(owner, { venueId, name: 'Bar' })).id;
  samId = (await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floorRoleId })).id;
  await setStaffMemberRoles(owner, {
    venueId,
    staffMemberId: samId,
    roles: { roleIds: [floorRoleId, barRoleId], usualRoleId: floorRoleId },
  });
  joId = (await addStaffMember(owner, venueId, { name: 'Jo Patel', roleId: floorRoleId })).id;
  await setStaffMemberRoles(owner, {
    venueId,
    staffMemberId: joId,
    roles: { roleIds: [floorRoleId, barRoleId], usualRoleId: floorRoleId },
  });
  page = await openJourneyPage(browser);
  await logIn(page, owner, 'The Red Lion');
  thisWeek = await thisWeekShownTo(page, venueId);
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('when the Owner types an End that somebody else replaces with Until close', () => {
  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 14);
    const times = { date: weekStart, startTime: '12:00', endTime: '16:00' };
    const shift = await addShift(owner, { id: venueId, timeZone }, { staffMemberId: samId, ...times });
    await openSamsShift(weekStart);
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('End hour').selectOption('18');
    const changes = { untilClose: true, endsAt: `${weekStart}T23:00:00.000Z` };
    await changeShift(owner, { venueId, shift, changes });
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Save changes' }).click();
  });

  test('OK leaves Until close unticked', async () => {
    await page
      .getByRole('alertdialog', { name: 'Someone else changed this Shift' })
      .getByRole('button', { name: 'OK' })
      .click();
    await expect(
      page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('checkbox', { name: 'Until close' }),
    ).not.toBeChecked();
  });

  test('the typed End is still shown', async () => {
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('End hour')).toHaveValue('18');
  });

  test('Save changes puts the typed End on the Rota', async () => {
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('table').getByRole('row', { name: /Sam Jones/ })).toContainText('12:00–18:00');
  });
});

test.describe.serial('when the Owner changes only the Role of a Shift somebody else moves to Jo Patel', () => {
  test.beforeAll(async () => {
    const weekStart = addDays(thisWeek, 21);
    const times = { date: weekStart, startTime: '12:00', endTime: '16:00' };
    const shift = await addShift(owner, { id: venueId, timeZone }, { staffMemberId: samId, ...times });
    await openSamsShift(weekStart);
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Role').selectOption(barRoleId);
    await changeShift(owner, { venueId, shift, changes: { staffMemberId: joId } });
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Save changes' }).click();
  });

  test('OK shows Jo Patel', async () => {
    await page
      .getByRole('alertdialog', { name: 'Someone else changed this Shift' })
      .getByRole('button', { name: 'OK' })
      .click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Staff Member')).toHaveValue(joId);
  });

  test('the Role the Owner picked is still there', async () => {
    await expect(page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Role')).toHaveValue(barRoleId);
  });
});

async function openSamsShift(weekStart: string) {
  await page.goto(`/venues/${venueId}/rota/${weekStart}`);
  const name = new RegExp(`^Edit Sam Jones's Shift on ${formatLocalDate(weekStart)}, .*12:00`);
  await page.getByRole('button', { name }).click();
}
