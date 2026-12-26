import { addDays, formatLocalDate, type Shift } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import {
  openJourneyPage,
  openPageIn,
  phoneOptions,
  screenshotCloseUp,
  screenshotStep,
  waitForAnimations,
} from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  changeShift,
  createVenue,
  deleteShift,
  firstDepartmentPath,
  logIn,
  publishWeek,
  signUpOwner,
  thisWeekShownTo,
  weekHeadingName,
  type Owner,
} from './seed';

const venueName = 'The Plough';

test.describe.serial('Discarding the unsent changes to a Published Rota', () => {
  let page: Page;
  let phoneContext: BrowserContext | undefined;
  let phone: Page;
  let screenshotted: Page;
  let owner: Owner;
  let venue: { id: string; timeZone: string };
  let computerWeek: string;
  let phoneWeek: string;
  const staff = new Map<string, string>();
  const shifts = new Map<string, Shift>();

  async function addPublishedWeek(week: string) {
    const planned = [
      { name: 'Sam Jones', date: week },
      { name: 'Jo Bloggs', date: addDays(week, 1) },
      { name: 'Kim Lee', date: addDays(week, 2) },
    ];
    for (const { name, date } of planned) {
      const staffMemberId = staff.get(name) ?? '';
      const shift = await addShift(owner, venue, { staffMemberId, date, startTime: '09:00', endTime: '17:00' });
      shifts.set(`${week} ${name}`, shift);
    }
    await publishWeek(owner, { venueId: venue.id, weekStart: week });
  }

  async function changeEverything(week: string) {
    const shiftOf = (name: string) => shifts.get(`${week} ${name}`) as Shift;
    const sams = shiftOf('Sam Jones');
    await changeShift(owner, {
      venueId: venue.id,
      shift: sams,
      changes: { startsAt: new Date(Date.parse(sams.startsAt) + 3 * 60 * 60 * 1000).toISOString() },
    });
    await deleteShift(owner, { venueId: venue.id, shift: shiftOf('Jo Bloggs') });
    await addShift(owner, venue, {
      staffMemberId: staff.get('Jo Bloggs') ?? '',
      date: addDays(week, 4),
      startTime: '18:00',
      endTime: '23:00',
    });
    const rows = `${await firstDepartmentPath(owner, venue.id)}/rotas/${week}/rows`;
    for (const name of ['Kim Lee', 'Ana Ruiz']) {
      const removed = await owner.api.delete(`${rows}/${staff.get(name) ?? ''}`);
      expect(removed.ok()).toBe(true);
    }
  }

  async function holdNextRead(target: Page, week: string) {
    const waiting = Promise.withResolvers<undefined>();
    const released = Promise.withResolvers<undefined>();
    const answered = Promise.withResolvers<undefined>();
    await target.route(
      `**/rotas/${week}`,
      async (route) => {
        const response = await route.fetch();
        waiting.resolve(undefined);
        await released.promise;
        await route.fulfill({ response }).catch(() => undefined);
        answered.resolve(undefined);
      },
      { times: 1 },
    );
    return {
      isWaiting: waiting.promise,
      release: async () => {
        released.resolve(undefined);
        await answered.promise;
      },
    };
  }

  async function openWeek(shown: Page, week: string) {
    await shown.goto(`/venues/${venue.id}/rota/${week}`);
    await expect(shown.getByRole('heading', { name: weekHeadingName(week) })).toBeVisible();
  }

  function question(shown: Page) {
    return shown.getByRole('alertdialog', { name: /^Discard unsent changes/ });
  }

  function row(name: string) {
    return page.getByRole('table', { name: 'Rota' }).getByRole('row', { name });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    const floor = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    for (const name of ['Sam Jones', 'Jo Bloggs', 'Kim Lee', 'Ana Ruiz']) {
      const email = `${name.split(' ', 1).join('').toLowerCase()}@example.com`;
      const added = await addStaffMember(owner, venue.id, { name, roleId: floor.id, email });
      staff.set(name, added.id);
    }
    page = await openJourneyPage(browser);
    screenshotted = page;
    await logIn(page, owner, venueName);
    computerWeek = addDays(await thisWeekShownTo(page, venue.id), 14);
    phoneWeek = addDays(computerWeek, 7);
    await addPublishedWeek(computerWeek);
    await addPublishedWeek(phoneWeek);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(screenshotted, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await phoneContext?.close();
    await page.close();
    await owner.api.dispose();
  });

  test('offers nothing to discard straight after Publish', async () => {
    await openWeek(page, computerWeek);
    await expect(row('Sam Jones')).toContainText('09:00–17:00');
    await expect(page.getByRole('button', { name: 'Discard changes' })).toHaveCount(0);
  });

  test('asks first, saying what will be lost, once Shifts have changed', async ({ browserName }, testInfo) => {
    await changeEverything(computerWeek);
    await page.reload();
    await expect(row('Sam Jones')).toContainText('12:00–17:00');
    await page.getByRole('button', { name: 'Discard changes' }).click();
    const day = (offset: number) => formatLocalDate(addDays(computerWeek, offset));
    await expect(question(page).getByRole('listitem')).toHaveText([
      `Put back: Sam Jones, ${day(0)}, 09:00–17:00 (now Sam Jones, ${day(0)}, 12:00–17:00)`,
      `Bring back: Jo Bloggs, ${day(1)}, 09:00–17:00`,
      `Bring back: Kim Lee, ${day(2)}, 09:00–17:00`,
      `Delete: Jo Bloggs, ${day(4)}, 18:00–23:00`,
      'Ana Ruiz goes back on the Rota',
      'Kim Lee goes back on the Rota',
    ]);
    await waitForAnimations(question(page));
    await screenshotCloseUp(question(page), { name: 'question', browserName, testInfo });
  });

  test('changes nothing when the Owner cancels', async () => {
    await question(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Discard changes' })).toBeFocused();
    await expect(row('Sam Jones')).toContainText('12:00–17:00');
  });

  test('keeps asking when the change that got it refused has been undone', async () => {
    await page.route(
      '**/discard-changes',
      (route) =>
        route.request().method() === 'POST'
          ? route.fulfill({ status: 409, json: { code: 'shift_out_of_date' } })
          : route.fallback(),
      { times: 2 },
    );
    await page.getByRole('button', { name: 'Discard changes' }).click();
    await question(page).getByRole('button', { name: 'Discard changes' }).click();
    await expect(question(page)).toContainText('The Rota changed since you looked, so nothing was discarded.');
    await expect(question(page).getByRole('listitem')).toHaveCount(6);
    await question(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(question(page)).toBeHidden();
  });

  test('asks again, discarding nothing, when the Rota has changed since the question', async () => {
    await page.getByRole('button', { name: 'Discard changes' }).click();
    await expect(question(page).getByRole('listitem')).toHaveCount(6);
    await addShift(owner, venue, {
      staffMemberId: staff.get('Sam Jones') ?? '',
      date: addDays(computerWeek, 3),
      startTime: '10:00',
      endTime: '14:00',
    });
    await question(page).getByRole('button', { name: 'Discard changes' }).click();
    await expect(question(page)).toContainText('The Rota changed since you looked, so nothing was discarded.');
    await expect(question(page).getByRole('listitem')).toHaveCount(7);
  });

  test('puts the Rota back to what staff were last told, with nothing left to send', async () => {
    await question(page).getByRole('button', { name: 'Discard changes' }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(row('Sam Jones')).toContainText('09:00–17:00');
    await expect(row('Jo Bloggs')).toContainText('09:00–17:00');
    await expect(row('Jo Bloggs')).not.toContainText('18:00');
    await expect(row('Kim Lee')).toContainText('09:00–17:00');
    await expect(row('Ana Ruiz')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send Updates' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Discard changes' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: weekHeadingName(computerWeek) })).toBeFocused();
  });

  test('shows the Rota as it now is, though a read from before the discard is still on its way', async () => {
    const week = addDays(computerWeek, 14);
    await addPublishedWeek(week);
    await changeEverything(week);
    await openWeek(page, week);
    const held = await holdNextRead(page, week);
    await page.getByRole('button', { name: 'Discard changes' }).click();
    await held.isWaiting;
    await question(page).getByRole('button', { name: 'Discard changes' }).click();
    await expect(question(page)).toBeHidden();
    await expect(page.getByRole('button', { name: 'Discard changes' })).toHaveCount(0);
    await held.release();
    await expect(page.getByRole('button', { name: 'Send Updates' })).toHaveCount(0);
  });

  test('says nothing can go back when every change is to a Shift that has started', async ({
    browserName,
  }, testInfo) => {
    const lastWeek = addDays(computerWeek, -21);
    await addPublishedWeek(lastWeek);
    await deleteShift(owner, { venueId: venue.id, shift: shifts.get(`${lastWeek} Sam Jones`) as Shift });
    await openWeek(page, lastWeek);
    await page.getByRole('button', { name: 'Discard changes' }).click();
    const notice = page.getByRole('alertdialog', { name: 'Nothing can go back' });
    await expect(notice).toContainText(`Can't go back, it has started: Sam Jones, ${formatLocalDate(lastWeek)}`);
    await waitForAnimations(notice);
    await screenshotCloseUp(notice, { name: 'nothing', browserName, testInfo });
    await notice.getByRole('button', { name: 'Close' }).click();
    await expect(notice).toBeHidden();
    await expect(page.getByRole('button', { name: 'Send Updates' })).toBeVisible();
  });

  test('puts it in More on a phone, and asks the same question', async ({ browser, browserName }, testInfo) => {
    await changeEverything(phoneWeek);
    phoneContext = await browser.newContext({ ...phoneOptions(browser), reducedMotion: 'reduce' });
    phone = await openPageIn(phoneContext);
    screenshotted = phone;
    await logIn(phone, owner, venueName);
    await openWeek(phone, phoneWeek);
    await phone.getByRole('region', { name: 'Rota actions' }).getByRole('button', { name: 'More' }).click();
    const more = phone.getByRole('dialog', { name: 'More' });
    await expect(more.getByRole('button', { name: 'Discard changes' })).toBeVisible();
    await screenshotStep(phone, { browserName, testInfo, name: 'more', viewportOnly: true });
    await more.getByRole('button', { name: 'Discard changes' }).click();
    await expect(question(phone).getByRole('listitem')).toHaveCount(6);
    await expect(phone.getByRole('dialog', { includeHidden: true })).toHaveCount(0);
    await waitForAnimations(question(phone));
    await screenshotCloseUp(question(phone), { name: 'question', browserName, testInfo });
  });

  test('clears the unsent changes on the phone too', async () => {
    await question(phone).getByRole('button', { name: 'Discard changes' }).click();
    await expect(phone.getByRole('alertdialog')).toBeHidden();
    const bar = phone.getByRole('region', { name: 'Rota actions' });
    await expect(bar.getByRole('button', { name: 'Send Updates' })).toHaveCount(0);
    await bar.getByRole('button', { name: 'More' }).click();
    const more = phone.getByRole('dialog', { name: 'More' });
    await expect(more.getByRole('button', { name: 'Add someone to the Rota' })).toBeVisible();
    await expect(more.getByRole('button', { name: 'Discard changes' })).toHaveCount(0);
    await phone.keyboard.press('Escape');
    await expect(more).toBeHidden();
  });
});
