import { addDays, formatLocalDate } from '@rota-ready/shared';
import { chromium, expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, phoneOptions, screenshotStep, waitForAnimations } from './journey-page';
import { resizeWindow } from './resize-window';
import {
  addRole,
  addShift,
  addSpecialDay,
  addStaffMember,
  createVenue,
  logIn,
  setOpeningHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Wren';
const staffName = 'Jo Bloggs';
const timeZone = 'Europe/London';
const everyDay = [1, 2, 3, 4, 5, 6, 7];

const screens = [
  { name: 'a 320 px phone', isPhone: true, size: { width: 320, height: 640 } },
  { name: 'a 390 px phone', isPhone: true, size: { width: 390, height: 700 } },
  { name: 'a short computer window', isPhone: false, size: { width: 1280, height: 600 } },
];

let owner: Owner;
let rota: string;
let week: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  const venue = await createVenue(owner, { name: venueName, timeZone });
  const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
  const jo = await addStaffMember(owner, venue.id, { name: staffName, roleId: chef.id });
  await setOpeningHours(owner, venue.id, { weekdays: everyDay, periods: [{ opensAt: '12:00', closesAt: '23:00' }] });
  const page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  week = addDays(await thisWeekShownTo(page, venue.id), 14);
  await page.close();
  rota = `/venues/${venue.id}/rota/${week}`;
  const times = { staffMemberId: jo.id, date: week, startTime: '12:00', endTime: '16:00' };
  await addShift(owner, { id: venue.id, timeZone }, times);
});

test.afterAll(async () => {
  await owner.api.dispose();
});

for (const { name, isPhone, size } of screens) {
  test.describe.serial(`when Add a Shift for two days is scrolled to its end on ${name}`, () => {
    let page: Page;
    let placeBefore: unknown;

    test.beforeAll(async ({ browser }) => {
      page = await openJourneyPage(browser, isPhone ? phoneOptions(browser) : undefined);
      await logIn(page, owner, venueName);
      await page.goto(rota);
      await resizeWindow(page, size);
      await page
        .getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}`) })
        .first()
        .click();
      const form = page.getByRole('dialog', { name: 'Add a Shift' });
      await expect(form.getByRole('button', { name: /^12:00 to 16:00/ })).toBeVisible();
      await form.getByLabel('Start hour').selectOption('17');
      await form.getByRole('checkbox', { name: 'Until close' }).click();
      const secondDayDate = addDays(week, 2);
      const secondDay = new RegExp(`^${formatLocalDate(secondDayDate)}`);
      await form.getByRole('button', { name: secondDay }).click();
      await scrollToEnd(form.getByLabel('Notes (optional)'));
      placeBefore = await form.getByRole('checkbox', { name: 'Until close' }).boundingBox();
    });

    test.afterEach(async ({ browserName }, testInfo) => {
      await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    });

    test.afterAll(async () => {
      await page.close();
    });

    test('leaves the tick box there when Until close is unticked', async () => {
      const untilClose = page
        .getByRole('dialog', { name: 'Add a Shift' })
        .getByRole('checkbox', { name: 'Until close' });
      await untilClose.click();
      await expect(untilClose).not.toBeChecked();
      expect(await untilClose.boundingBox()).toEqual(placeBefore);
    });
  });

  test.describe.serial(`when a second day is chosen for an Until close Shift on ${name}`, () => {
    let page: Page;
    let placeBefore: unknown;

    test.beforeAll(async ({ browser }) => {
      page = await openJourneyPage(browser, isPhone ? phoneOptions(browser) : undefined);
      await logIn(page, owner, venueName);
      await page.goto(rota);
      await resizeWindow(page, size);
      await page
        .getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}`) })
        .first()
        .click();
      const form = page.getByRole('dialog', { name: 'Add a Shift' });
      await expect(form.getByRole('button', { name: /^12:00 to 16:00/ })).toBeVisible();
      await form.getByLabel('Start hour').selectOption('17');
      await form.getByRole('checkbox', { name: 'Until close' }).click();
      const secondDayDate = addDays(week, 2);
      const secondDay = form.getByRole('button', { name: new RegExp(`^${formatLocalDate(secondDayDate)}`) });
      await secondDay.scrollIntoViewIfNeeded();
      await waitForAnimations(form);
      placeBefore = await secondDay.boundingBox();
    });

    test.afterEach(async ({ browserName }, testInfo) => {
      await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    });

    test.afterAll(async () => {
      await page.close();
    });

    test('leaves the day where it was pressed', async () => {
      const secondDayDate = addDays(week, 2);
      const secondDay = page
        .getByRole('dialog', { name: 'Add a Shift' })
        .getByRole('button', { name: new RegExp(`^${formatLocalDate(secondDayDate)}`) });
      await secondDay.click();
      await expect(secondDay).toHaveAttribute('aria-pressed', 'true');
      expect(await secondDay.boundingBox()).toEqual(placeBefore);
    });
  });

  test.describe.serial(`when Edit Shift is scrolled to its end on ${name}`, () => {
    let page: Page;
    let placeBefore: unknown;

    test.beforeAll(async ({ browser }) => {
      page = await openJourneyPage(browser, isPhone ? phoneOptions(browser) : undefined);
      await logIn(page, owner, venueName);
      await page.goto(rota);
      await resizeWindow(page, size);
      await page.getByRole('button', { name: new RegExp(`^Edit ${staffName}'s Shift`) }).click();
      const form = page.getByRole('dialog', { name: 'Edit Shift' });
      await form.getByRole('checkbox', { name: 'Until close' }).click();
      await scrollToEnd(form.getByLabel('Notes (optional)'));
      placeBefore = await form.getByRole('checkbox', { name: 'Until close' }).boundingBox();
    });

    test.afterEach(async ({ browserName }, testInfo) => {
      await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    });

    test.afterAll(async () => {
      await page.close();
    });

    test('leaves the tick box there when Until close is unticked', async () => {
      const untilClose = page
        .getByRole('dialog', { name: 'Edit Shift' })
        .getByRole('checkbox', { name: 'Until close' });
      await untilClose.click();
      await expect(untilClose).not.toBeChecked();
      expect(await untilClose.boundingBox()).toEqual(placeBefore);
    });
  });
}

