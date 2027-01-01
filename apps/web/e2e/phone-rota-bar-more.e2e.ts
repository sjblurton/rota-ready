import { addDays } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { openPageIn, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  goToWeek,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  weekHeadingName,
  type Owner,
} from './seed';

const venueName = 'The Bell';
const timeZone = 'Europe/London';
const roleName = 'Chef';
const phone360 = { width: 360, height: 740 };
const minimumTapHeight = 44;
const weekAcrossTwoYears = { start: '2024-12-30', shown: '30 Dec to 5 Jan 2025' };

let context: BrowserContext;
let page: Page;
let owner: Owner;
let venueId: string;
let draftWeek: string;
let more: Locator;
let moreScreen: Locator;
let someoneButton: Locator;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  const chef = await addRole(owner, { venueId, name: roleName });
  const ana = await addStaffMember(owner, venueId, { name: 'Ana Ash', roleId: chef.id, email: 'ana@example.com' });
  context = await browser.newContext({ viewport: phone360, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  page = await openPageIn(context);
  await logIn(page, owner, venueName);
  draftWeek = addDays(await thisWeekShownTo(page, venueId), 7);
  await addShift(
    owner,
    { id: venueId, timeZone },
    { staffMemberId: ana.id, date: addDays(draftWeek, 2), startTime: '09:00', endTime: '13:00' },
  );
  more = page.getByRole('region', { name: 'Rota actions' }).getByRole('button', { name: 'More' });
  moreScreen = page.getByRole('dialog', { name: 'More' });
  someoneButton = moreScreen.getByRole('button', { name: 'Add someone to the Rota' });
});

test.afterAll(async () => {
  await context.close();
  await owner.api.dispose();
});

test.describe.serial('when the Owner presses More on a Draft Week with Shifts', () => {
  test.beforeAll(async () => {
    await openWeek(draftWeek);
  });

  test('More opens a screen that fills the phone', async ({ browserName }, testInfo) => {
    await more.click();
    await expect.poll(() => moreScreen.boundingBox()).toEqual({ x: 0, y: 0, ...phone360 });
    await screenshotStep(page, { browserName, testInfo });
  });

  test('it offers Add someone to the Rota', async () => {
    await expect(someoneButton).toBeVisible();
  });

  test('Add someone to the Rota is tall enough to tap', async () => {
    await expect.poll(async () => (await someoneButton.boundingBox())?.height).toBeGreaterThanOrEqual(minimumTapHeight);
  });

  test('it offers no Copy Last Week', async () => {
    await expect(moreScreen.getByRole('button', { name: 'Copy Last Week' })).toHaveCount(0);
  });

  test('it has no Back to the Rota button', async () => {
    await expect(moreScreen.getByRole('button', { name: 'Back to the Rota' })).toHaveCount(0);
  });

  test('it is not a menu', async () => {
    await expect(page.getByRole('menu')).toHaveCount(0);
  });

  test('Back closes it', async () => {
    await moreScreen.getByRole('button', { name: 'Back' }).click();
    await expect(moreScreen).toBeHidden();
  });

  test('focus returns to More', async () => {
    await expect(more).toBeFocused();
  });
});

test.describe.serial('when the Week shown spans two months and two years', () => {
  test.beforeAll(async () => {
    await openWeek(weekAcrossTwoYears.start);
  });

  test('the heading names both months and the later year', async () => {
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(weekAcrossTwoYears.shown);
  });

  test('More names the Week the same way', async ({ browserName }, testInfo) => {
    await more.click();
    await expect(moreScreen).toHaveAccessibleDescription(weekAcrossTwoYears.shown);
    await screenshotStep(page, { browserName, testInfo });
  });
});

test.describe.serial("when the phone's Back button is pressed while More is open", () => {
  test.beforeAll(async () => {
    await openWeek(draftWeek);
    await goToWeek(page, { link: 'Previous Week', weekStart: addDays(draftWeek, -7) });
    await goToWeek(page, { link: 'Next Week', weekStart: draftWeek });
    await more.click();
    await expect(moreScreen).toBeVisible();
  });

  test('More closes', async () => {
    await page.goBack();
    await expect(moreScreen).toBeHidden();
  });

  test('the same Week stays open', async () => {
    await expect(page).toHaveURL(new RegExp(`/rota/${draftWeek}`));
  });

  test('focus returns to More', async () => {
    await expect(more).toBeFocused();
  });
});

test.describe.serial('when Add someone to the Rota is opened from More', () => {
  let rosterDialog: Locator;

  test.beforeAll(async () => {
    await openWeek(draftWeek);
    await more.click();
    rosterDialog = page.getByRole('dialog', { name: 'Add someone to the Rota' });
  });

  test('its dialog opens', async () => {
    await someoneButton.click();
    await expect(rosterDialog).toBeVisible();
  });

  test('More is no longer there behind it', async () => {
    await expect(page.getByRole('dialog', { name: 'More', includeHidden: true })).toHaveCount(0);
  });

  test('focus moves into the dialog', async () => {
    await expect(rosterDialog.locator(':focus')).toHaveCount(1);
  });

  test('Escape closes the dialog', async () => {
    await page.keyboard.press('Escape');
    await expect(rosterDialog).toBeHidden();
  });

  test('focus returns to More', async () => {
    await expect(more).toBeFocused();
  });
});

test.describe.serial('when a new Staff Member is added from More', () => {
  test.beforeAll(async () => {
    await openWeek(draftWeek);
    await more.click();
    await someoneButton.click();
    await page.getByRole('button', { name: 'Add a new Staff Member' }).click();
  });

  test('saving them closes every dialog', async () => {
    const newStaffMember = page.getByRole('dialog', { name: 'Add a new Staff Member' });
    await newStaffMember.getByLabel('Name').fill('Cy Cedar');
    await newStaffMember.getByLabel('Email').fill(`cy-${crypto.randomUUID()}@example.com`);
    await newStaffMember.getByRole('combobox', { name: 'Role', exact: true }).click();
    await page.getByRole('option', { name: roleName, exact: true }).click();
    await newStaffMember.getByRole('button', { name: 'Add staff member' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('they are on the Rota', async () => {
    await expect(page.getByRole('table', { name: 'Rota' })).toContainText('Cy Cedar');
  });

  test('focus returns to More', async () => {
    await expect(more).toBeFocused();
  });
});

async function openWeek(week: string) {
  await page.goto(`/venues/${venueId}/rota/${week}`);
  await expect(page.getByRole('heading', { name: weekHeadingName(week) })).toBeVisible();
}
