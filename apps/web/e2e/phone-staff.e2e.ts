import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { openPageIn, pickDate, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addStaffMember,
  addUnavailableDate,
  createVenue,
  logIn,
  setStaffMemberHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Bell';
const phone360 = { width: 360, height: 740 };
const names = ['Ana Ash', 'Bo Birch', 'Cy Cole', 'Di Dunn', 'Ed East', 'Flo Fox', 'Gus Gray', 'Hal Hunt'];

const screens = [
  { name: 'a small phone', width: 360, height: 740 },
  { name: 'a phone', width: 390, height: 844 },
  { name: 'a large phone', width: 412, height: 915 },
  { name: 'a phone on its side', width: 844, height: 390 },
  { name: 'a large phone on its side', width: 1000, height: 430 },
  { name: 'a tablet', width: 820, height: 1180 },
];

async function expectOneRowAtTheBottom(dialog: Locator, { first, last }: { first: string; last: string }) {
  const height = dialog.page().viewportSize()?.height ?? 0;
  await expect
    .poll(async () => {
      const box = await dialog.getByRole('button', { name: last }).boundingBox();
      return (box?.y ?? 0) + (box?.height ?? 0);
    })
    .toBeGreaterThan(height - 20);
  const firstBox = await dialog.getByRole('button', { name: first }).boundingBox();
  const lastBox = await dialog.getByRole('button', { name: last }).boundingBox();
  expect(firstBox?.y).toBe(lastBox?.y);
  expect(firstBox?.x).toBeLessThan(lastBox?.x ?? 0);
  expect(firstBox?.width).toBeLessThan(lastBox?.width ?? 0);
}

async function expectFillsTheScreen(dialog: Locator) {
  const viewport = dialog.page().viewportSize();
  await expect.poll(async () => (await dialog.boundingBox())?.width).toBe(viewport?.width);
  await expect.poll(async () => (await dialog.boundingBox())?.height).toBe(viewport?.height);
  expect(await dialog.boundingBox()).toMatchObject({ x: 0, y: 0 });
}

test.describe.serial('The phone Staff page', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let dayOff: string;

  function list() {
    return page.getByRole('list', { name: 'Staff' });
  }

  function person() {
    return page.getByRole('dialog', { name: 'Bo Birch' });
  }

  function form(title: string) {
    return page.getByRole('dialog', { name: title });
  }

  async function sidewaysScroll() {
    return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    await addRole(owner, { venueId, name: 'Waiter' });
    for (const [index, name] of names.entries()) {
      const staffMember = await addStaffMember(owner, venueId, {
        name,
        roleId: chef.id,
        email: `staff${index}@example.com`,
        phone: '07700 900123',
      });
      if (name !== 'Bo Birch') {
        continue;
      }
      await setStaffMemberHours(owner, {
        venueId,
        staffMemberId: staffMember.id,
        hours: { targetHours: 20, maximumHours: 30 },
      });
      await addUnavailableDate(owner, {
        venueId,
        staffMemberId: staffMember.id,
        dates: { firstDate: '2099-01-05', lastDate: '2099-01-06', note: 'Holiday' },
      });
    }
    context = await browser.newContext({ viewport: phone360, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    dayOff = addDays(await thisWeekShownTo(page, venueId), 9);
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page).toHaveURL(/\/staff$/);
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('shows a list with each name, Roles and hours, and nothing scrolls sideways', async ({
    browserName,
  }, testInfo) => {
    const row = list().getByRole('button', { name: /Bo Birch/ });
    await expect(row).toContainText('Chef');
    await expect(row).toContainText('20 target · 30 max');
    await expect(row).toContainText('Unavailable');
    await expect(page.getByRole('table')).toHaveCount(0);
    expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
    await screenshotStep(page, { browserName, testInfo });
  });

  test('fills the screen with a person, a line for each thing, Archive and Staff Link', async ({
    browserName,
  }, testInfo) => {
    await page.evaluate(() => window.scrollTo(0, 80));
    const scrolled = await page.evaluate(() => window.scrollY);
    await list()
      .getByRole('button', { name: /Bo Birch/ })
      .click();
    await expect(person()).toBeVisible();
    for (const line of ['Details', 'Roles', 'Hours', 'Note', 'Unavailable']) {
      await expect(person().getByRole('button', { name: new RegExp(`^${line}`) })).toBeVisible();
    }
    await expect(person().getByRole('button', { name: 'Archive' })).toBeVisible();
    await expect(person().getByRole('button', { name: 'Staff Link' })).toBeVisible();
    await expectOneRowAtTheBottom(person(), { first: 'Archive', last: 'Staff Link' });
    await screenshotCloseUp(person(), { name: 'person', browserName, testInfo });
    expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
    await screenshotStep(page, { browserName, testInfo });
    await page.goBack();
    await expect(person()).toBeHidden();
    expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
  });

  test('goes Back from a form to the person, then to the list', async () => {
    await list()
      .getByRole('button', { name: /Bo Birch/ })
      .click();
    await person()
      .getByRole('button', { name: /^Roles/ })
      .click();
    await expect(form('Roles')).toBeVisible();
    await page.goBack();
    await expect(form('Roles')).toBeHidden();
    await expect(person()).toBeVisible();
    await page.goBack();
    await expect(person()).toBeHidden();
    await expect(list()).toBeVisible();
  });

  test('changes Roles in a full-screen form and returns to the person', async ({ browserName }, testInfo) => {
    await list()
      .getByRole('button', { name: /Bo Birch/ })
      .click();
    await person()
      .getByRole('button', { name: /^Roles/ })
      .click();
    await expectOneRowAtTheBottom(form('Roles'), { first: 'Cancel', last: 'Save Roles' });
    expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
    await form('Roles').getByRole('checkbox', { name: 'Waiter' }).check();
    await screenshotCloseUp(form('Roles'), { name: 'roles-form', browserName, testInfo });
    await screenshotStep(page, { browserName, testInfo });
    await form('Roles').getByRole('button', { name: 'Save Roles' }).click();
    await expect(form('Roles')).toBeHidden();
    await expect(person().getByRole('button', { name: /^Roles/ })).toContainText('Waiter');
  });

  test('edits Details, Hours and Note, and shows Unavailable, each in its own form', async () => {
    await person()
      .getByRole('button', { name: /^Details/ })
      .click();
    await form('Details').getByLabel('Name').fill('Bo Birchall');
    await form('Details').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog', { name: 'Bo Birchall' })).toBeVisible();
    await page
      .getByRole('dialog', { name: 'Bo Birchall' })
      .getByRole('button', { name: /^Hours/ })
      .click();
    await expect(form('Hours').getByLabel('Target Hours (optional)')).toHaveValue('20');
    await form('Hours').getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('dialog', { name: 'Bo Birchall' }).getByRole('button', { name: /^Note/ }).click();
    await form('Note').getByLabel(/^Note/).fill('Prefers early shifts');
    await form('Note').getByRole('button', { name: 'Save note' }).click();
    await expect(page.getByRole('dialog', { name: 'Bo Birchall' })).toContainText('Prefers early shifts');
    await page
      .getByRole('dialog', { name: 'Bo Birchall' })
      .getByRole('button', { name: /^Unavailable/ })
      .click();
    await expect(form('Unavailable')).toBeVisible();
    expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
    await page.goBack();
    await expect(form('Unavailable')).toBeHidden();
    await page.goBack();
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('adds a day off and a day off every week without scrolling sideways', async ({ browserName }, testInfo) => {
    await list()
      .getByRole('button', { name: /Bo Birchall/ })
      .click();
    const bo = page.getByRole('dialog', { name: 'Bo Birchall' });
    await bo.getByRole('button', { name: /^Unavailable/ }).click();
    const unavailable = form('Unavailable');
    await expect(unavailable.getByRole('list', { name: /Unavailable dates/ })).toContainText('Holiday');
    await pickDate(unavailable.getByLabel('First date'), dayOff);
    await unavailable.getByLabel('Note (optional)').fill('Wedding');
    expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
    await unavailable.getByRole('button', { name: 'Add dates' }).click();
    await expect(unavailable.getByRole('list', { name: /Unavailable dates/ })).toContainText('Wedding');
    await unavailable.getByLabel('Days').selectOption('monday_to_friday');
    await unavailable.getByLabel('Time', { exact: true }).selectOption('between');
    await pickTime(unavailable, 'From', '09:00');
    await pickTime(unavailable, 'Until', '13:30');
    await screenshotCloseUp(unavailable.locator('form').last(), { name: 'every-week-times', browserName, testInfo });
    expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
    await screenshotStep(page, { browserName, testInfo });
    await unavailable.getByRole('button', { name: 'Add every week' }).click();
    await expect(unavailable.getByRole('list', { name: /Unavailable every week/ })).toBeVisible();
    await unavailable.getByRole('button', { name: /^Remove Mon–Fri/ }).click();
    await expect(unavailable.getByRole('list', { name: /Unavailable every week/ })).toHaveCount(0);
    await page.goBack();
    await expect(unavailable).toBeHidden();
    await expect(bo.getByRole('button', { name: /^Unavailable/ })).toContainText(formatLocalDate(dayOff));
    await page.goBack();
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('asks before leaving a form with changes, and keeps them on Cancel', async ({ browserName }, testInfo) => {
    await list()
      .getByRole('button', { name: /Bo Birchall/ })
      .click();
    const bo = page.getByRole('dialog', { name: 'Bo Birchall' });
    await bo.getByRole('button', { name: /^Note/ }).click();
    await form('Note').getByLabel(/^Note/).fill('Changed my mind');
    await form('Note').getByRole('button', { name: 'Cancel' }).click();
    const ask = page.getByRole('alertdialog', { name: 'Leave without saving?' });
    await expect(ask).toBeVisible();
    await screenshotStep(page, { browserName, testInfo });
    await ask.getByRole('button', { name: 'Cancel' }).click();
    await expect(ask).toBeHidden();
    await expect(form('Note').getByLabel(/^Note/)).toHaveValue('Changed my mind');
    await page.goBack();
    await expect(ask).toBeVisible();
    await ask.getByRole('button', { name: 'Discard changes' }).click();
    await expect(form('Note')).toBeHidden();
    await expect(bo).toBeVisible();
    await expect(bo).not.toContainText('Changed my mind');
    await expect(bo.getByRole('button', { name: /^Note/ })).toBeFocused();
    await bo.getByRole('button', { name: /^Note/ }).click();
    await form('Note').getByRole('button', { name: 'Cancel' }).click();
    await expect(form('Note')).toBeHidden();
    await expect(ask).toBeHidden();
    await page.goBack();
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('archives a person from their screen and takes them off the list', async () => {
    await list()
      .getByRole('button', { name: /Bo Birchall/ })
      .click();
    await page.getByRole('dialog', { name: 'Bo Birchall' }).getByRole('button', { name: 'Archive' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Archive' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(list().getByRole('button', { name: /Bo Birchall/ })).toHaveCount(0);
    await expect(list()).toBeFocused();
    expect(await page.evaluate(() => getComputedStyle(document.body).pointerEvents)).not.toBe('none');
    await list()
      .getByRole('button', { name: /Cy Cole/ })
      .click();
    await expect(page.getByRole('dialog', { name: 'Cy Cole' })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  for (const screen of screens) {
    test(`fills ${screen.name} (${screen.width} x ${screen.height}) with the person, each form and Staff Link`, async ({
      browserName,
    }, testInfo) => {
      await page.setViewportSize({ width: screen.width, height: screen.height });
      await expect(list()).toBeVisible();
      await list()
        .getByRole('button', { name: /Ana Ash/ })
        .click();
      const ana = page.getByRole('dialog', { name: 'Ana Ash' });
      await expect(ana).toBeVisible();
      await expectFillsTheScreen(ana);
      for (const line of ['Details', 'Roles', 'Hours', 'Note', 'Unavailable']) {
        await ana.getByRole('button', { name: new RegExp(`^${line}`) }).click();
        const open = page.getByRole('dialog', { name: line });
        await expect(open).toBeVisible();
        await expectFillsTheScreen(open);
        await page.goBack();
        await expect(open).toBeHidden();
      }
      await ana.getByRole('button', { name: 'Staff Link' }).click();
      const staffLink = page.getByRole('dialog', { name: /Staff Link/ });
      await expectFillsTheScreen(staffLink);
      const regenerate = await staffLink.getByRole('button', { name: 'Regenerate' }).boundingBox();
      const copy = await staffLink.getByRole('button', { name: 'Copy link' }).boundingBox();
      expect(regenerate?.y).toBe(copy?.y);
      await screenshotCloseUp(staffLink, { name: `staff-link-${screen.width}`, browserName, testInfo });
      await page.goBack();
      await expect(staffLink).toBeHidden();
      await expect(ana).toBeVisible();
      await page.goBack();
      await expect(page.getByRole('dialog')).toHaveCount(0);
    });
  }
});
