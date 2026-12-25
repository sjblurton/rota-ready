import { expect, test, type BrowserContext, type Page, type Route } from '@playwright/test';
import { addDays, formatWeekRange } from '@rota-ready/shared';
import { openPageIn, phoneOptions, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  addUnavailableEveryWeek,
  changeShift,
  createVenue,
  logIn,
  putVenueOnPlan,
  setStaffMemberHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Long List';

type Time = { day: number; startTime: string; endTime: string };

const WEDNESDAY = 2;
const THURSDAY = 3;
const FRIDAY = 4;
const SATURDAY = 5;
const TUESDAY = 1;

function on(day: number, startTime: string, endTime: string): Time {
  return { day, startTime, endTime };
}

const STAFF = [
  {
    name: 'Dan Price',
    email: 'dan@example.com',
    maximumHours: 10,
    unavailable: { days: 'wednesday', time: 'all_day' },
    shifts: [on(WEDNESDAY, '10:00', '18:00'), on(FRIDAY, '10:00', '18:00')],
  },
  {
    name: 'Ellie Ward',
    email: 'ellie@example.com',
    maximumHours: null,
    unavailable: { days: 'every_day', time: 'after', startsAt: '22:00' },
    shifts: [on(TUESDAY, '14:00', '23:30'), on(WEDNESDAY, '07:00', '15:00'), on(SATURDAY, '14:00', '23:00')],
  },
  {
    name: 'Kit Morgan',
    email: null,
    maximumHours: 15,
    unavailable: { days: 'every_day', time: 'before', endsAt: '12:00' },
    shifts: [on(WEDNESDAY, '09:00', '15:00'), on(FRIDAY, '17:00', '23:30'), on(SATURDAY, '08:00', '15:00')],
  },
  {
    name: 'Priya Shah',
    email: 'priya@example.com',
    maximumHours: 20,
    unavailable: { days: 'thursday', time: 'after', startsAt: '22:00' },
    shifts: [on(THURSDAY, '15:00', '23:30'), on(FRIDAY, '08:00', '18:00'), on(SATURDAY, '09:00', '19:00')],
  },
] as const;

test.describe.serial('Publish and Send Updates on a phone', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let week: string;
  let dates: string;
  let kitsShift: Awaited<ReturnType<typeof addShift>>;

  function dialog() {
    return page.getByRole('alertdialog');
  }

  function bar() {
    return page.getByRole('region', { name: 'Rota actions' });
  }

  function back() {
    return dialog().getByRole('button', { name: 'Back' });
  }

  async function holdBack(path: string) {
    const { promise: gate, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    const asked: string[] = [];
    const handle = async (route: Route) => {
      asked.push(route.request().url());
      await gate;
      await route.fallback();
    };
    await page.route(path, handle);
    return { asked, release };
  }

  async function reopenAndLetTheRotaLoad() {
    const loaded = page.waitForResponse((response) => response.url().endsWith(`/rotas/${week}`));
    await bar().getByRole('button', { name: 'Publish' }).click();
    await (await loaded).finished();
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 250)));
  }

  async function changeKitsEnd(endsAt: Date) {
    await changeShift(owner, { venueId, shift: kitsShift, changes: { endsAt: endsAt.toISOString() } });
    await page.reload();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    await putVenueOnPlan(venueId, 'preview');
    context = await browser.newContext(phoneOptions(browser));
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    const thisWeek = await thisWeekShownTo(page, venueId);
    week = addDays(thisWeek, 14);
    const range = formatWeekRange(week, { today: thisWeek });
    dates = `${range.first} to ${range.last}`;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    for (const { name, email, maximumHours, unavailable, shifts } of STAFF) {
      const staffMember = await addStaffMember(owner, venueId, {
        name,
        roleId: chef.id,
        ...(email && { email }),
      });
      if (maximumHours) {
        await setStaffMemberHours(owner, {
          venueId,
          staffMemberId: staffMember.id,
          hours: { targetHours: null, maximumHours },
        });
      }
      await addUnavailableEveryWeek(owner, { venueId, staffMemberId: staffMember.id, entry: unavailable });
      for (const { day, startTime, endTime } of shifts) {
        const shift = await addShift(owner, venue, {
          staffMemberId: staffMember.id,
          date: addDays(week, day),
          startTime,
          endTime,
        });
        if (name === 'Kit Morgan' && day === WEDNESDAY) {
          kitsShift = shift;
        }
      }
    }
    await page.goto(`/venues/${venueId}/rota/${week}`);
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('asks on a full screen, with 12 warnings grouped under each name', async ({ browserName }, testInfo) => {
    await bar().getByRole('button', { name: 'Publish' }).click();
    await expect(dialog()).toHaveAccessibleName('Publish this Rota?');
    await expect(dialog()).toContainText(dates);
    await expect(dialog().getByRole('heading', { name: '12 warnings' })).toBeVisible();
    await expect(dialog().getByRole('list', { name: 'Open warnings' }).getByRole('heading')).toHaveText(
      STAFF.map(({ name }) => name),
    );
    await screenshotStep(page, { browserName, testInfo });
  });

  test('takes each name out of its lines', async () => {
    const warnings = dialog().getByRole('list', { name: 'Open warnings' });
    await expect(warnings.locator('li li')).toHaveCount(12);
    for (const { name } of STAFF) {
      await expect(warnings.locator('li li').filter({ hasText: name })).toHaveCount(0);
    }
  });

  test('scrolls the whole page, with Publish in reach and no Cancel', async ({ browserName }, testInfo) => {
    const warnings = dialog().getByRole('list', { name: 'Open warnings' });
    expect(await warnings.evaluate((list) => list.scrollHeight - list.clientHeight)).toBe(0);
    await expect(dialog().getByRole('button', { name: 'Publish', exact: true })).toBeInViewport({ ratio: 1 });
    await expect(dialog().getByRole('button', { name: 'Cancel' })).toHaveCount(0);
    await dialog()
      .getByRole('link', { name: /How does this work/ })
      .scrollIntoViewIfNeeded();
    await expect(dialog().getByRole('button', { name: 'Publish', exact: true })).toBeInViewport({ ratio: 1 });
    await screenshotCloseUp(dialog(), { name: 'warnings-end', browserName, testInfo });
  });

  test('says when Publish fails after the back arrow left it', async () => {
    const publish = `**/rotas/${week}/publish`;
    await page.route(publish, (route) => route.fulfill({ status: 500, json: { code: 'internal_error' } }));
    const held = await holdBack(publish);
    await dialog().getByRole('button', { name: 'Publish', exact: true }).click();
    await back().click();
    await expect(dialog()).toHaveCount(0);
    held.release();
    await expect(page.locator('[data-sonner-toast]')).toBeVisible();
    await expect(bar().getByRole('button', { name: 'Publish' })).toBeEnabled();
    await page.unroute(publish);
    await page.reload();
  });

  test('cannot send Publish twice by leaving and opening it again', async () => {
    const held = await holdBack(`**/rotas/${week}/publish`);
    await bar().getByRole('button', { name: 'Publish' }).click();
    await dialog().getByRole('button', { name: 'Publish', exact: true }).click();
    await back().click();
    await reopenAndLetTheRotaLoad();
    await expect(dialog().getByRole('button', { name: 'Publish', exact: true })).toBeDisabled();
    await back().click();
    await expect(dialog()).toHaveCount(0);
    expect(held.asked).toHaveLength(1);
    held.release();
  });

  test('opens the result again once Publish succeeds after the back arrow left it', async ({
    browserName,
  }, testInfo) => {
    await expect(dialog()).toHaveAccessibleName('Published this Rota');
    await expect(dialog()).toContainText(dates);
    await screenshotStep(page, { browserName, testInfo });
  });

  test('lists who to send to before who was emailed, and says so once', async () => {
    await expect(dialog().getByRole('heading', { level: 3 })).toHaveText(['Send these yourself', 'Emailed']);
    await expect(dialog().getByRole('list', { name: 'Send these yourself' }).getByRole('listitem')).toHaveText([
      'Kit MorganNo emailCopy link',
    ]);
    await expect(dialog().getByRole('list', { name: 'Emailed' }).getByRole('listitem')).toHaveText([
      'Dan PriceSent',
      'Ellie WardSent',
      'Priya ShahSent',
    ]);
    await expect(dialog().getByRole('alert')).toHaveCount(0);
    await dialog().getByRole('button', { name: 'Done' }).click();
    await expect(dialog()).toHaveCount(0);
  });

  test('asks before Send Updates on a full screen', async ({ browserName }, testInfo) => {
    await changeKitsEnd(new Date(Date.parse(kitsShift.endsAt) + 3_600_000));
    await bar().getByRole('button', { name: 'Send Updates' }).click();
    await expect(dialog()).toHaveAccessibleName('Send updates for this Rota?');
    await expect(dialog()).toContainText(dates);
    await expect(dialog().getByRole('button', { name: 'Cancel' })).toHaveCount(0);
    await screenshotStep(page, { browserName, testInfo });
  });

  test('opens the result, with what changed, after the back arrow left Send Updates', async ({
    browserName,
  }, testInfo) => {
    const held = await holdBack(`**/rotas/${week}/send-updates`);
    await dialog().getByRole('button', { name: 'Send Updates' }).click();
    await back().click();
    await expect(dialog()).toHaveCount(0);
    held.release();
    await expect(dialog()).toHaveAccessibleName('Sent updates for this Rota');
    await expect(dialog().getByRole('list', { name: 'Send these yourself' }).getByRole('listitem')).toContainText(
      '09:00–16:00: was 09:00–15:00',
    );
    await screenshotStep(page, { browserName, testInfo });
    await dialog().getByRole('button', { name: 'Done' }).click();
    await expect(dialog()).toHaveCount(0);
  });

  test('asks about Discard changes for this Rota, with its dates', async ({ browserName }, testInfo) => {
    await changeKitsEnd(new Date(Date.parse(kitsShift.endsAt) + 7_200_000));
    await bar().getByRole('button', { name: 'More' }).click();
    await page.getByRole('button', { name: 'Discard changes' }).click();
    const question = page.getByRole('alertdialog', { name: 'Discard unsent changes for this Rota?' });
    await expect(question).toContainText(dates);
    await screenshotStep(page, { browserName, testInfo });
    await question.getByRole('button', { name: 'Cancel' }).click();
  });
});
