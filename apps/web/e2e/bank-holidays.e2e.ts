import { expect, test, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { answerGovUkWith, type StubBankHoliday } from './gov-uk-stub';
import { openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import { addRole, addShift, addStaffMember, createVenue, logIn, signUpOwner, thisWeekShownTo, type Owner } from './seed';

const venueName = 'The Thistle';
const timeZone = 'Europe/London';

test.describe.serial('Bank Holidays on the Settings tab and the Rota', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let thisWeek: string;

  function holiday(title: string, daysAfterThisWeek: number): StubBankHoliday {
    return { title, date: addDays(thisWeek, daysAfterThisWeek) };
  }

  function shown({ title, date }: StubBankHoliday) {
    return `${formatLocalDate(date, { withYear: true })}${title}`;
  }

  function bankHolidays() {
    return page.getByRole('list', { name: 'Upcoming Bank Holidays' }).getByRole('listitem');
  }

  function bankHolidaysThisWeek() {
    return page.getByRole('status').filter({ hasText: /Bank Holidays? this week/ });
  }

  function bankHolidaysSection() {
    return page.getByRole('region', { name: 'Bank Holidays' });
  }

  const lastEaster = () => holiday('Easter Monday', -30);
  const stAndrews = () => holiday('St Andrew’s Day', 7);
  const spring = () => holiday('Spring bank holiday', 8);
  const earlyMay = () => holiday('Early May bank holiday', 21);
  const summer = () => holiday('Summer bank holiday', 45);
  const christmas = () => holiday('Christmas Day', 100);

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    thisWeek = await thisWeekShownTo(page, venue.id);
    await answerGovUkWith({
      englandAndWales: [lastEaster(), spring(), earlyMay(), summer(), christmas()],
      scotland: [stAndrews(), spring(), summer(), christmas()],
      northernIreland: [spring(), summer(), christmas()],
    });
    const bar = await addRole(owner, venue.id, 'Bar');
    const sam = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: bar.id, email: 'sam@example.com' });
    await addShift(owner, venue, { staffMemberId: sam.id, date: stAndrews().date, startTime: '12:00', endTime: '14:00' });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, browserName, testInfo);
  });

  test("lists England and Wales' Bank Holidays in the next 30 days, and at least 3", async ({
    browserName,
  }, testInfo) => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(page.getByRole('heading', { name: 'Special Days and Bank Holidays' })).toBeVisible();
    await expect(bankHolidaysSection().getByLabel('Part of the UK')).toHaveValue('england_and_wales');
    await expect(bankHolidays()).toHaveText([shown(spring()), shown(earlyMay()), shown(summer())]);
    await screenshotCloseUp(bankHolidaysSection(), 'bank-holidays', browserName, testInfo);
  });

  test("shows Scotland's once the Owner chooses Scotland", async () => {
    await bankHolidaysSection().getByLabel('Part of the UK').selectOption('Scotland');
    await bankHolidaysSection().getByRole('button', { name: 'Save' }).click();
    await expect(bankHolidays()).toHaveText([shown(stAndrews()), shown(spring()), shown(summer())]);
  });

  test('keeps Scotland after a reload', async () => {
    await page.reload();
    await expect(bankHolidaysSection().getByLabel('Part of the UK')).toHaveValue('scotland');
  });

  test('names both of next Week\'s Bank Holidays at the top of the Rota', async () => {
    await page.goto(`/venues/${venueId}/rota/${addDays(thisWeek, 7)}`);
    await expect(bankHolidaysThisWeek()).toHaveText(
      `2 Bank Holidays this week: St Andrew’s Day, ${formatLocalDate(stAndrews().date)}; Spring bank holiday, ${formatLocalDate(spring().date)}`,
    );
  });

  test('flags each Bank Holiday by its date, without its name or closing the day', async ({ browserName }, testInfo) => {
    const day = page.getByRole('columnheader', { name: /Bank Holiday: St Andrew’s Day/ });
    await expect(day.getByRole('img', { name: 'Bank Holiday: St Andrew’s Day' })).toBeVisible();
    await expect(day).toHaveText(formatLocalDate(stAndrews().date));
    await screenshotCloseUp(page.getByRole('main'), 'rota-week', browserName, testInfo);
  });

  test('names a lone Bank Holiday in the singular', async () => {
    await page.goto(`/venues/${venueId}/rota/${addDays(thisWeek, 42)}`);
    await expect(bankHolidaysThisWeek()).toHaveText(
      `1 Bank Holiday this week: Summer bank holiday, ${formatLocalDate(summer().date)}`,
    );
  });

  test('shows no Bank Holiday note on a Week without one', async () => {
    await page.goto(`/venues/${venueId}/rota/${thisWeek}`);
    await expect(page.getByRole('heading', { name: `Week of ${formatLocalDate(thisWeek, { withYear: true })}` })).toBeVisible();
    await expect(bankHolidaysThisWeek()).toHaveCount(0);
  });
});