test.describe.serial('when the phone gets narrower with Add a Shift open', () => {
  let page: Page;
  let placeBefore: unknown;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    await page.goto(rota);
    await resizeWindow(page, { width: 390, height: 700 });
    await page
      .getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}`) })
      .first()
      .click();
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(form.getByRole('button', { name: /^12:00 to 16:00/ })).toBeVisible();
    await form.getByLabel('Start hour').selectOption('17');
    await form.getByRole('checkbox', { name: 'Until close' }).click();
    await resizeWindow(page, { width: 360, height: 700 });
    await scrollToEnd(form.getByLabel('Notes (optional)'));
    placeBefore = await form.getByRole('checkbox', { name: 'Until close' }).boundingBox();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('still leaves the tick box there when Until close is unticked', async () => {
    const untilClose = page.getByRole('dialog', { name: 'Add a Shift' }).getByRole('checkbox', { name: 'Until close' });
    await untilClose.click();
    await expect(untilClose).not.toBeChecked();
    expect(await untilClose.boundingBox()).toEqual(placeBefore);
  });
});

test.describe.serial('when a scrollbar appears on a computer that shows them', () => {
  let page: Page;
  let placeBefore: unknown;

  test.beforeAll(async ({ baseURL }) => {
    const browser = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
    page = await openJourneyPage(browser, { ...(baseURL && { baseURL }), viewport: { width: 1280, height: 1100 } });
    await logIn(page, owner, venueName);
    await page.goto(rota);
    await page
      .getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}`) })
      .first()
      .click();
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(form.getByRole('button', { name: /^12:00 to 16:00/ })).toBeVisible();
    await form.getByLabel('Start hour').selectOption('17');
    await form.getByRole('checkbox', { name: 'Until close' }).click();
    await resizeWindow(page, { width: 1280, height: 600 });
    await expect
      .poll(() => form.evaluate((element: HTMLElement) => element.offsetWidth - element.clientWidth))
      .toBeGreaterThan(0);
    await scrollToEnd(form.getByLabel('Notes (optional)'));
    placeBefore = await form.getByRole('checkbox', { name: 'Until close' }).boundingBox();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.context().browser()?.close();
  });

  test('leaves the tick box there when Until close is unticked', async () => {
    const untilClose = page.getByRole('dialog', { name: 'Add a Shift' }).getByRole('checkbox', { name: 'Until close' });
    await untilClose.click();
    await expect(untilClose).not.toBeChecked();
    expect(await untilClose.boundingBox()).toEqual(placeBefore);
  });
});

