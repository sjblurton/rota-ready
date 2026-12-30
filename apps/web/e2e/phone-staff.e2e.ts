import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import {
  expectEdgeToEdgeRows,
  openPageIn,
  pickDate,
  pickTime,
  screenshotCloseUp,
  screenshotStep,
} from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  addUnavailableDate,
  createVenue,
  deleteShift,
  logIn,
  setStaffMemberHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Bell';
const phone360 = { width: 360, height: 740 };
const staffLinkAddress = /\/s\/[\w-]{43}$/;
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

async function expectAloneAtTheBottom(dialog: Locator, name: string) {
  const { width = 0, height = 0 } = dialog.page().viewportSize() ?? {};
  await expect
    .poll(async () => {
      const box = await dialog.getByRole('button', { name, exact: true }).boundingBox();
      return (box?.y ?? 0) + (box?.height ?? 0);
    })
    .toBeGreaterThan(height - 20);
  const box = await dialog.getByRole('button', { name, exact: true }).boundingBox();
  expect(box?.width).toBeGreaterThan(width * 0.8);
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Back' })).toHaveCount(1);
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
  let boId: string;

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
      boId = staffMember.id;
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
    await expect(row).toContainText('20 target, 30 max hours');
    await expect(list().getByRole('button', { name: /Ana Ash/ })).toContainText('No target or maximum hours');
    await expect(row).toContainText('Unavailable');
    await expect(page.getByRole('table')).toHaveCount(0);
    expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
    await screenshotStep(page, { browserName, testInfo });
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
    await expectAloneAtTheBottom(form('Roles'), 'Save');
    expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
    await form('Roles').getByRole('checkbox', { name: 'Waiter' }).check();
    await screenshotCloseUp(form('Roles'), { name: 'roles-form', browserName, testInfo });
    await screenshotStep(page, { browserName, testInfo });
    await form('Roles').getByRole('button', { name: 'Save' }).click();
    await expect(form('Roles')).toBeHidden();
    await expect(person().getByRole('button', { name: /^Roles/ })).toContainText('Chef (usual), Waiter');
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
    expect((await form('Hours').getByLabel('Target Hours (optional)').boundingBox())?.height).toBe(48);
    await form('Hours').getByRole('button', { name: 'Back' }).click();
    await page.getByRole('dialog', { name: 'Bo Birchall' }).getByRole('button', { name: /^Note/ }).click();
    await form('Note').getByLabel(/^Note/).fill('Prefers early shifts');
    await form('Note').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog', { name: 'Bo Birchall' })).toContainText('Prefers early shifts');
    await page
      .getByRole('dialog', { name: 'Bo Birchall' })
      .getByRole('button', { name: /^Unavailable/ })
      .click();
    await expect(form('Unavailable').getByRole('button', { name: /^Every week/ })).toContainText('None');
    await expect(form('Unavailable').getByRole('button', { name: /^On dates/ })).toContainText('1 date');
    expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
    await page.goBack();
    await expect(form('Unavailable')).toBeHidden();
    await page.goBack();
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('opens Unavailable as two pages, with each list’s Add button at the bottom', async ({
    browserName,
  }, testInfo) => {
    await list()
      .getByRole('button', { name: /Bo Birchall/ })
      .click();
    await page
      .getByRole('dialog', { name: 'Bo Birchall' })
      .getByRole('button', { name: /^Unavailable/ })
      .click();
    await screenshotStep(page, { browserName, testInfo });
    await screenshotCloseUp(form('Unavailable'), { name: 'unavailable-rows', browserName, testInfo });
    await expectEdgeToEdgeRows(form('Unavailable').getByRole('listitem'), { count: 2, width: phone360.width });
    await form('Unavailable')
      .getByRole('button', { name: /^On dates/ })
      .click();
    await expect(form('On dates').getByRole('list', { name: /Unavailable dates/ })).toContainText('Holiday');
    await expect(form('On dates').getByRole('textbox')).toHaveCount(0);
    await expectAloneAtTheBottom(form('On dates'), 'Add dates');
    await screenshotCloseUp(form('On dates'), { name: 'on-dates-list', browserName, testInfo });
  });

  test('adds dates on their own page and warns about a Shift on them', async ({ browserName }, testInfo) => {
    const shift = await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: boId, date: dayOff, startTime: '09:00', endTime: '13:00' },
    );
    await form('On dates').getByRole('button', { name: 'Add dates' }).click();
    const add = form('Add dates');
    await expectFillsTheScreen(add);
    await pickDate(add.getByLabel('First date'), dayOff);
    await add.getByLabel('Note (optional)').fill('Wedding');
    await expectAloneAtTheBottom(add, 'Save');
    expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
    await screenshotCloseUp(add, { name: 'add-dates', browserName, testInfo });
    await add.getByRole('button', { name: 'Save' }).click();
    await expect(add).toBeHidden();
    await expect(form('On dates').getByRole('list', { name: /Unavailable dates/ })).toContainText('Wedding');
    await expect(form('On dates').getByRole('status')).toContainText('Bo Birchall has 1 Shift while Unavailable.');
    await expect(form('On dates').getByRole('button', { name: 'Add dates' })).toBeFocused();
    await screenshotStep(page, { browserName, testInfo });
    await form('On dates').getByRole('button', { name: 'Back' }).click();
    await expect(form('On dates')).toBeHidden();
    await expect(form('Unavailable').getByRole('button', { name: /^On dates/ })).toContainText('2 dates');
    await deleteShift(owner, { venueId, shift });
  });

  test('asks before leaving the add dates page with something typed', async () => {
    await form('Unavailable')
      .getByRole('button', { name: /^On dates/ })
      .click();
    await form('On dates').getByRole('button', { name: 'Add dates' }).click();
    await form('Add dates').getByLabel('Note (optional)').fill('Dentist');
    await form('Add dates').getByRole('button', { name: 'Back' }).click();
    const ask = page.getByRole('alertdialog', { name: 'Leave without saving?' });
    await ask.getByRole('button', { name: 'Cancel' }).click();
    await expect(form('Add dates').getByLabel('Note (optional)')).toHaveValue('Dentist');
    await page.goBack();
    await ask.getByRole('button', { name: 'Discard changes' }).click();
    await expect(form('Add dates')).toBeHidden();
    await expect(form('On dates')).toBeVisible();
    await page.goBack();
    await expect(form('On dates')).toBeHidden();
  });

  test('adds and removes a day off every week, without scrolling sideways', async ({ browserName }, testInfo) => {
    await form('Unavailable')
      .getByRole('button', { name: /^Every week/ })
      .click();
    const everyWeek = form('Every week');
    await expectAloneAtTheBottom(everyWeek, 'Add every week');
    await everyWeek.getByRole('button', { name: 'Add every week' }).click();
    const add = form('Add every week');
    await add.getByLabel('Days').selectOption('monday_to_friday');
    await add.getByLabel('Time', { exact: true }).selectOption('between');
    await pickTime(add, 'From', '09:00');
    await pickTime(add, 'Until', '13:30');
    await expectAloneAtTheBottom(add, 'Save');
    await screenshotCloseUp(add, { name: 'every-week-times', browserName, testInfo });
    expect(await sidewaysScroll()).toBeLessThanOrEqual(0);
    await add.getByRole('button', { name: 'Save' }).click();
    await expect(add).toBeHidden();
    await expect(everyWeek.getByRole('list', { name: /Unavailable every week/ })).toBeVisible();
    await screenshotStep(page, { browserName, testInfo });
    await page.goBack();
    await expect(form('Unavailable').getByRole('button', { name: /^Every week/ })).toContainText('Mon–Fri 09:00–13:30');
    await form('Unavailable')
      .getByRole('button', { name: /^Every week/ })
      .click();
    await everyWeek.getByRole('button', { name: /^Remove Mon–Fri/ }).click();
    await expect(everyWeek.getByRole('list', { name: /Unavailable every week/ })).toHaveCount(0);
    await everyWeek.getByRole('button', { name: 'Back' }).click();
    await expect(everyWeek).toBeHidden();
    await page.goBack();
    const bo = page.getByRole('dialog', { name: 'Bo Birchall' });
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
    await form('Note').getByRole('button', { name: 'Back' }).click();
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
    await form('Note').getByRole('button', { name: 'Back' }).click();
    await expect(form('Note')).toBeHidden();
    await expect(ask).toBeHidden();
    await page.goBack();
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  for (const screen of screens) {
    test(`fills ${screen.name} (${screen.width} x ${screen.height}) with the person, each form and Staff Link`, async ({
      browserName,
    }, testInfo) => {
      await resizeWindow(page, { width: screen.width, height: screen.height });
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
      await ana.getByRole('button', { name: /^Unavailable/ }).click();
      for (const [row, buttonLabel] of [
        ['Every week', 'Add every week'],
        ['On dates', 'Add dates'],
      ] as const) {
        await page
          .getByRole('dialog', { name: 'Unavailable' })
          .getByRole('button', { name: new RegExp(`^${row}`) })
          .click();
        const listPage = page.getByRole('dialog', { name: row });
        await expectFillsTheScreen(listPage);
        await expectAloneAtTheBottom(listPage, buttonLabel);
        await listPage.getByRole('button', { name: buttonLabel }).click();
        const formPage = page.getByRole('dialog', { name: buttonLabel });
        await expectFillsTheScreen(formPage);
        await expectAloneAtTheBottom(formPage, 'Save');
        await page.goBack();
        await expect(formPage).toBeHidden();
        await page.goBack();
        await expect(listPage).toBeHidden();
      }
      await page.goBack();
      await expect(page.getByRole('dialog', { name: 'Unavailable' })).toBeHidden();
      await ana.getByRole('button', { name: 'Staff Link' }).click();
      const staffLink = page.getByRole('dialog', { name: 'Staff Link', exact: true });
      await expectFillsTheScreen(staffLink);
      await expectAloneAtTheBottom(staffLink, 'Copy link');
      await screenshotCloseUp(staffLink, { name: `staff-link-${screen.width}`, browserName, testInfo });
      await page.goBack();
      await expect(staffLink).toBeHidden();
      await expect(ana).toBeVisible();
      await page.goBack();
      await expect(page.getByRole('dialog')).toHaveCount(0);
    });
  }

  test('shows the Staff Link in a box, with Open and Make a new link under it', async ({ browserName }, testInfo) => {
    await resizeWindow(page, { width: 390, height: 844 });
    await list()
      .getByRole('button', { name: /Ana Ash/ })
      .click();
    await page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('button', { name: 'Staff Link' }).click();
    const staffLink = page.getByRole('dialog', { name: 'Staff Link', exact: true });
    await expect(staffLink).toContainText("Anyone with this link can see Ana's Shifts");
    await expect(staffLink.getByText(staffLinkAddress)).toBeVisible();
    await expect(staffLink.getByRole('textbox')).toHaveCount(0);
    const open = await staffLink.getByRole('link', { name: 'Open' }).boundingBox();
    const makeNew = await staffLink.getByRole('button', { name: 'Make a new link' }).boundingBox();
    expect(makeNew?.y).toBeGreaterThan((open?.y ?? 0) + (open?.height ?? 0));
    expect(makeNew?.width).toBe(open?.width);
    await screenshotStep(page, { browserName, testInfo });
  });

  test('opens the Staff Link in a new tab, leaving the app where it was', async () => {
    const staffLink = page.getByRole('dialog', { name: 'Staff Link', exact: true });
    const [opened] = await Promise.all([
      context.waitForEvent('page'),
      staffLink.getByRole('link', { name: 'Open' }).click(),
    ]);
    await expect(opened.getByRole('heading', { level: 1 })).toHaveText('Hi Ana');
    await opened.close();
    await expect(staffLink).toBeVisible();
  });

  test('asks before making a new link, then shows the new one', async ({ browserName }, testInfo) => {
    const staffLink = page.getByRole('dialog', { name: 'Staff Link', exact: true });
    const oldAddress = await staffLink.getByText(staffLinkAddress).innerText();
    await staffLink.getByRole('button', { name: 'Make a new link' }).click();
    const ask = page.getByRole('alertdialog', { name: 'Make a new link for Ana?' });
    await expect(ask).toBeVisible();
    await screenshotStep(page, { browserName, testInfo });
    await ask.getByRole('button', { name: 'Make a new link' }).click();
    await expect(ask).toBeHidden();
    await expect(staffLink.getByText(staffLinkAddress)).not.toHaveText(oldAddress);
  });
});

