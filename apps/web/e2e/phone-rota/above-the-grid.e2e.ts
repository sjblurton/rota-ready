import { addDays } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openJourneyPage, openSection, phoneOptions, screenshotStep } from '../journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  addUnavailableDate,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from '../seed';
import { setUpPhoneRota, type PhoneRota, minimumTapHeight, phone360, phone390, timeZone } from './setup';
import { resizeWindow } from '../resize-window';

const warningsButtonName = /^\d+ warnings?\. Tap to (see|hide)\.$/;

let context: BrowserContext;
let page: Page;
let owner: Owner;
let draftWeek: string;
let openWeek: PhoneRota['openWeek'];
let sidewaysScroll: PhoneRota['sidewaysScroll'];

test.beforeAll(async ({ browser, baseURL }) => {
  ({ context, page, owner, draftWeek, openWeek, sidewaysScroll } = await setUpPhoneRota(browser, baseURL));
});

test.afterAll(async () => {
  await context.close();
  await owner.api.dispose();
});

test.describe.serial('The phone Rota', () => {
  test('shows the Department in a dropdown with its status, and changes Department from it', async () => {
    await resizeWindow(page, phone390);
    await openWeek(draftWeek);
    await expect(page.getByRole('tablist', { name: 'Departments' })).toHaveCount(0);
    const departments = page.getByRole('combobox', { name: 'Departments' });
    await expect(departments.locator('option:checked')).toHaveText('Kitchen');
    await expect(page.getByRole('main').getByText('Draft', { exact: true })).toBeVisible();
    await departments.selectOption({ label: 'Pastry and bakery production (Draft)' });
    await expect(page).toHaveURL(/department=/);
    await expect(departments.locator('option:checked')).toHaveText('Pastry and bakery production');
    await expect(page.getByRole('main')).toContainText('Nobody is on this Rota yet');
  });

  test('shows the Department chosen with the arrow keys straight away, while the Rota loads', async () => {
    await resizeWindow(page, phone390);
    await openWeek(draftWeek);
    const departments = page.getByRole('combobox', { name: 'Departments' });
    const third = await departments.locator('option').nth(2).getAttribute('value');
    const { promise: released, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route(/\/departments\/[^/]+\/rotas\/[^/]+$/, async (route) => {
      await released;
      await route.continue();
    });
    await departments.focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(departments).toHaveValue(third ?? '');
    release();
    await expect(page).toHaveURL(new RegExp(`department=${third ?? ''}`));
    await expect(departments).toHaveValue(third ?? '');
    await page.unroute(/\/departments\/[^/]+\/rotas\/[^/]+$/);
  });

  test('shows every line of an open warnings list when the screen gets narrower', async () => {
    await resizeWindow(page, { width: 800, height: phone360.height });
    await openWeek(draftWeek);
    await page.getByRole('status').getByRole('button', { name: warningsButtonName }).click();
    await expect(page.getByRole('list', { name: 'Other warnings' })).toBeVisible();

    await resizeWindow(page, phone360);

    const region = page.getByRole('region', { name: warningsButtonName });
    await expect
      .poll(async () => {
        const opened = await region.boundingBox();
        const lastLine = await region.getByRole('listitem').last().boundingBox();
        if (!opened || !lastLine) {
          return false;
        }
        return lastLine.y + lastLine.height <= opened.y + opened.height;
      })
      .toBe(true);
    await resizeWindow(page, phone390);
  });
});

test.describe.serial('when a week with warnings is opened on a phone', () => {
  test.beforeAll(async () => {
    await resizeWindow(page, phone390);
    await openWeek(draftWeek);
  });

  test('makes the warnings line tall enough to tap', async () => {
    const warnings = page.getByRole('status').getByRole('button', { name: warningsButtonName });
    expect((await warnings.boundingBox())?.height).toBeGreaterThanOrEqual(minimumTapHeight);
  });

  test('keeps the warnings to one line', async ({ browserName }, testInfo) => {
    const warnings = page.getByRole('status').getByRole('button', { name: warningsButtonName });
    expect((await warnings.boundingBox())?.height).toBeLessThan(minimumTapHeight * 1.5);
    await screenshotStep(page, { browserName, testInfo, name: 'warnings-closed' });
  });

  test('has the warnings closed', async () => {
    await expect(page.getByRole('status').getByRole('button', { name: warningsButtonName })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await expect(page.getByRole('list', { name: /warnings/i })).toHaveCount(0);
    await expect(page.getByText('You can still save and Publish.')).toHaveCount(0);
  });

  test('has no Key on the page', async () => {
    await expect(page.getByRole('button', { name: 'Key', exact: true })).toHaveCount(0);
  });

  test('opens the warnings on a tap', async ({ browserName }, testInfo) => {
    const warnings = page.getByRole('status').getByRole('button', { name: warningsButtonName });
    await openSection(warnings, page.locator('body'));
    await expect(warnings).toHaveText(/Tap to hide\.$/);
    await screenshotStep(page, { browserName, testInfo, name: 'warnings-open' });
  });

  test('lists the warnings once open', async () => {
    await expect(page.getByRole('list', { name: /warnings/i }).first()).toBeVisible();
  });

  test('says in the open warnings that saving and Publish still work', async () => {
    await expect(page.getByText('You can still save and Publish.')).toBeVisible();
  });

  test('has no sideways scroll with the warnings open', async () => {
    expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
  });

  test('closes the warnings on a second tap', async () => {
    await page.getByRole('status').getByRole('button', { name: warningsButtonName }).click();
    await expect(page.getByRole('list', { name: /warnings/i })).toHaveCount(0);
  });
});

test.describe.serial('when the only warning goes while the warnings are open, then comes back', () => {
  let page: Page;
  let owner: Owner;
  let week: string;

  const warnings = () => page.getByRole('status').getByRole('button', { name: warningsButtonName });
  const edit = () => page.getByRole('dialog', { name: 'Edit Shift' });
  const shift = () => page.getByRole('button', { name: /^Edit Jo Bloggs's Shift on/ });

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: 'The Wren', timeZone });
    const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
    const jo = await addStaffMember(owner, venue.id, { name: 'Jo Bloggs', roleId: chef.id });
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, 'The Wren');
    week = addDays(await thisWeekShownTo(page, venue.id), 7);
    const times = { staffMemberId: jo.id, date: week, startTime: '12:00', endTime: '16:00' };
    await addShift(owner, { id: venue.id, timeZone }, times);
    await addUnavailableDate(owner, { venueId: venue.id, staffMemberId: jo.id, dates: { firstDate: week } });
    await page.goto(`/venues/${venue.id}/rota/${week}`);
    await openSection(warnings(), page.locator('body'));
    await shift().click();
    await edit().getByLabel('Day').selectOption(addDays(week, 1));
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('takes the warnings line away', async () => {
    await edit().getByRole('button', { name: 'Save changes' }).click();
    await expect(edit()).toBeHidden();
    await expect(warnings()).toHaveCount(0);
  });

  test('opens the Shift to move it back', async () => {
    await shift().click();
    await expect(edit()).toBeVisible();
  });

  test('chooses the day that had the warning', async () => {
    await edit().getByLabel('Day').selectOption(week);
    await expect(edit().getByLabel('Day')).toHaveValue(week);
  });

  test('brings the warnings back closed', async () => {
    await edit().getByRole('button', { name: 'Save changes' }).click();
    await expect(warnings()).toHaveAttribute('aria-expanded', 'false');
  });
});