test.describe.serial('when a second day is chosen with Until close ticked and no Start', () => {
  let page: Page;
  let placeBefore: unknown;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    await page.goto(rota);
    await page
      .getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}`) })
      .first()
      .click();
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(form.getByRole('button', { name: /^12:00 to 16:00/ })).toBeVisible();
    await form.getByRole('checkbox', { name: 'Until close' }).click();
    const secondDayDate = addDays(week, 2);
    const secondDay = form.getByRole('button', { name: new RegExp(`^${formatLocalDate(secondDayDate)}`) });
    await secondDay.scrollIntoViewIfNeeded();
    await waitForAnimations(form);
    placeBefore = await secondDay.boundingBox();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('leaves the day where it was pressed', async () => {
    const secondDayDate = addDays(week, 2);
    const secondDay = page
      .getByRole('dialog', { name: 'Add a Shift' })
      .getByRole('button', { name: new RegExp(`^${formatLocalDate(secondDayDate)}`) });
    await secondDay.click();
    await expect(secondDay).toHaveAttribute('aria-pressed', 'true');
    expect(await secondDay.boundingBox()).toEqual(placeBefore);
  });
});

test.describe.serial('when a second day is chosen after Add Shift found no End time', () => {
  let page: Page;
  let placeBefore: unknown;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    await page.goto(rota);
    await page
      .getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}`) })
      .first()
      .click();
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(form.getByRole('button', { name: /^12:00 to 16:00/ })).toBeVisible();
    await form.getByLabel('Start hour').selectOption('17');
    await form.getByRole('button', { name: 'Add Shift' }).click();
    await expect(form.getByRole('alert')).toBeVisible();
    const secondDayDate = addDays(week, 2);
    const secondDay = form.getByRole('button', { name: new RegExp(`^${formatLocalDate(secondDayDate)}`) });
    await secondDay.scrollIntoViewIfNeeded();
    await waitForAnimations(form);
    placeBefore = await secondDay.boundingBox();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('leaves the day where it was pressed', async () => {
    const secondDayDate = addDays(week, 2);
    const secondDay = page
      .getByRole('dialog', { name: 'Add a Shift' })
      .getByRole('button', { name: new RegExp(`^${formatLocalDate(secondDayDate)}`) });
    await secondDay.click();
    await expect(secondDay).toHaveAttribute('aria-pressed', 'true');
    expect(await secondDay.boundingBox()).toEqual(placeBefore);
  });
});