test.describe.serial('when a person is tapped part way down the list', () => {
  let context: BrowserContext;
  let page: Page;
  let scrolled: number;

  test.beforeAll(async ({ browser, baseURL }) => {
    const owner = await signUpOwner(baseURL);
    const venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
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
    }
    context = await browser.newContext({ viewport: phone360, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page).toHaveURL(/\/staff$/);
    await expect(page.getByRole('list', { name: 'Staff' }).getByRole('button')).toHaveCount(names.length);
    await page.evaluate(() => window.scrollTo(0, 80));
    scrolled = await page.evaluate(() => window.scrollY);
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('tapping Bo Birch part way down the list opens their screen', async () => {
    await page
      .getByRole('list', { name: 'Staff' })
      .getByRole('button', { name: /Bo Birch/ })
      .click();
    await expect(page.getByRole('dialog', { name: 'Bo Birch' })).toBeVisible();
  });

  test('there is a line each for Details, Roles, Hours, Note and Unavailable', async () => {
    const person = page.getByRole('dialog', { name: 'Bo Birch' });
    for (const line of ['Details', 'Roles', 'Hours', 'Note', 'Unavailable']) {
      await expect(person.getByRole('button', { name: new RegExp(`^${line}`) })).toBeVisible();
    }
  });

  test('the lines go edge to edge', async () => {
    const lines = page.getByRole('dialog', { name: 'Bo Birch' }).getByRole('listitem');
    await expectEdgeToEdgeRows(lines, { count: 5, width: phone360.width });
  });

  test('nothing is wider than the phone', async ({ browserName }, testInfo) => {
    const person = page.getByRole('dialog', { name: 'Bo Birch' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await screenshotCloseUp(person, { name: 'person', browserName, testInfo });
    await screenshotStep(page, { browserName, testInfo });
  });

  test('More and Staff Link share one row at the bottom', async () => {
    const person = page.getByRole('dialog', { name: 'Bo Birch' });
    await expect(person.getByRole('button', { name: 'More' })).toBeVisible();
    await expect(person.getByRole('button', { name: 'Staff Link' })).toBeVisible();
    await expectOneRowAtTheBottom(person, { first: 'More', last: 'Staff Link' });
  });

  test('Staff Link is the main button', async () => {
    const person = page.getByRole('dialog', { name: 'Bo Birch' });
    await expect(person.getByRole('button', { name: 'Staff Link' })).toHaveAttribute('data-variant', 'default');
  });

  test('Details shows their email and phone number', async () => {
    const details = page.getByRole('dialog', { name: 'Bo Birch' }).getByRole('button', { name: /^Details/ });
    await expect(details).toContainText('staff1@example.com, 07700 900123');
  });

  test('Roles shows their Role', async () => {
    const person = page.getByRole('dialog', { name: 'Bo Birch' });
    await expect(person.getByRole('button', { name: /^Roles/ })).toContainText('Chef');
    await expect(person.getByRole('button', { name: /^Roles/ })).not.toContainText('(usual)');
  });

  test('Hours shows their hours', async () => {
    const person = page.getByRole('dialog', { name: 'Bo Birch' });
    await expect(person.getByRole('button', { name: /^Hours/ })).toContainText('20 target, 30 max hours');
  });

  test('Back returns to the list where it was', async () => {
    await page.goBack();
    await expect(page.getByRole('dialog', { name: 'Bo Birch' })).toBeHidden();
    expect(await page.evaluate(() => window.scrollY)).toBe(scrolled);
  });
});
