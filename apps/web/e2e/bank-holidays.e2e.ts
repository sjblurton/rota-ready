import { expect, test, type Locator, type Page, type Request, type Response } from '@playwright/test';
import {
  addDays,
  bankHolidayAreaSchema,
  daysBetween,
  formatLocalDate,
  specialDayListSchema,
  weekStartOf,
  yearlyDateIn,
} from '@rota-ready/shared';
import { answerGovUkWith, type StubBankHoliday } from './gov-uk-stub';
import { openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import { startGif } from './record-gif';
import {
  addClosedSpecialDay,
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  goToWeek,
  logIn,
  publishWeek,
  setBankHolidayArea,
  signUpOwner,
  staffMemberNamed,
  thisWeekShownTo,
  weekHeadingName,
  type Owner,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Thistle';
const timeZone = 'Europe/London';

function shown({ title, date }: StubBankHoliday) {
  return `${formatLocalDate(date, { withYear: true })}${title}Make it a Special Day`;
}

function shownWithoutOffer({ title, date }: StubBankHoliday) {
  return `${formatLocalDate(date, { withYear: true })}${title}`;
}

function inAlert({ title, date }: StubBankHoliday) {
  return `${title}, ${formatLocalDate(date)}Make it a Special Day`;
}

function inAlertWithoutOffer({ title, date }: StubBankHoliday) {
  return `${title}, ${formatLocalDate(date)}`;
}

function weekOf(date: string) {
  return weekStartOf(new Date(`${date}T12:00:00Z`), 'UTC');
}

function phoneRowText({ title, date }: StubBankHoliday) {
  return `${formatLocalDate(date, { withYear: true })}${title}`;
}

function phoneRowSetText(bankHoliday: StubBankHoliday) {
  return `${phoneRowText(bankHoliday)}. Special Day set`;
}

function isSpecialDaysRead(request: Request) {
  return request.method() === 'GET' && request.url().endsWith('/special-days');
}

test.describe.serial('Bank Holidays on the Settings tab and the Rota', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let thisWeek: string;

  function makeItASpecialDay({ title, date }: StubBankHoliday) {
    return page.getByRole('button', {
      name: `Make it a Special Day: ${title}, ${formatLocalDate(date, { withYear: true })}`,
    });
  }

  function dialog() {
    return page.getByRole('dialog');
  }

  function rotaCell(date: string) {
    return page
      .getByRole('table')
      .getByRole('row', { name: 'Sam Jones' })
      .getByRole('cell')
      .nth(1 + daysBetween({ from: weekOf(date), to: date }));
  }

  function bankHolidays() {
    return page.getByRole('list', { name: 'Upcoming Bank Holidays' }).getByRole('listitem');
  }

  function bankHolidaysThisWeek() {
    return page.getByRole('status').filter({ hasText: /Bank Holidays? this week/ });
  }

  function bankHolidaysThisWeekListed() {
    return bankHolidaysThisWeek().getByRole('listitem');
  }

  function bankHolidaysSection() {
    return page.getByRole('region', { name: 'Bank Holidays' });
  }

  async function openFromTheRota(bankHoliday: StubBankHoliday) {
    await page.goto(`/venues/${venueId}/rota/${addDays(weekOf(bankHoliday.date), -7)}`);
    await goToWeek(page, { link: 'Next Week', weekStart: weekOf(bankHoliday.date) });
    await makeItASpecialDay(bankHoliday).click();
    await expect(dialog()).toBeVisible();
  }

  function specialDayDialog() {
    return page.getByRole('dialog', { name: /a Special Day$/ });
  }

  function settingsLine(name: 'Special Days' | 'Bank Holidays') {
    return page.getByRole('list', { name: 'Settings' }).getByRole('button', { name: new RegExp(`^${name}`) });
  }

  function bankHolidaysPage() {
    return page.getByRole('dialog', { name: 'Bank Holidays', exact: true });
  }

  function phoneSpecialDay() {
    return page.getByRole('dialog', { name: 'Special Day', exact: true });
  }

  function phoneRows() {
    return bankHolidaysPage().getByRole('list', { name: 'Upcoming Bank Holidays' }).getByRole('button');
  }

  function phoneRow({ date }: StubBankHoliday) {
    return phoneRows().filter({ hasText: formatLocalDate(date, { withYear: true }) });
  }

  function partOfTheUk() {
    return bankHolidaysPage().getByLabel('Part of the UK');
  }

  async function answered(response: Promise<Response>) {
    await (await response).finished();
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  }

  async function holdSpecialDaysReads() {
    const held = Promise.withResolvers<undefined>();
    await page.route('**/special-days', async (route) => {
      if (isSpecialDaysRead(route.request())) {
        await held.promise;
      }
      await route.continue();
    });
    return async () => {
      const response = page.waitForResponse((answer) => isSpecialDaysRead(answer.request()));
      held.resolve(undefined);
      await answered(response);
      await page.unrouteAll({ behavior: 'wait' });
    };
  }

  async function holdBankHolidaysRead() {
    const read = Promise.withResolvers<undefined>();
    const held = Promise.withResolvers<undefined>();
    await page.route('**/bank-holidays', async (route) => {
      if (route.request().method() !== 'GET') {
        await route.continue();
        return;
      }
      const response = await route.fetch();
      read.resolve(undefined);
      await held.promise;
      await route.fulfill({ response });
    });
    return {
      read: read.promise,
      async release() {
        const response = page.waitForResponse(
          (answer) => answer.url().endsWith('/bank-holidays') && answer.request().method() === 'GET',
        );
        held.resolve(undefined);
        await answered(response);
        await page.unrouteAll({ behavior: 'wait' });
      },
    };
  }

  async function holdEachAreaSave() {
    const held: (() => void)[] = [];
    await page.route('**/bank-holidays', async (route) => {
      if (route.request().method() === 'PUT') {
        const gate = Promise.withResolvers<undefined>();
        held.push(() => gate.resolve(undefined));
        await gate.promise;
      }
      await route.continue();
    });
    return async function answerNewestSave() {
      await expect.poll(() => held.length).toBeGreaterThan(0);
      const response = page.waitForResponse((answer) => answer.request().method() === 'PUT');
      held.pop()?.();
      await answered(response);
    };
  }

  async function removeSpecialDaysOn(dates: string[]) {
    const response = await owner.api.get(`/api/venues/${venueId}/special-days`);
    const specialDays = specialDayListSchema.parse(await response.json());
    const found = specialDays.filter(({ date }) => dates.includes(date));
    for (const { id } of found) {
      await owner.api.delete(`/api/venues/${venueId}/special-days/${id}`);
    }
  }

  async function openBankHolidaysPage() {
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
    await page.getByRole('tab', { name: 'Settings' }).click();
    await settingsLine('Bank Holidays').click();
    await expect(bankHolidaysPage()).toBeVisible();
  }

  async function waitUntilBackCloses() {
    await expect
      .poll(() =>
        page
          .locator('[role$="dialog"]')
          .evaluateAll((dialogs) => dialogs.map((shown) => getComputedStyle(shown).pointerEvents).join(' ')),
      )
      .toMatch(/^(none )*auto$/);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  }

  async function closeOnBack() {
    const url = page.url();
    await waitUntilBackCloses();
    await page.goBack();
    await expect(specialDayDialog()).toHaveCount(0);
    await expect(page).toHaveURL(url);
  }

  function daySheet(date: string) {
    return page.getByRole('dialog', { name: formatLocalDate(date), exact: true });
  }

  function offer() {
    return page.getByRole('button', { name: 'Make it a Special Day', exact: true });
  }

  function workingHeading() {
    return page.getByRole('heading', { name: 'Working', exact: true });
  }

  function dayHeading(date: string) {
    return page.getByRole('columnheader', { name: new RegExp(formatLocalDate(date)) });
  }

  async function openDaySheet(date: string) {
    await dayHeading(date).getByRole('button').click();
    await expect(daySheet(date)).toBeVisible();
  }

  async function openDayOfTheRota(date: string) {
    await page.goto(`/venues/${venueId}/rota/${addDays(weekOf(date), -7)}`);
    await goToWeek(page, { link: 'Next Week', weekStart: weekOf(date) });
    await openDaySheet(date);
  }

  async function backCloses(closing: Locator) {
    await waitUntilBackCloses();
    await page.goBack();
    await expect(closing).toHaveCount(0);
  }

  const victoriaDay = () => holidaysFrom(thisWeek).victoriaDay;
  const stAndrews = () => holidaysFrom(thisWeek).stAndrews;
  const spring = () => holidaysFrom(thisWeek).spring;
  const earlyMay = () => holidaysFrom(thisWeek).earlyMay;
  const summer = () => holidaysFrom(thisWeek).summer;
  const christmas = () => holidaysFrom(thisWeek).christmas;
  const easter = () => holidaysFrom(thisWeek).easter;
  const nextEaster = () => holidaysFrom(thisWeek).nextEaster;
  const sameDateNextYearOrDayAfterNextEaster = () =>
    yearlyDateIn(easter().date, Number(easter().date.slice(0, 4)) + 1) ?? addDays(nextEaster().date, 1);

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    thisWeek = await thisWeekShownTo(page, venue.id);
    await answerGovUkWith(govUkAnswerFrom(thisWeek));
    const bar = await addRole(owner, { venueId: venue.id, name: 'Bar' });
    const sam = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: bar.id, email: 'sam@example.com' });
    for (const date of [stAndrews().date, nextEaster().date, sameDateNextYearOrDayAfterNextEaster()]) {
      await addShift(owner, venue, { staffMemberId: sam.id, date, startTime: '12:00', endTime: '14:00' });
    }
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test("lists England and Wales' Bank Holidays in the next 30 days, and at least 3", async ({
    browserName,
  }, testInfo) => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(page.getByRole('heading', { name: 'Special Days and Bank Holidays' })).toBeVisible();
    await expect(bankHolidaysSection().getByLabel('Part of the UK')).toHaveValue('england_and_wales');
    await expect(bankHolidays()).toHaveText([shown(spring()), shown(earlyMay()), shown(summer())]);
    await screenshotCloseUp(bankHolidaysSection(), { name: 'bank-holidays', browserName, testInfo });
  });

  test("shows Scotland's once the Owner chooses Scotland", async () => {
    await bankHolidaysSection().getByLabel('Part of the UK').selectOption('Scotland');
    await bankHolidaysSection().getByRole('button', { name: 'Save' }).click();
    await expect(bankHolidays()).toHaveText([shown(stAndrews()), shown(spring()), shown(easter())]);
  });

  test('keeps Scotland after a reload', async () => {
    await page.reload();
    await expect(bankHolidaysSection().getByLabel('Part of the UK')).toHaveValue('scotland');
  });

  test("names both of next Week's Bank Holidays at the top of the Rota", async () => {
    await page.goto(`/venues/${venueId}/rota/${addDays(thisWeek, 7)}`);
    await expect(bankHolidaysThisWeek().getByText('2 Bank Holidays this week')).toBeVisible();
    await expect(bankHolidaysThisWeekListed()).toHaveText([inAlert(stAndrews()), inAlert(spring())]);
  });

  test('flags each Bank Holiday by its date, without its name or closing the day', async ({
    browserName,
  }, testInfo) => {
    const day = page.getByRole('columnheader', { name: /Bank Holiday: St Andrew’s Day/ });
    await expect(day.getByRole('img', { name: 'Bank Holiday: St Andrew’s Day' })).toBeVisible();
    await expect(day).toHaveText(formatLocalDate(stAndrews().date));
    await screenshotCloseUp(page.getByRole('main'), { name: 'rota-week', browserName, testInfo });
  });

  test('names a lone Bank Holiday in the singular', async () => {
    await page.goto(`/venues/${venueId}/rota/${addDays(thisWeek, 42)}`);
    await expect(bankHolidaysThisWeek().getByText('1 Bank Holiday this week')).toBeVisible();
    await expect(bankHolidaysThisWeekListed()).toHaveText([inAlert(summer())]);
  });

  test('keeps the Week on screen while the Special Days behind its Bank Holiday are still loading', async () => {
    const { promise: answered, resolve: answer }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route(/\/special-days$/, async (route) => {
      await answered;
      await route.continue();
    });
    const requested = page.waitForRequest(isSpecialDaysRead);
    await page.goto(`/venues/${venueId}/rota/${addDays(thisWeek, 42)}`);
    await requested;
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
    await expect(bankHolidaysThisWeekListed()).toContainText(summer().title);
    answer();
    await expect(makeItASpecialDay(summer())).toBeVisible();
    await page.unrouteAll({ behavior: 'wait' });
  });

  test('shows no Bank Holiday note on a Week without one', async () => {
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
    await expect(page.getByRole('heading', { name: weekHeadingName(thisWeek) })).toBeVisible();
    await expect(bankHolidaysThisWeek()).toHaveCount(0);
  });

  test('makes Easter Monday a Special Day that repeats on Easter Monday every year', async ({
    browserName,
  }, testInfo) => {
    const date = formatLocalDate(easter().date, { withYear: true });
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page.getByRole('button', { name: `Make it a Special Day: Easter Monday, ${date}` }).click();
    await expect(dialog().getByRole('heading', { name: 'Make Easter Monday a Special Day' })).toBeVisible();
    await expect(dialog().getByLabel('Date', { exact: true })).toHaveText(date);
    await expect(dialog().getByLabel('Note (optional)')).toHaveValue('Easter Monday');
    await expect(dialog().getByRole('radio', { name: 'Closed all day' })).toBeChecked();
    await expect(
      dialog().getByRole('checkbox', { name: 'Repeat every year on Easter Monday, wherever it falls' }),
    ).toBeChecked();
    await screenshotCloseUp(dialog(), { name: 'make-it-a-special-day', browserName, testInfo });
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(page.getByRole('list', { name: 'Special Days' }).getByRole('listitem')).toHaveText([
      `${date}every year on Easter MondayEaster MondayClosedEdit`,
    ]);
  });

  test("closes next year's Easter Monday on the Rota, but not the same date next year", async ({
    browserName,
  }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${weekOf(nextEaster().date)}`);
    await expect(rotaCell(nextEaster().date)).toHaveText('12:00–14:00Venue closed');
    await expect(rotaCell(sameDateNextYearOrDayAfterNextEaster())).toHaveText('12:00–14:00');
    await screenshotCloseUp(page.getByRole('table'), { name: 'next-easter', browserName, testInfo });
  });

  test('names a Bank Holiday already gone by, without offering to make it a Special Day', async () => {
    await page.goto(`/venues/${venueId}/rota/${addDays(thisWeek, -7)}`);
    await expect(bankHolidaysThisWeekListed()).toHaveText([inAlertWithoutOffer(victoriaDay())]);
  });

  test("makes St Andrew's Day a Special Day from the Rota's Bank Holiday note, closing the day", async ({
    browserName,
  }, testInfo) => {
    const date = formatLocalDate(stAndrews().date, { withYear: true });
    await page.goto(`/venues/${venueId}/rota/${addDays(thisWeek, 7)}`);
    await expect(rotaCell(stAndrews().date)).toHaveText('12:00–14:00');
    await screenshotCloseUp(bankHolidaysThisWeek(), { name: 'rota-bank-holidays-to-make', browserName, testInfo });
    await makeItASpecialDay(stAndrews()).click();
    await expect(dialog().getByRole('heading', { name: 'Make St Andrew’s Day a Special Day' })).toBeVisible();
    await expect(dialog().getByLabel('Date', { exact: true })).toHaveText(date);
    await expect(dialog().getByLabel('Note (optional)')).toHaveValue('St Andrew’s Day');
    await expect(
      dialog().getByRole('checkbox', { name: 'Repeat every year on St Andrew’s Day, wherever it falls' }),
    ).toBeChecked();
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(rotaCell(stAndrews().date)).toHaveText('12:00–14:00Venue closed');
  });

  test("stops offering it for St Andrew's Day on the Rota, but still offers it for the Spring bank holiday", async ({
    browserName,
  }, testInfo) => {
    await expect(bankHolidaysThisWeekListed()).toHaveText([inAlertWithoutOffer(stAndrews()), inAlert(spring())]);
    await screenshotCloseUp(bankHolidaysThisWeek(), { name: 'rota-bank-holidays-one-made', browserName, testInfo });
  });

  test("stops offering it for St Andrew's Day in Settings", async () => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(bankHolidays()).toHaveText([
      shownWithoutOffer(stAndrews()),
      shown(spring()),
      shownWithoutOffer(easter()),
    ]);
  });

  test('stops offering it for a Bank Holiday once any Special Day is on its date, on Settings and the Rota', async () => {
    await addClosedSpecialDay(owner, { venueId, date: spring().date });
    await page.reload();
    await expect(bankHolidays()).toHaveText([
      shownWithoutOffer(stAndrews()),
      shownWithoutOffer(spring()),
      shownWithoutOffer(easter()),
    ]);
    await page.goto(`/venues/${venueId}/rota/${addDays(thisWeek, 7)}`);
    await expect(bankHolidaysThisWeekListed()).toHaveText([
      inAlertWithoutOffer(stAndrews()),
      inAlertWithoutOffer(spring()),
    ]);
  });

  test.describe('on a phone', () => {
    test.beforeAll(async () => {
      await resizeWindow(page, { width: 390, height: 844 });
      await page.goto(`/venues/${venueId}/rota/${addDays(thisWeek, 42)}`);
    });

    test.afterAll(async () => {
      await resizeWindow(page, { width: 1280, height: 720 });
    });

    test('has no Bank Holiday box over the Rota', async ({ browserName }, testInfo) => {
      await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
      await expect(page.getByRole('button', { name: /Bank Holidays? this week/ })).toHaveCount(0);
      await expect(page.getByText('1 Bank Holiday this week')).toHaveCount(0);
      await screenshotCloseUp(page.getByRole('main'), { name: 'phone-bank-holiday-week', browserName, testInfo });
    });

    test('marks the holiday on its day heading and names it in the day sheet', async () => {
      const day = page.getByRole('columnheader', { name: new RegExp(`Bank Holiday: ${summer().title}`) });
      await expect(day.getByRole('img', { name: `Bank Holiday: ${summer().title}` })).toBeVisible();
      await day.getByRole('button').click();
      await expect(dialog()).toHaveAccessibleDescription(new RegExp(`Bank Holiday: ${summer().title}`));
      await page.goBack();
      await expect(dialog()).toHaveCount(0);
    });
  });

  test.describe('the Make it a Special Day dialog', () => {
    const computerScreen = { width: 1280, height: 720 };

    test.afterAll(async () => {
      await resizeWindow(page, computerScreen);
    });

    test('closes on Back on a computer', async () => {
      await resizeWindow(page, computerScreen);
      await openFromTheRota(summer());
      await closeOnBack();
      await expect(makeItASpecialDay(summer())).toBeVisible();
    });
  });

  test.describe('the Bank Holidays page on a phone', () => {
    const phoneScreen = { width: 390, height: 844 };

    test.beforeAll(async () => {
      await removeSpecialDaysOn([spring().date, stAndrews().date]);
      await resizeWindow(page, phoneScreen);
      await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
      await page.getByRole('tab', { name: 'Settings' }).click();
    });

    test.afterAll(async () => {
      await resizeWindow(page, { width: 1280, height: 720 });
    });

    test('has a Settings line of its own, and one for the next Special Day', async ({ browserName }, testInfo) => {
      await expect(settingsLine('Special Days')).toContainText(
        `Next: ${formatLocalDate(easter().date)}, Easter Monday`,
      );
      await expect(settingsLine('Bank Holidays')).toContainText('Scotland');
      await screenshotCloseUp(page.getByRole('main'), { name: 'phone-settings-menu', browserName, testInfo });
    });

    test('lists the part of the UK, then each Bank Holiday, with Done at the bottom', async ({
      browserName,
    }, testInfo) => {
      await settingsLine('Bank Holidays').click();
      await expect(bankHolidaysPage().getByLabel('Part of the UK')).toHaveValue('scotland');
      await expect(phoneRows()).toHaveText([
        phoneRowText(stAndrews()),
        phoneRowText(spring()),
        phoneRowSetText(easter()),
      ]);
      await expect
        .poll(async () => {
          const done = await bankHolidaysPage().getByRole('button', { name: 'Done' }).boundingBox();
          return phoneScreen.height - (done?.y ?? 0) - (done?.height ?? 0);
        })
        .toBeLessThan(24);
      await screenshotCloseUp(bankHolidaysPage(), { name: 'phone-bank-holidays', browserName, testInfo });
    });

    test('asks before closing a new Special Day with something typed in it', async ({ browserName }, testInfo) => {
      await phoneRow(spring()).click();
      await expect.poll(() => specialDayDialog().boundingBox()).toEqual({ x: 0, y: 0, ...phoneScreen });
      await expect(specialDayDialog().getByLabel('Note (optional)')).toHaveValue(spring().title);
      await screenshotCloseUp(specialDayDialog(), { name: 'phone-make-it-a-special-day', browserName, testInfo });
      await specialDayDialog().getByLabel('Note (optional)').fill('Fair');
      await waitUntilBackCloses();
      await page.goBack();
      const question = page.getByRole('alertdialog');
      await expect(question).toContainText('Leave without saving?');
      await question.getByRole('button', { name: 'Discard changes' }).click();
      await expect(question).toHaveCount(0);
      await expect(specialDayDialog()).toHaveCount(0);
      await expect(bankHolidaysPage()).toBeVisible();
    });

    test('closes on a Bank Holiday, whose row then says a Special Day is set', async () => {
      await phoneRow(spring()).click();
      await expect(specialDayDialog().getByRole('radio', { name: 'Closed all day' })).toBeChecked();
      await specialDayDialog().getByRole('button', { name: 'Save' }).click();
      await expect(specialDayDialog()).toHaveCount(0);
      await expect(phoneRow(spring())).toHaveText(phoneRowSetText(spring()));
    });

    test('opens the Special Day a Bank Holiday has, and removes it', async ({ browserName }, testInfo) => {
      await phoneRow(spring()).click();
      await expect(phoneSpecialDay().getByLabel('Note (optional)')).toHaveValue(spring().title);
      await screenshotCloseUp(phoneSpecialDay(), { name: 'phone-bank-holiday-special-day', browserName, testInfo });
      await phoneSpecialDay().getByRole('button', { name: 'Remove Special Day' }).click();
      const question = page.getByRole('alertdialog');
      await question.getByRole('button', { name: 'Remove' }).click();
      await expect(question).toHaveCount(0);
      await expect(phoneSpecialDay()).toHaveCount(0);
      await expect(phoneRow(spring())).toHaveText(phoneRowText(spring()));
    });

    test('reads the Special Days again after a removal, without swapping a form already open', async () => {
      await phoneRow(spring()).click();
      await specialDayDialog().getByRole('button', { name: 'Save' }).click();
      await expect(specialDayDialog()).toHaveCount(0);
      await expect(phoneRow(spring())).toHaveText(phoneRowSetText(spring()));
      await addClosedSpecialDay(owner, { venueId, date: stAndrews().date });
      const release = await holdSpecialDaysReads();
      await phoneRow(spring()).click();
      await phoneSpecialDay().getByRole('button', { name: 'Remove Special Day' }).click();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Remove' }).click();
      await expect(page.getByRole('alertdialog')).toHaveCount(0);
      await expect(phoneSpecialDay()).toHaveCount(0);
      await phoneRow(stAndrews()).click();
      await specialDayDialog().getByLabel('Note (optional)').fill('Fair');
      await release();
      await expect(specialDayDialog()).toHaveAccessibleName('Add a Special Day');
      await expect(specialDayDialog().getByLabel('Note (optional)')).toHaveValue('Fair');
      await waitUntilBackCloses();
      await page.goBack();
      await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
      await expect(page.getByRole('alertdialog')).toHaveCount(0);
      await expect(specialDayDialog()).toHaveCount(0);
      await expect(phoneRow(stAndrews())).toHaveText(phoneRowSetText(stAndrews()));
    });

    test('shows another part of the UK as soon as it is chosen, and keeps it after Done', async () => {
      const release = await holdSpecialDaysReads();
      await partOfTheUk().selectOption('England and Wales');
      await expect(phoneRows()).toHaveText([phoneRowText(spring()), phoneRowText(earlyMay()), phoneRowText(summer())]);
      await expect(phoneRow(summer())).toBeDisabled();
      await release();
      await expect(phoneRow(summer())).toBeEnabled();
      await bankHolidaysPage().getByRole('button', { name: 'Done' }).click();
      await expect(bankHolidaysPage()).toHaveCount(0);
      await expect(settingsLine('Bank Holidays')).toContainText('England and Wales');
    });

    test('keeps the part chosen when an older read of it lands afterwards', async () => {
      await page.clock.fastForward(2000);
      const bankHolidaysRead = await holdBankHolidaysRead();
      await settingsLine('Bank Holidays').click();
      await bankHolidaysRead.read;
      await partOfTheUk().selectOption('Scotland');
      await expect(phoneRow(stAndrews())).toBeEnabled();
      await bankHolidaysRead.release();
      await expect(partOfTheUk()).toHaveValue('scotland');
      await expect(phoneRow(stAndrews())).toBeVisible();
    });

    test('stays usable while saving, and saves the last part chosen', async () => {
      const answerNewestSave = await holdEachAreaSave();
      await partOfTheUk().focus();
      await partOfTheUk().selectOption('England and Wales');
      await expect(phoneRows().first()).toBeDisabled();
      await expect(partOfTheUk()).toBeEnabled();
      await expect(partOfTheUk()).toBeFocused();
      await partOfTheUk().selectOption('Northern Ireland');
      await expect(partOfTheUk()).toHaveValue('northern_ireland');
      await answerNewestSave();
      await answerNewestSave();
      await expect(phoneRows().first()).toBeEnabled();
      await expect(partOfTheUk()).toHaveValue('northern_ireland');
      await expect(phoneRows()).toHaveText([phoneRowText(spring()), phoneRowText(summer()), phoneRowText(christmas())]);
      await page.unrouteAll({ behavior: 'wait' });
    });

    test('closes on Back and saves on a tablet', async () => {
      const tablet = { width: 820, height: 1180 };
      await resizeWindow(page, tablet);
      await openBankHolidaysPage();
      await phoneRow(summer()).click();
      await expect.poll(() => specialDayDialog().boundingBox()).toEqual({ x: 0, y: 0, ...tablet });
      await closeOnBack();
      await phoneRow(summer()).click();
      await specialDayDialog().getByRole('button', { name: 'Save' }).click();
      await expect(specialDayDialog()).toHaveCount(0);
      await expect(phoneRow(summer())).toHaveText(phoneRowSetText(summer()));
    });
  });

  test.describe('Make it a Special Day in the day sheet', () => {
    const phoneScreen = { width: 390, height: 844 };

    test.beforeAll(async () => {
      await owner.api.put(`/api/venues/${venueId}/bank-holidays`, { data: { area: 'scotland' } });
      const sam = await staffMemberNamed(owner, { venueId, name: 'Sam Jones' });
      await addShift(
        owner,
        { id: venueId, timeZone },
        { staffMemberId: sam.id, date: victoriaDay().date, startTime: '12:00', endTime: '14:00' },
      );
      await resizeWindow(page, phoneScreen);
    });

    test.afterAll(async () => {
      await resizeWindow(page, { width: 1280, height: 720 });
    });

    test('waits for the Special Days before offering it', async () => {
      const release = await holdSpecialDaysReads();
      await openDayOfTheRota(spring().date);
      await expect(workingHeading()).toBeVisible();
      await expect(offer()).toHaveCount(0);
      await release();
      await expect(offer()).toBeVisible();
    });

    test('waits for the opening hours the form reads before offering it', async () => {
      const held = Promise.withResolvers<undefined>();
      await page.route('**/opening-hours', async (route) => {
        await held.promise;
        await route.continue();
      });
      const specialDays = page.waitForResponse((answer) => isSpecialDaysRead(answer.request()));
      await openDayOfTheRota(spring().date);
      await answered(specialDays);
      await expect(offer()).toHaveCount(0);
      held.resolve(undefined);
      await expect(offer()).toBeVisible();
      await page.unrouteAll({ behavior: 'wait' });
    });

    test('offers it under the Bank Holiday the day sheet names', async ({ browserName }, testInfo) => {
      await expect(daySheet(spring().date)).toHaveAccessibleDescription(`Bank Holiday: ${spring().title} 0 working`);
      await screenshotCloseUp(daySheet(spring().date), { name: 'day-sheet-offer-390', browserName, testInfo });
      await resizeWindow(page, { width: 360, height: 740 });
      await screenshotCloseUp(daySheet(spring().date), { name: 'day-sheet-offer-360', browserName, testInfo });
      await resizeWindow(page, phoneScreen);
    });

    test('offers nothing on a day that is already a Special Day, and offers it on an ordinary day', async () => {
      await page.getByRole('button', { name: /^Previous day/ }).click();
      const closedStAndrews = new RegExp(`Bank Holiday: ${stAndrews().title} · Special Day · Closed`);
      await expect(daySheet(stAndrews().date)).toHaveAccessibleDescription(closedStAndrews);
      await expect(offer()).toHaveCount(0);
      await page.getByRole('button', { name: /^Next day/ }).click();
      await page.getByRole('button', { name: /^Next day/ }).click();
      await expect(daySheet(addDays(thisWeek, 9))).toBeVisible();
      await expect(offer()).toBeVisible();
    });

    test('offers nothing on a day already gone by', async () => {
      await backCloses(page.getByRole('dialog'));
      await goToWeek(page, { link: 'Previous Week', weekStart: thisWeek });
      await goToWeek(page, { link: 'Previous Week', weekStart: addDays(thisWeek, -7) });
      await openDaySheet(victoriaDay().date);
      const namesVictoriaDay = new RegExp(`Bank Holiday: ${victoriaDay().title}`);
      await expect(daySheet(victoriaDay().date)).toHaveAccessibleDescription(namesVictoriaDay);
      await expect(offer()).toHaveCount(0);
    });

    test('opens the form filled in, and Back closes it before the day sheet', async ({ browserName }, testInfo) => {
      await openDayOfTheRota(spring().date);
      await offer().click();
      await expect(specialDayDialog()).toHaveAccessibleName('Add a Special Day');
      await expect(specialDayDialog().getByLabel('Date', { exact: true })).toHaveText(
        formatLocalDate(spring().date, { withYear: true }),
      );
      await expect(specialDayDialog().getByLabel('Note (optional)')).toHaveValue(spring().title);
      await screenshotCloseUp(specialDayDialog(), { name: 'day-sheet-form', browserName, testInfo });
      await backCloses(specialDayDialog());
      await expect(daySheet(spring().date)).toBeVisible();
      await expect(offer()).toBeFocused();
      await backCloses(daySheet(spring().date));
      await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
    });

    test('saves back to the day sheet, which stays as it is while the Rota loads again', async ({
      browserName,
    }, testInfo) => {
      await openDaySheet(spring().date);
      await offer().click();
      const rota = `**/rotas/${weekOf(spring().date)}`;
      const held = Promise.withResolvers<undefined>();
      await page.route(rota, async (route) => {
        await held.promise;
        await route.continue();
      });
      const reading = page.waitForRequest(rota);
      await specialDayDialog().getByRole('button', { name: 'Save' }).click();
      await reading;
      await expect(specialDayDialog()).toHaveCount(0);
      await expect(offer()).toHaveCount(0);
      await expect(workingHeading()).toBeFocused();
      await expect(daySheet(spring().date).getByRole('list', { name: 'Not working' })).toContainText('Sam Jones');
      held.resolve(undefined);
      const closedSpring = new RegExp(`Bank Holiday: ${spring().title} · Closed`);
      await expect(daySheet(spring().date)).toHaveAccessibleDescription(closedSpring);
      await screenshotCloseUp(daySheet(spring().date), { name: 'day-sheet-saved', browserName, testInfo });
      await page.unrouteAll({ behavior: 'wait' });
    });

    test('offers nothing when the Rota has a Special Day the page has not heard of, even with the form open', async () => {
      await removeSpecialDaysOn([spring().date]);
      const springWeek = weekOf(spring().date);
      await publishWeek(owner, { venueId, weekStart: springWeek });
      await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
      await page.getByRole('tab', { name: 'Settings' }).click();
      await expect(settingsLine('Special Days')).toBeVisible();
      await page.getByRole('tab', { name: 'Rota' }).click();
      await goToWeek(page, { link: 'Next Week', weekStart: springWeek });
      await openDaySheet(spring().date);
      await offer().click();
      await expect(specialDayDialog()).toBeVisible();
      await addClosedSpecialDay(owner, { venueId, date: spring().date });
      const rotaReadAgain = page.waitForResponse((answer) => answer.url().endsWith(`/rotas/${springWeek}`));
      await page.clock.fastForward(30_000);
      await answered(rotaReadAgain);
      await page.keyboard.press('Escape');
      await expect(specialDayDialog()).toHaveCount(0);
      await expect(workingHeading()).toBeFocused();
      await expect(offer()).toHaveCount(0);
      const closedSpring = new RegExp(`Bank Holiday: ${spring().title} · Special Day · Closed`);
      await expect(daySheet(spring().date)).toHaveAccessibleDescription(closedSpring);
    });

    test('makes a Special Day from the day sheet on a computer, and the box over the Rota agrees', async ({
      browserName,
    }, testInfo) => {
      await resizeWindow(page, { width: 1280, height: 720 });
      await page.goto(`/venues/${venueId}/rota/${weekOf(christmas().date)}`);
      await expect(makeItASpecialDay(christmas())).toBeVisible();
      await openDaySheet(christmas().date);
      await screenshotCloseUp(daySheet(christmas().date), { name: 'day-sheet-offer-1280', browserName, testInfo });
      await offer().focus();
      await page.keyboard.press('Enter');
      await expect(specialDayDialog()).toHaveAccessibleName('Add a Special Day');
      await screenshotCloseUp(specialDayDialog(), { name: 'day-sheet-form-1280', browserName, testInfo });
      await page.keyboard.press('Escape');
      await expect(specialDayDialog()).toHaveCount(0);
      await expect(daySheet(christmas().date)).toBeVisible();
      await expect(offer()).toBeFocused();
      await offer().click();
      await specialDayDialog().getByRole('button', { name: 'Save' }).click();
      await expect(specialDayDialog()).toHaveCount(0);
      await expect(offer()).toHaveCount(0);
      await expect(workingHeading()).toBeFocused();
      const closedChristmas = new RegExp(`Bank Holiday: ${christmas().title} · Closed`);
      await expect(daySheet(christmas().date)).toHaveAccessibleDescription(closedChristmas);
      await expect(makeItASpecialDay(christmas())).toHaveCount(0);
    });

    test('loses the day sheet button when the box over the Rota makes the Special Day', async ({
      browserName,
    }, testInfo) => {
      await removeSpecialDaysOn([spring().date]);
      await resizeWindow(page, { width: 1024, height: 720 });
      await page.goto(`/venues/${venueId}/rota/${weekOf(spring().date)}`);
      await openDaySheet(spring().date);
      await expect(offer()).toBeVisible();
      await screenshotCloseUp(daySheet(spring().date), { name: 'day-sheet-offer-1024', browserName, testInfo });
      await makeItASpecialDay(spring()).click();
      await dialog()
        .filter({ hasText: 'Make Spring bank holiday a Special Day' })
        .getByRole('button', { name: 'Save' })
        .click();
      await expect(offer()).toHaveCount(0);
      await expect(daySheet(spring().date)).toBeVisible();
    });
  });
});

test.describe.serial('when the Owner shows more Bank Holidays on a computer', () => {
  let page: Page;
  let owner: Owner;
  let holidays: ReturnType<typeof holidaysFrom>;
  let rows: Locator;
  let showMore: Locator;
  let partOfTheUk: Locator;
  let saveArea: Locator;
  let firstRowBefore: Awaited<ReturnType<Locator['boundingBox']>>;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    const thisWeek = await thisWeekShownTo(page, venue.id);
    holidays = holidaysFrom(thisWeek);
    await answerGovUkWith(govUkAnswerFrom(thisWeek));
    await setBankHolidayArea(owner, venue.id, bankHolidayAreaSchema.enum.scotland);
    const section = page.getByRole('region', { name: 'Bank Holidays' });
    rows = section.getByRole('list', { name: 'Upcoming Bank Holidays' }).getByRole('listitem');
    showMore = section.getByRole('button', { name: 'Show more' });
    partOfTheUk = section.getByLabel('Part of the UK');
    saveArea = section.getByRole('button', { name: 'Save' });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('Settings starts with the next three', async () => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(rows).toHaveText(scotlandsFirstThree());
  });

  test('Enter on Show more adds the next three below', async () => {
    await showMore.scrollIntoViewIfNeeded();
    firstRowBefore = await rows.first().boundingBox();
    await showMore.press('Enter');
    await expect(rows).toHaveText(scotlandsFirstSix());
  });

  test('the rows already there stay where they were', async () => {
    expect(await rows.first().boundingBox()).toEqual(firstRowBefore);
  });

  test('the focus stays on Show more', async () => {
    await expect(showMore).toBeFocused();
  });

  test('Enter again adds the one that is left', async () => {
    await showMore.press('Enter');
    await expect(rows).toHaveText([...scotlandsFirstSix(), shown(holidays.nextSummer)]);
  });

  test('Show more goes once there are no more', async () => {
    await expect(showMore).toHaveCount(0);
  });

  test('the focus moves to the row that press added', async () => {
    await expect(rows.nth(6)).toBeFocused();
  });

  test('Make it a Special Day on that row opens the form', async () => {
    await rows.nth(6).getByRole('button').click();
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('saving it leaves the list as long as it was', async () => {
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await expect(rows).toHaveText([...scotlandsFirstSix(), shownWithoutOffer(holidays.nextSummer)]);
  });

  test('a reload goes back to the first three', async () => {
    await page.reload();
    await expect(rows).toHaveText(scotlandsFirstThree());
  });

  test('Show more adds three again after the reload', async () => {
    await showMore.click();
    await expect(rows).toHaveText(scotlandsFirstSix());
  });

  test('another part of the UK starts its own list', async () => {
    await partOfTheUk.selectOption('England and Wales');
    await saveArea.click();
    await expect(rows).toHaveText(englandsFirstThree());
  });

  test('going back to the first part starts it again too', async () => {
    await partOfTheUk.selectOption('Scotland');
    await saveArea.click();
    await expect(rows).toHaveText(scotlandsFirstThree());
  });

  test('a part with exactly three more starts with three', async () => {
    await partOfTheUk.selectOption('England and Wales');
    await saveArea.click();
    await expect(rows).toHaveText(englandsFirstThree());
  });

  test('Enter on Show more adds exactly those three', async () => {
    await showMore.press('Enter');
    await expect(rows).toHaveText(englandsAllSix());
  });

  test('Show more goes after that one press', async () => {
    await expect(showMore).toHaveCount(0);
  });

  test('the focus moves to the first of those three', async () => {
    await expect(rows.nth(3)).toBeFocused();
  });

  function scotlandsFirstThree() {
    return [shown(holidays.stAndrews), shown(holidays.spring), shown(holidays.easter)];
  }

  function scotlandsFirstSix() {
    return [...scotlandsFirstThree(), shown(holidays.summer), shown(holidays.christmas), shown(holidays.nextEaster)];
  }

  function englandsFirstThree() {
    return [shown(holidays.spring), shown(holidays.earlyMay), shown(holidays.summer)];
  }

  function englandsAllSix() {
    return [
      ...englandsFirstThree(),
      shown(holidays.christmas),
      shown(holidays.nextEaster),
      shownWithoutOffer(holidays.nextSummer),
    ];
  }
});

test.describe.serial('when the Owner shows more Bank Holidays on a phone', () => {
  let page: Page;
  let owner: Owner;
  let holidays: ReturnType<typeof holidaysFrom>;
  let bankHolidaysPage: Locator;
  let rows: Locator;
  let showMore: Locator;
  let settingsLine: Locator;
  let gif: Awaited<ReturnType<typeof startGif>>;
  let firstRowBefore: Awaited<ReturnType<Locator['boundingBox']>>;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    const thisWeek = await thisWeekShownTo(page, venue.id);
    holidays = holidaysFrom(thisWeek);
    await answerGovUkWith(govUkAnswerFrom(thisWeek));
    await setBankHolidayArea(owner, venue.id, bankHolidayAreaSchema.enum.scotland);
    bankHolidaysPage = page.getByRole('dialog', { name: 'Bank Holidays', exact: true });
    rows = bankHolidaysPage.getByRole('list', { name: 'Upcoming Bank Holidays' }).getByRole('button');
    showMore = bankHolidaysPage.getByRole('button', { name: 'Show more' });
    settingsLine = page.getByRole('list', { name: 'Settings' }).getByRole('button', { name: /^Bank Holidays/ });
    await resizeWindow(page, { width: 390, height: 844 });
    await page.getByRole('tab', { name: 'Settings' }).click();
    await settingsLine.click();
    await expect(rows).toHaveCount(3);
    gif = await startGif(bankHolidaysPage, { name: 'show-more-bank-holidays' });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('Show more is tall enough to tap', async () => {
    expect((await showMore.boundingBox())?.height).toBeGreaterThanOrEqual(48);
  });

  test('a tap on Show more adds the next three below', async () => {
    firstRowBefore = await rows.first().boundingBox();
    await gif.press(showMore);
    await expect(rows).toHaveText(firstSix());
  });

  test('the rows already there stay where they were', async () => {
    expect(await rows.first().boundingBox()).toEqual(firstRowBefore);
  });

  test('another tap adds the one left', async () => {
    await gif.press(showMore);
    await expect(rows).toHaveText([...firstSix(), phoneRowText(holidays.nextSummer)]);
  });

  test('the button goes once there are no more', async () => {
    await expect(showMore).toHaveCount(0);
    await gif.stop();
  });

  test('a tap on a Bank Holiday reached this way opens its form', async () => {
    await rows.nth(6).click();
    await expect(page.getByRole('dialog', { name: /a Special Day$/ })).toBeVisible();
  });

  test('saving it leaves the list as long as it was', async () => {
    await page
      .getByRole('dialog', { name: /a Special Day$/ })
      .getByRole('button', { name: 'Save' })
      .click();
    await expect(rows).toHaveText([...firstSix(), phoneRowSetText(holidays.nextSummer)]);
  });

  test('Done leaves Bank Holidays', async () => {
    await bankHolidaysPage.getByRole('button', { name: 'Done' }).click();
    await expect(bankHolidaysPage).toHaveCount(0);
  });

  test('opening Bank Holidays again starts with the first three', async () => {
    await settingsLine.click();
    await expect(rows).toHaveText(firstThree());
  });

  test('Show more adds three again after reopening', async () => {
    await showMore.click();
    await expect(rows).toHaveText(firstSix());
  });

  test('another part of the UK starts its own list', async () => {
    await bankHolidaysPage.getByLabel('Part of the UK').selectOption('England and Wales');
    await expect(rows).toHaveText([
      phoneRowText(holidays.spring),
      phoneRowText(holidays.earlyMay),
      phoneRowText(holidays.summer),
    ]);
  });

  function firstThree() {
    return [phoneRowText(holidays.stAndrews), phoneRowText(holidays.spring), phoneRowText(holidays.easter)];
  }

  function firstSix() {
    return [
      ...firstThree(),
      phoneRowText(holidays.summer),
      phoneRowText(holidays.christmas),
      phoneRowText(holidays.nextEaster),
    ];
  }
});

function holidaysFrom(weekStart: string) {
  const holiday = (title: string, daysAfter: number) => ({ title, date: addDays(weekStart, daysAfter) });
  return {
    lastEaster: holiday('Easter Monday', -30),
    victoriaDay: holiday('Victoria Day', -5),
    stAndrews: holiday('St Andrew’s Day', 7),
    spring: holiday('Spring bank holiday', 8),
    earlyMay: holiday('Early May bank holiday', 21),
    summer: holiday('Summer bank holiday', 45),
    christmas: holiday('Christmas Day', 100),
    easter: holiday('Easter Monday', 16),
    nextEaster: holiday('Easter Monday', 16 + 364),
    nextSummer: holiday('Summer bank holiday', 45 + 364),
  };
}

function govUkAnswerFrom(weekStart: string) {
  const { lastEaster, victoriaDay, stAndrews, spring, earlyMay, summer, christmas, easter, nextEaster, nextSummer } =
    holidaysFrom(weekStart);
  return {
    englandAndWales: [lastEaster, spring, earlyMay, summer, christmas, nextEaster, nextSummer],
    scotland: [victoriaDay, stAndrews, spring, easter, summer, christmas, nextEaster, nextSummer],
    northernIreland: [spring, summer, christmas],
  };
}