test.describe.serial('when a second day with an earlier close shortens a recent time', () => {
  let ownVenue: Owner;
  let page: Page;
  let thursday: string;
  let placeBefore: unknown;

  test.beforeAll(async ({ browser, baseURL }) => {
    ownVenue = await signUpOwner(baseURL);
    const venue = await createVenue(ownVenue, { name: venueName, timeZone });
    const chef = await addRole(ownVenue, { venueId: venue.id, name: 'Chef' });
    const jo = await addStaffMember(ownVenue, venue.id, { name: staffName, roleId: chef.id });
    await setOpeningHours(ownVenue, venue.id, {
      weekdays: everyDay,
      periods: [{ opensAt: '12:00', closesAt: '23:00' }],
    });
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, ownVenue, venueName);
    const lastWeek = addDays(await thisWeekShownTo(page, venue.id), -7);
    const shifts = [
      { date: lastWeek, startTime: '12:00', endTime: '16:00' },
      { date: addDays(lastWeek, 1), startTime: '17:00', endTime: '', untilClose: true },
    ];
    for (const shift of shifts) {
      await addShift(ownVenue, { id: venue.id, timeZone }, { staffMemberId: jo.id, ...shift });
    }
    const monday = addDays(lastWeek, 21);
    thursday = formatLocalDate(addDays(monday, 3));
    const earlier = { venueId: venue.id, date: addDays(monday, 3), note: null };
    await addSpecialDay(ownVenue, { ...earlier, periods: [{ opensAt: '12:00', closesAt: '21:00' }] });
    await addShift(
      ownVenue,
      { id: venue.id, timeZone },
      { staffMemberId: jo.id, date: monday, startTime: '12:00', endTime: '16:00' },
    );
    await page.goto(`/venues/${venue.id}/rota/${monday}`);
    await page
      .getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}`) })
      .first()
      .click();
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(form.getByRole('button', { name: /^17:00 to close \(/ })).toBeVisible();
    const secondDay = form.getByRole('button', { name: new RegExp(`^${thursday}`) });
    await secondDay.scrollIntoViewIfNeeded();
    await waitForAnimations(form);
    placeBefore = await secondDay.boundingBox();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await ownVenue.api.dispose();
  });

  test('leaves the day where it was pressed', async () => {
    const secondDay = page
      .getByRole('dialog', { name: 'Add a Shift' })
      .getByRole('button', { name: new RegExp(`^${thursday}`) });
    await secondDay.click();
    await expect(secondDay).toHaveAttribute('aria-pressed', 'true');
    expect(await secondDay.boundingBox()).toEqual(placeBefore);
  });
});

test.describe.serial('when the window gets wider with recent times on two rows', () => {
  let ownVenue: Owner;
  let page: Page;

  test.beforeAll(async ({ browser, baseURL }) => {
    ownVenue = await signUpOwner(baseURL);
    const venue = await createVenue(ownVenue, { name: venueName, timeZone });
    const chef = await addRole(ownVenue, { venueId: venue.id, name: 'Chef' });
    const jo = await addStaffMember(ownVenue, venue.id, { name: staffName, roleId: chef.id });
    await setOpeningHours(ownVenue, venue.id, {
      weekdays: everyDay,
      periods: [{ opensAt: '12:00', closesAt: '23:00' }],
    });
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, ownVenue, venueName);
    const thisWeek = await thisWeekShownTo(page, venue.id);
    const lastWeek = addDays(thisWeek, -7);
    const shifts = [
      { date: lastWeek, startTime: '12:00', endTime: '16:00' },
      { date: addDays(lastWeek, 1), startTime: '17:00', endTime: '', untilClose: true },
      { date: addDays(thisWeek, 14), startTime: '12:00', endTime: '16:00' },
    ];
    for (const shift of shifts) {
      await addShift(ownVenue, { id: venue.id, timeZone }, { staffMemberId: jo.id, ...shift });
    }
    await page.goto(`/venues/${venue.id}/rota/${addDays(thisWeek, 14)}`);
    await resizeWindow(page, { width: 320, height: 500 });
    const nextDay = formatLocalDate(addDays(thisWeek, 15));
    await page.getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${nextDay}`) }).click();
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(form.getByRole('button', { name: /^17:00 to close/ })).toBeVisible();
    await waitForAnimations(form);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await ownVenue.api.dispose();
  });

  test('leaves no blank space under Notes', async () => {
    await resizeWindow(page, { width: 600, height: 500 });
    const form = page.getByRole('dialog', { name: 'Add a Shift' });
    const notes = form.getByLabel('Notes (optional)');
    await scrollToEnd(notes);
    await expect
      .poll(async () => {
        const field = await notes.boundingBox();
        const footer = await form.locator('[data-dialog-footer]').boundingBox();
        return (footer?.y ?? 0) - (field?.y ?? 0) - (field?.height ?? 0);
      })
      .toBeLessThan(40);
  });
});

async function scrollToEnd(inside: Locator) {
  await waitForAnimations(inside.page().getByRole('dialog'));
  await inside.evaluate((element) => {
    let scroller = element.parentElement;
    while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) {
      scroller = scroller.parentElement;
    }
    scroller?.scrollTo({ top: scroller.scrollHeight });
  });
}
