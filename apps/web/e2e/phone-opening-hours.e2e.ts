import { expect, test, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import {
  openJourneyPage,
  openSection,
  phoneOptions,
  pickTime,
  screenshotCloseUp,
  screenshotStep,
} from './journey-page';
import { required } from './required';
import {
  addDepartment,
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  goToWeek,
  logIn,
  setDepartmentHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Red Lion';
const bar = 'Bar, Cocktail Lounge and Terrace Service';
const departmentNames = ['Kitchen', bar, 'Front of House and Private Dining Rooms', 'Events', 'Housekeeping'];
const usualHours = { weekdays: [2, 3, 4, 5, 6, 7], periods: [{ opensAt: '12:00', closesAt: '22:00' }] };

type Box = { x: number; y: number; width: number; height: number };

function overlaps(box: Box, other: Box) {
  return (
    box.x < other.x + other.width &&
    other.x < box.x + box.width &&
    box.y < other.y + other.height &&
    other.y < box.y + box.height
  );
}

test.describe.serial('Opening Hours on a phone', () => {
  let page: Page;
  let owner: Owner;
  let hoursSaves = 0;

  function menuLine() {
    return page.getByRole('list', { name: 'Settings' }).getByRole('button', { name: /^Opening Hours/ });
  }

  function dialog(name: string) {
    return page.getByRole('dialog', { name, exact: true });
  }

  function hoursPage() {
    return dialog('Opening Hours');
  }

  function line(name: string) {
    return hoursPage().getByRole('button', { name: new RegExp(`^${name}`) });
  }

  async function addPeriod(day: string, number: number, [opensAt, closesAt]: [string, string]) {
    await dialog(day).getByRole('button', { name: 'Add opening period' }).click();
    const period = dialog(day).getByRole('group', { name: `Opening period ${number}` });
    await pickTime(period, 'Opens', opensAt);
    await pickTime(period, 'Closes', closesAt);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    const [first = '', ...others] = departmentNames;
    const [second = '', ...rest] = others;
    await addDepartment(owner, venue.id, { name: second, currentDepartmentName: first });
    for (const name of rest) {
      await addDepartment(owner, venue.id, { name });
    }
    await setDepartmentHours(owner, {
      venueId: venue.id,
      departmentName: first,
      hours: { ...usualHours, closeDownMinutes: 30 },
    });
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    await page.getByRole('tab', { name: 'Settings' }).click();
    page.on('request', (request) => {
      if (request.method() === 'PUT' && request.url().endsWith('/opening-hours')) {
        hoursSaves += 1;
      }
    });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('gives each of the first two Departments a line under Opening Hours in the menu', async ({
    browserName,
  }, testInfo) => {
    await expect(menuLine()).toContainText('Kitchen closed Monday');
    await expect(menuLine()).toContainText(`${bar} has no Opening Hours`);
    await expect(menuLine()).toContainText('…');
    await expect(menuLine()).not.toContainText('Events');
    await screenshotCloseUp(menuLine(), { name: 'menu-line', browserName, testInfo });
  });

  test('shows one line a day and one for Close-down Time', async ({ browserName }, testInfo) => {
    await menuLine().click();
    await expect(line('Monday')).toHaveText('MondayClosed');
    await expect(line('Tuesday')).toHaveText('Tuesday12:00 to 22:00');
    await expect(line('Close-down Time')).toHaveText('Close-down Time30 minutes after closing');
    await screenshotCloseUp(hoursPage(), { name: 'opening-hours', browserName, testInfo });
  });

  test('fits five Departments with long names in the dropdown and shows the chosen one', async ({
    browserName,
  }, testInfo) => {
    const dropdown = hoursPage().getByLabel('Department');
    await expect(dropdown.getByRole('option')).toHaveText(departmentNames);
    await dropdown.selectOption({ label: bar });
    await expect(line('Tuesday')).toHaveText('TuesdayClosed');
    expect((await dropdown.boundingBox())?.height).toBe(48);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await screenshotCloseUp(hoursPage(), { name: 'long-department', browserName, testInfo });
    await dropdown.selectOption({ label: 'Kitchen' });
  });

  test('names the day and Department, and has no Cancel button', async ({ browserName }, testInfo) => {
    await line('Monday').click();
    await expect(dialog('Monday, Kitchen')).toContainText('Closed every week');
    await expect(dialog('Monday, Kitchen').getByRole('button', { name: 'Cancel' })).toHaveCount(0);
    await screenshotCloseUp(dialog('Monday, Kitchen'), { name: 'closed-day', browserName, testInfo });
  });

  test('asks before closing a day with changes, and keeps them when the Owner stays', async () => {
    await addPeriod('Monday, Kitchen', 1, ['12:00', '15:00']);
    await page.goBack();
    const question = page.getByRole('alertdialog', { name: 'Leave without saving?' });
    await expect(question).toBeVisible();
    await question.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog('Monday, Kitchen').getByRole('group', { name: 'Opening period 1' })).toBeVisible();
  });

  test('takes a lunch and a dinner past midnight, with large buttons to copy to other days', async ({
    browserName,
  }, testInfo) => {
    await addPeriod('Monday, Kitchen', 2, ['18:00', '01:00']);
    const dinner = dialog('Monday, Kitchen').getByRole('group', { name: 'Opening period 2' });
    await expect(dinner).toContainText('next day');
    await expect(dinner).toContainText('Open for 7h');
    const tuesday = dialog('Monday, Kitchen').getByRole('checkbox', { name: 'Tuesday' });
    await tuesday.check();
    expect((await tuesday.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await expect(dialog('Monday, Kitchen').getByRole('checkbox', { name: 'Monday' })).toHaveCount(0);
    await screenshotCloseUp(dinner, { name: 'period-past-midnight', browserName, testInfo });
    await screenshotCloseUp(dialog('Monday, Kitchen'), { name: 'day-page', browserName, testInfo });
  });

  test('stays open while it saves and sends one save for two taps', async () => {
    const held = Promise.withResolvers<undefined>();
    await page.route(
      (url) => url.pathname.endsWith('/opening-hours'),
      async (route) => {
        await held.promise;
        await route.continue();
      },
    );
    const save = dialog('Monday, Kitchen').getByRole('button', { name: 'Save' });
    await save.click();
    await expect(save).toBeDisabled();
    const { x = 0, y = 0, width = 0, height = 0 } = (await save.boundingBox()) ?? {};
    await page.mouse.click(x + width / 2, y + height / 2);
    await page.goBack();
    await expect(dialog('Monday, Kitchen')).toBeVisible();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    held.resolve(undefined);
    await expect(dialog('Monday, Kitchen')).toBeHidden();
    await page.unrouteAll({ behavior: 'wait' });
    expect(hoursSaves).toBe(1);
  });

  test("returns focus to Monday's line, with its hours on Monday and Tuesday and the rest alone", async () => {
    await expect(line('Monday')).toBeFocused();
    await expect(line('Monday')).toHaveText('Monday12:00 to 15:00, 18:00 to 01:00');
    await expect(line('Tuesday')).toHaveText('Tuesday12:00 to 15:00, 18:00 to 01:00');
    await expect(line('Wednesday')).toHaveText('Wednesday12:00 to 22:00');
  });

  test('keeps Opens and Closes apart on a narrow screen and with larger text', async ({ browserName }, testInfo) => {
    await line('Monday').click();
    const day = dialog('Monday, Kitchen');
    const period = day.getByRole('group', { name: 'Opening period 2' });
    const boxNames = ['Opens hour', 'Opens minutes', 'Closes hour', 'Closes minutes'];
    const screens = [
      { width: 320, textSize: '100%' },
      { width: 360, textSize: '100%' },
      { width: 390, textSize: '130%' },
    ];
    for (const { width, textSize } of screens) {
      await resizeWindow(page, { width, height: 844 });
      await page.evaluate((size) => (document.documentElement.style.fontSize = size), textSize);
      await expect
        .poll(async () => {
          const card = required(await period.boundingBox(), 'No card');
          const boxes = await Promise.all(
            boxNames.map(async (name) => required(await period.getByLabel(name).boundingBox(), `No ${name}`)),
          );
          return boxes.flatMap((box, index) => {
            const isOutside = box.x < card.x || box.x + box.width > card.x + card.width;
            const covered = boxes.slice(index + 1).filter((other) => overlaps(box, other));
            return isOutside || covered.length > 0 ? [boxNames[index]] : [];
          });
        })
        .toEqual([]);
      await screenshotCloseUp(period, { name: `period-${width}-${textSize.replace('%', '')}`, browserName, testInfo });
    }
    await page.evaluate(() => (document.documentElement.style.fontSize = ''));
    await resizeWindow(page, { width: 390, height: 844 });
    await page.goBack();
    await expect(day).toBeHidden();
  });

  test('saves Close-down Time on a page of its own and returns to its line', async ({ browserName }, testInfo) => {
    await line('Close-down Time').click();
    const minutes = dialog('Close-down Time').getByLabel('Minutes after closing');
    await expect(minutes).toHaveValue('30');
    await screenshotCloseUp(dialog('Close-down Time'), { name: 'close-down', browserName, testInfo });
    await minutes.fill('45');
    await dialog('Close-down Time').getByRole('button', { name: 'Save' }).click();
    await expect(dialog('Close-down Time')).toBeHidden();
    await expect(line('Close-down Time')).toBeFocused();
    await expect(line('Close-down Time')).toHaveText('Close-down Time45 minutes after closing');
  });
});

test.describe.serial('when the phone closes a day that already has a Shift', () => {
  let page: Page;
  let owner: Owner;
  let nextWeek: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    await addDepartment(owner, venue.id, { name: bar, currentDepartmentName: 'Kitchen' });
    await setDepartmentHours(owner, {
      venueId: venue.id,
      departmentName: 'Kitchen',
      hours: { ...usualHours, closeDownMinutes: 30 },
    });
    const cook = await addRole(owner, { venueId: venue.id, name: 'Cook' });
    const sam = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: cook.id });
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    const thisWeek = await thisWeekShownTo(page, venue.id);
    nextWeek = addDays(thisWeek, 7);
    const nextThursday = addDays(thisWeek, 10);
    await addShift(owner, venue, { staffMemberId: sam.id, date: nextThursday, startTime: '12:00', endTime: '20:00' });
    await goToWeek(page, { link: 'Next Week', weekStart: nextWeek });
    await expect(page.getByRole('button', { name: /^Edit Sam Jones's Shift/ })).toBeVisible();
    await expect(
      page.getByRole('status').getByRole('button', { name: /^\d+ warnings?\. Tap to (see|hide)\.$/ }),
    ).toHaveCount(0);
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page
      .getByRole('list', { name: 'Settings' })
      .getByRole('button', { name: /^Opening Hours/ })
      .click();
    await page.getByRole('button', { name: /^Thursday/ }).click();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('closes the day on Save', async () => {
    const thursday = page.getByRole('dialog', { name: 'Thursday, Kitchen', exact: true });
    await thursday.getByRole('button', { name: 'Remove opening period 1' }).click();
    await thursday.getByRole('button', { name: 'Save' }).click();
    await expect(thursday).toBeHidden();
  });

  test('says Thursday is closed on its line', async () => {
    await expect(page.getByRole('button', { name: /^Thursday/ })).toHaveText('ThursdayClosed');
  });

  test('returns to the Settings menu on Back', async () => {
    await page.goBack();
    await expect(page.getByRole('list', { name: 'Settings' })).toBeVisible();
  });

  test('puts a warning on the Rota', async () => {
    await page.getByRole('tab', { name: 'Rota' }).click();
    await expect(
      page.getByRole('status').getByRole('button', { name: /^\d+ warnings?\. Tap to (see|hide)\.$/ }),
    ).toBeVisible();
  });

  test('says in the warning that the Kitchen is closed', async ({ browserName }, testInfo) => {
    await openSection(
      page.getByRole('status').getByRole('button', { name: /^\d+ warnings?\. Tap to (see|hide)\.$/ }),
      page.locator('body'),
    );
    await expect(page.getByRole('list', { name: 'Other warnings' })).toContainText('but Kitchen is closed');
    await screenshotStep(page, { browserName, testInfo, name: 'rota-warning' });
  });
});
