import { randomUUID } from 'node:crypto';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import { required } from './required';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  putVenueOnPlan,
  signUpManager,
  signUpOwner,
  giveManagerAccess,
  firstDepartmentPath,
  thisWeekShownTo,
  type Owner,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Red Lion';
const phone = { width: 390, height: 844 };

test.describe.serial('The header and tabs on a phone', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let manager: Owner;
  let venueId: string;
  let draftWeek: string;
  let publishedWeek: string;

  function header() {
    return page.getByRole('banner');
  }

  function menuButton() {
    return header().getByRole('button', { name: 'Menu' });
  }

  function venueTab(name: string) {
    return page.getByRole('tablist', { name: 'Venue' }).getByRole('tab', { name, exact: true });
  }

  async function expectHelpFor(task: string, path: string) {
    const link = header().getByRole('link', { name: `How does this work? ${task} (opens in a new tab)` });
    await expect(link).toHaveAttribute('href', `/help/${path}`);
    await expect(link).toHaveAttribute('target', '_blank');
  }

  async function expectNothingLeftOfTheOldTop() {
    await expect(page.getByRole('main').getByRole('link', { name: /How does this work/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Privacy' })).toHaveCount(0);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL, { email: `e2e-${'long-address-'.repeat(4)}${randomUUID()}@example.com` });
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: chef.id, email: 'sam@example.com' });
    await putVenueOnPlan(venueId, 'pro');
    manager = await signUpManager({ baseURL, venueId });
    const departmentId = required(
      (await firstDepartmentPath(owner, venueId)).split('/').at(-1),
      'The Venue has a Department',
    );
    await giveManagerAccess(manager, departmentId, 'view');
    context = await browser.newContext({ viewport: phone, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    publishedWeek = addDays(await thisWeekShownTo(page, venueId), 7);
    draftWeek = addDays(publishedWeek, 7);
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: sam.id, date: addDays(publishedWeek, 1), startTime: '09:00', endTime: '17:00' },
    );
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: sam.id, date: addDays(draftWeek, 1), startTime: '09:00', endTime: '17:00' },
    );
    await publishWeek(owner, { venueId, weekStart: publishedWeek });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
    await manager.api.dispose();
  });

  test('shows the Venue name, help and a menu on one thin line, with no timezone', async ({
    browserName,
  }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${draftWeek}`);
    await expect(header().getByRole('heading', { level: 1 })).toHaveText(venueName);
    await expect(menuButton()).toBeVisible();
    await expect(page.getByText(/Timezone:/)).toHaveCount(0);
    expect((await header().boundingBox())?.height).toBeLessThanOrEqual(48);
    await expectNothingLeftOfTheOldTop();
    await screenshotCloseUp(header(), { name: 'header', browserName, testInfo });
  });

  test('has three tabs of equal width, about 50 px high, across the screen', async ({ browserName }, testInfo) => {
    const boxes = [];
    for (const name of ['Rota', 'Settings', 'Staff']) {
      boxes.push(required(await venueTab(name).boundingBox(), `The ${name} tab is on the screen`));
    }
    const widths = boxes.map((box) => Math.round(box.width));
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
    const list = required(await page.getByRole('tablist', { name: 'Venue' }).boundingBox(), 'The tabs are shown');
    expect(list.height).toBe(50);
    expect(list.x).toBe(12);
    expect(list.width).toBe(phone.width - 24);
    await screenshotCloseUp(page.getByRole('tablist', { name: 'Venue' }), { name: 'tabs', browserName, testInfo });
  });

  test("opens the help page for the Rota, Settings and Staff screens from the header's ?", async () => {
    await expectHelpFor('Build a week', 'build-a-week');
    await page.goto(`/venues/${venueId}/rota/${publishedWeek}`);
    await expectHelpFor("See who's seen their Shifts", 'see-whos-confirmed');
    await venueTab('Staff').click();
    await expectHelpFor('Add your staff', 'add-your-staff');
    await expectNothingLeftOfTheOldTop();
    await venueTab('Settings').click();
    await expectHelpFor('Set up your Venue', 'set-up-your-venue');
    await expectNothingLeftOfTheOldTop();
  });

  test('follows the Rota shown, so ? changes once a Week Published elsewhere is read again', async () => {
    await page.goto(`/venues/${venueId}/rota/${draftWeek}`);
    await expectHelpFor('Build a week', 'build-a-week');
    await publishWeek(owner, { venueId, weekStart: draftWeek });
    await page
      .getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(addDays(draftWeek, 2))}` })
      .click();
    const dialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await pickTime(dialog, 'Start', '09:00');
    await pickTime(dialog, 'End', '17:00');
    await dialog.getByRole('button', { name: 'Add Shift' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('main').getByText('Published', { exact: true })).toBeVisible();
    await expectHelpFor("See who's seen their Shifts", 'see-whos-confirmed');
    await venueTab('Settings').click();
  });

  test('shows the timezone in Settings', async () => {
    await expect(page.getByText('Timezone: Europe/London')).toBeVisible();
  });

  test('holds the email, Pro, Help, Privacy and Log out in the menu', async ({ browserName }, testInfo) => {
    await menuButton().click();
    const menu = page.getByRole('menu');
    await expect(menu).toContainText(owner.email);
    expect(await menu.getByText(owner.email).evaluate((email) => email.scrollWidth > email.clientWidth)).toBe(true);
    await expect(menu.getByRole('menuitem')).toHaveText(['Upgrade to Pro', 'Help', 'Privacy', 'Log out']);
    await screenshotCloseUp(menu, { name: 'menu', browserName, testInfo });
  });

  test('closes the menu on the phone Back button, staying on the page', async () => {
    const url = page.url();
    await page.goBack();
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(page).toHaveURL(url);
    await menuButton().click();
  });

  test('opens Upgrade to Pro from the menu, and gives the focus back to the menu button on closing', async () => {
    await page.getByRole('menuitem', { name: 'Upgrade to Pro' }).click();
    const dialog = page.getByRole('dialog', { name: 'Upgrade to Pro' });
    await expect(dialog).toBeVisible();
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(dialog.getByRole('heading', { name: 'Upgrade to Pro' })).toBeFocused();
    await dialog.getByRole('button', { name: 'Back' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(menuButton()).toBeFocused();
  });

  test('opens Privacy from the menu', async () => {
    await menuButton().click();
    await page.getByRole('menuitem', { name: 'Privacy' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible();
  });

  test('keeps the computer header, help link and timezone on a computer', async () => {
    await page.goto(`/venues/${venueId}/rota/${addDays(draftWeek, 7)}`);
    await resizeWindow(page, { width: 1280, height: 720 });
    await expect(header().getByRole('button', { name: 'Log out' })).toBeVisible();
    await expect(menuButton()).toHaveCount(0);
    await expect(page.getByRole('main').getByText('Timezone: Europe/London')).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', { name: /How does this work\? Build a week/ })).toBeVisible();
    await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' })).toBeVisible();
    await resizeWindow(page, phone);
    await expect(menuButton()).toBeVisible();
  });

  test('logs out from the menu', async () => {
    await menuButton().click();
    await page.getByRole('menuitem', { name: 'Log out' }).click();
    await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible();
  });

  test('gives a Manager the Venue name, general help and no Pro, with no tabs', async () => {
    await logIn(page, manager, venueName);
    await expect(header().getByRole('link', { name: 'How does this work?' })).toHaveAttribute('href', '/help');
    await expect(page.getByRole('tablist', { name: 'Venue' })).toHaveCount(0);
    await menuButton().click();
    await expect(page.getByRole('menu').getByRole('menuitem')).toHaveText(['Help', 'Privacy', 'Log out']);
  });
});
