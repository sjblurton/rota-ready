import { expect, test, type Page } from '@playwright/test';
import {
  addDays,
  daysBetween,
  formatLocalDate,
  specialDayListSchema,
  weekStartOf,
  yearlyDateIn,
} from '@rota-ready/shared';
import { answerGovUkWith, type StubBankHoliday } from './gov-uk-stub';
import { openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addClosedSpecialDay,
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
  weekHeadingName,
} from './seed';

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

test.describe.serial('Bank Holidays on the Settings tab and the Rota', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let thisWeek: string;

  function holiday(title: string, daysAfterThisWeek: number): StubBankHoliday {
    return { title, date: addDays(thisWeek, daysAfterThisWeek) };
  }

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
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(page).toHaveURL(new RegExp(`/rota/${weekOf(bankHoliday.date)}$`));
    await makeItASpecialDay(bankHoliday).click();
    await expect(dialog()).toBeVisible();
  }

  function specialDayDialog() {
    return page.getByRole('dialog', { name: /a Special Day$/ });
  }

  async function removeSpecialDaysOn(dates: string[]) {
    const response = await owner.api.get(`/api/venues/${venueId}/special-days`);
    const specialDays = specialDayListSchema.parse(await response.json());
    const found = specialDays.filter(({ date }) => dates.includes(date));
    for (const { id } of found) {
      await owner.api.delete(`/api/venues/${venueId}/special-days/${id}`);
    }
  }

  async function openFromSettings(bankHoliday: StubBankHoliday) {
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
    await page.getByRole('tab', { name: 'Settings' }).click();
    await page.getByRole('button', { name: /^Special Days and Bank Holidays/ }).click();
    await makeItASpecialDay(bankHoliday).click();
    await expect(specialDayDialog()).toBeVisible();
  }

  async function closeOnBack() {
    const url = page.url();
    await expect
      .poll(() =>
        page
          .locator('[role$="dialog"]')
          .evaluateAll((dialogs) => dialogs.map((shown) => getComputedStyle(shown).pointerEvents).join(' ')),
      )
      .toMatch(/^(none )*auto$/);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.goBack();
    await expect(specialDayDialog()).toHaveCount(0);
    await expect(page).toHaveURL(url);
  }

  async function saveFromTheOpenDialog(bankHoliday: StubBankHoliday) {
    await makeItASpecialDay(bankHoliday).click();
    await specialDayDialog().getByRole('button', { name: 'Save' }).click();
    await expect(specialDayDialog()).toHaveCount(0);
  }

  const lastEaster = () => holiday('Easter Monday', -30);
  const victoriaDay = () => holiday('Victoria Day', -5);
  const stAndrews = () => holiday('St Andrew’s Day', 7);
  const spring = () => holiday('Spring bank holiday', 8);
  const earlyMay = () => holiday('Early May bank holiday', 21);
  const summer = () => holiday('Summer bank holiday', 45);
  const christmas = () => holiday('Christmas Day', 100);
  const easter = () => holiday('Easter Monday', 16);
  const nextEaster = () => holiday('Easter Monday', 16 + 364);
  const sameDateNextYearOrDayAfterNextEaster = () =>
    yearlyDateIn(easter().date, Number(easter().date.slice(0, 4)) + 1) ?? addDays(nextEaster().date, 1);

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    thisWeek = await thisWeekShownTo(page, venue.id);
    await answerGovUkWith({
      englandAndWales: [lastEaster(), spring(), earlyMay(), summer(), christmas()],
      scotland: [victoriaDay(), stAndrews(), spring(), easter(), summer(), christmas(), nextEaster()],
      northernIreland: [spring(), summer(), christmas()],
    });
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
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/venues/${venueId}/rota/${addDays(thisWeek, 42)}`);
    });

    test.afterAll(async () => {
      await page.setViewportSize({ width: 1280, height: 720 });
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
      await page.setViewportSize(computerScreen);
    });

    test('closes on Back on a computer', async () => {
      await page.setViewportSize(computerScreen);
      await openFromTheRota(summer());
      await closeOnBack();
      await expect(makeItASpecialDay(summer())).toBeVisible();
    });

    test('closes on Back and saves on a phone', async ({ browserName }, testInfo) => {
      await removeSpecialDaysOn([spring().date, stAndrews().date]);
      await page.setViewportSize({ width: 390, height: 844 });
      await openFromSettings(spring());
      await expect.poll(() => specialDayDialog().boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });
      await screenshotCloseUp(specialDayDialog(), { name: 'phone-make-it-a-special-day', browserName, testInfo });
      await closeOnBack();
      await saveFromTheOpenDialog(spring());
      await expect(makeItASpecialDay(spring())).toHaveCount(0);
    });

    test('closes on Back and saves on a tablet', async () => {
      await page.setViewportSize({ width: 820, height: 1180 });
      await openFromSettings(stAndrews());
      await expect.poll(() => specialDayDialog().boundingBox()).toEqual({ x: 0, y: 0, width: 820, height: 1180 });
      await closeOnBack();
      await saveFromTheOpenDialog(stAndrews());
      await expect(makeItASpecialDay(stAndrews())).toHaveCount(0);
    });
  });
});
