import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, phoneOptions, screenshotStep } from './journey-page';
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

const timeZone = 'Europe/London';

let page: Page;
let owner: Owner;
let venueId: string;
let chefRoleId: string;
let week: string;
let monday: string;
let rotaPath: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: 'The Plough', timeZone })).id;
  chefRoleId = (await addRole(owner, { venueId, name: 'Chef' })).id;
  page = await openJourneyPage(browser, { viewport: { width: 1280, height: 800 } });
  await logIn(page, owner, 'The Plough');
  week = addDays(await thisWeekShownTo(page, venueId), 7);
  monday = formatLocalDate(week);
  rotaPath = `/venues/${venueId}/rota/${week}`;
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial('when the Owner deletes the only Shift of a day', () => {
  test.beforeAll(async () => {
    await addStaffMemberWithShifts({ name: 'Ana Ash', shifts: [{ startTime: '09:00', endTime: '17:00' }] });
    await page.goto(rotaPath);
  });

  test('Enter on the Shift opens Edit Shift', async () => {
    await page.getByRole('button', { name: new RegExp(`^Edit Ana Ash's Shift on ${monday}`) }).press('Enter');
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
  });

  test('Delete Shift asks first', async () => {
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Delete Shift' }).press('Enter');
    await expect(page.getByRole('alertdialog')).toBeVisible();
  });

  test("confirming puts focus on that day's Add Shift button", async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).press('Enter');
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeHidden();
    await expect(page.getByRole('button', { name: `Add Shift for Ana Ash, ${monday}` })).toBeFocused();
  });
});

test.describe.serial('when the Owner deletes one of two Shifts on a day', () => {
  test.beforeAll(async () => {
    await addStaffMemberWithShifts({
      name: 'Bo Birch',
      shifts: [
        { startTime: '09:00', endTime: '12:00' },
        { startTime: '17:00', endTime: '22:00' },
      ],
    });
    await page.goto(rotaPath);
  });

  test('Enter on the first Shift opens Edit Shift', async () => {
    await page
      .getByRole('button', { name: new RegExp(`^Edit Bo Birch's Shift on ${monday}`) })
      .first()
      .press('Enter');
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
  });

  test('Delete Shift asks first', async () => {
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Delete Shift' }).press('Enter');
    await expect(page.getByRole('alertdialog')).toBeVisible();
  });

  test('confirming puts focus on the Shift left on that day', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).press('Enter');
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeHidden();
    await expect(page.getByRole('button', { name: new RegExp(`^Edit Bo Birch's Shift on ${monday}`) })).toBeFocused();
  });
});

test.describe.serial("when the Owner deletes a Shift from the Staff Member's panel", () => {
  test.beforeAll(async () => {
    await addStaffMemberWithShifts({ name: 'Cy Cedar', shifts: [{ startTime: '09:00', endTime: '17:00' }] });
    await page.goto(rotaPath);
  });

  test("Enter on the person's name opens their panel", async () => {
    await page.getByRole('button', { name: /^Cy Cedar/ }).press('Enter');
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'This Week' })).toBeVisible();
  });

  test('Enter on a Shift under This Week opens Edit Shift', async () => {
    await page
      .getByRole('dialog')
      .getByRole('button', { name: new RegExp(`^Edit Cy Cedar's Shift on ${monday}`) })
      .press('Enter');
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
  });

  test('Delete Shift asks first', async () => {
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Delete Shift' }).press('Enter');
    await expect(page.getByRole('alertdialog')).toBeVisible();
  });

  test("confirming puts focus on the panel's This Week heading", async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).press('Enter');
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeHidden();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'This Week' })).toBeFocused();
  });
});

test.describe.serial('when the Owner deletes a Shift on a phone', () => {
  let computerPage: Page;

  test.beforeAll(async ({ browser, baseURL }) => {
    await addStaffMemberWithShifts({ name: 'Di Dale', shifts: [{ startTime: '12:00', endTime: '16:00' }] });
    computerPage = page;
    const phone = await browser.newContext({
      ...phoneOptions(browser),
      ...(baseURL && { baseURL }),
      storageState: await computerPage.context().storageState(),
    });
    page = await phone.newPage();
    await page.goto(rotaPath);
  });

  test.afterAll(async () => {
    await page.context().close();
    page = computerPage;
  });

  test('tapping the Shift opens Edit Shift', async () => {
    await page.getByRole('button', { name: new RegExp(`^Edit Di Dale's Shift on ${monday}`) }).click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
  });

  test('Delete Shift asks first', async () => {
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Delete Shift' }).press('Enter');
    await expect(page.getByRole('alertdialog')).toBeVisible();
  });

  test("confirming puts focus on that day's Add Shift button", async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).press('Enter');
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeHidden();
    await expect(page.getByRole('button', { name: `Add Shift for Di Dale, ${monday}` })).toBeFocused();
  });
});

type AddStaffMemberWithShiftsArguments = { name: string; shifts: { startTime: string; endTime: string }[] };

async function addStaffMemberWithShifts({ name, shifts }: AddStaffMemberWithShiftsArguments) {
  const staffMember = await addStaffMember(owner, venueId, { name, roleId: chefRoleId });
  for (const times of shifts) {
    await addShift(owner, { id: venueId, timeZone }, { ...times, staffMemberId: staffMember.id, date: week });
  }
}
