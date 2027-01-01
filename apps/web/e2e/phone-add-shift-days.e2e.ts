import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { expectTime, openJourneyPage, phoneOptions, pickTime, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  addUnavailableEveryWeek,
  createVenue,
  logIn,
  setOpeningHours,
  signUpOwner,
  staffMemberNamed,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Plough';
const staffName = 'Priya Shah';

test.describe.serial('Adding the same Shift on several days on a phone', () => {
  let page: Page;
  let owner: Owner;
  let week: string;
  let venueId: string;

  const dayOfWeek = (day: number) => formatLocalDate(addDays(week, day));
  const [MONDAY, TUESDAY, WEDNESDAY, THURSDAY, FRIDAY, SATURDAY, SUNDAY] = [0, 1, 2, 3, 4, 5, 6];

  function dialog() {
    return page.getByRole('dialog', { name: 'Add a Shift' });
  }

  function dayButton(day: number) {
    return dialog()
      .getByRole('group', { name: 'Days' })
      .getByRole('button', { name: new RegExp(`^${dayOfWeek(day)}`) });
  }

  function shiftButton(day: number, times: string) {
    return page.getByRole('button', {
      name: new RegExp(`^Edit ${staffName}'s Shift on ${dayOfWeek(day)}, ${times}`),
    });
  }

  async function openAddShift(day: number) {
    await page.getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${dayOfWeek(day)}`) }).click();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    const role = await addRole(owner, { venueId: venue.id, name: 'Chef' });
    const priya = await addStaffMember(owner, venue.id, { name: staffName, roleId: role.id });
    await setOpeningHours(owner, venue.id, {
      weekdays: [2, 3, 4, 5, 6, 7],
      periods: [{ opensAt: '09:00', closesAt: '23:00' }],
    });
    await addUnavailableEveryWeek(owner, {
      venueId: venue.id,
      staffMemberId: priya.id,
      entry: { days: 'sunday', time: 'all_day' },
    });
    venueId = venue.id;
    page = await openJourneyPage(browser, phoneOptions(browser));
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venue.id), 7);
    for (const [day, startTime, endTime] of [
      [THURSDAY, '10:00', '18:00'],
      [FRIDAY, '15:00', '23:00'],
    ] as const) {
      await addShift(owner, venue, { staffMemberId: priya.id, date: addDays(week, day), startTime, endTime });
    }
    await page.goto(`/venues/${venue.id}/rota/${week}`);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('keeps a taken time tappable once a free day is picked too, and names the taken day', async ({
    browserName,
  }, testInfo) => {
    await openAddShift(TUESDAY);
    await dayButton(THURSDAY).click();
    const chip = dialog().getByRole('button', { name: '10:00 to 18:00', exact: true });
    await chip.click();
    await dayButton(WEDNESDAY).click();

    await expect(chip).toBeEnabled();
    await dialog().locator('[data-shift-warnings]').getByRole('button', { expanded: false }).click();
    await expect(
      dialog()
        .locator('[data-shift-warnings]')
        .getByText(`${dayOfWeek(THURSDAY)} won't be added.`),
    ).toContainText('Priya already has 10:00 to 18:00.');
    await expect(dayButton(SUNDAY)).toContainText('Off');
    await expect(dayButton(MONDAY)).toContainText('Closed');
    await expect(dialog().getByRole('button', { name: 'Add 2 Shifts' })).toBeEnabled();
    await screenshotCloseUp(dialog(), { name: 'several-days', browserName, testInfo });
  });

  test('adds the free days and says which day was not added', async () => {
    await dialog().getByRole('button', { name: 'Add 2 Shifts' }).click();

    await expect(dialog()).toHaveCount(0);
    const toast = page.locator('[data-sonner-toast]').filter({ hasText: '2 Shifts added' });
    await expect(toast).toContainText(`${dayOfWeek(TUESDAY)} and ${dayOfWeek(WEDNESDAY)}`);
    await expect(toast).toContainText(`Not added: ${dayOfWeek(THURSDAY)} (Priya already has 10:00 to 18:00)`);
    await expect(shiftButton(TUESDAY, '10:00–18:00')).toBeVisible();
    await expect(shiftButton(WEDNESDAY, '10:00–18:00')).toBeVisible();
  });

  test('lists when each picked day ends for a Shift to close, leaving out a closed day', async ({
    browserName,
  }, testInfo) => {
    await openAddShift(SATURDAY);
    await dayButton(SUNDAY).click();
    await dayButton(MONDAY).click();
    await dialog()
      .getByRole('button', { name: /to close/ })
      .click();

    await expect(dialog().getByText('Each day ends at its close plus Close-down Time.')).toBeVisible();
    await expect(dialog().getByText(/^Ends /)).toContainText('at 00:00 next day');
    await dialog().locator('[data-shift-warnings]').getByRole('button', { expanded: false }).click();
    await expect(
      dialog()
        .locator('[data-shift-warnings]')
        .getByText(`${dayOfWeek(MONDAY)} won't be added.`),
    ).toContainText("Closed on Mondays, so there's no close to end at.");
    await expect(dialog().locator('[data-shift-warnings]').getByText(`${staffName} is Unavailable`)).toBeVisible();
    await screenshotCloseUp(dialog(), { name: 'until-close-days', browserName, testInfo });
  });

  test('says which days are unconfirmed when the answer is lost, and adds them once', async ({
    browserName,
  }, testInfo) => {
    await page.route('**/shift-days', async (route) => {
      await route.fetch();
      await route.abort('failed');
    });
    await dialog().getByRole('button', { name: 'Add 2 Shifts' }).click();

    await expect(dialog().getByText("We couldn't confirm whether these were added")).toContainText(
      `${dayOfWeek(SATURDAY)} and ${dayOfWeek(SUNDAY)}`,
    );
    await expect(dialog().getByRole('button', { name: 'Try again', exact: true })).toBeInViewport({ ratio: 1 });
    await expect(dialog().getByText("won't be added")).toHaveCount(0);
    await screenshotCloseUp(dialog(), { name: 'unconfirmed', browserName, testInfo });
    await page.unroute('**/shift-days');
    await page.context().setOffline(true);
    await dialog().getByRole('button', { name: 'Try again', exact: true }).click();

    await expect(dialog().getByText("We couldn't confirm whether these were added")).toBeVisible();
    await expect(dialog().getByText('nothing was added')).toHaveCount(0);
    await page.context().setOffline(false);
    await dialog().getByRole('button', { name: 'Try again', exact: true }).click();

    await expect(dialog()).toHaveCount(0);
    await expect(page.locator('[data-sonner-toast]').filter({ hasText: '2 Shifts added' }).last()).toBeVisible();
    await expect(shiftButton(SATURDAY, '15:00–close')).toHaveCount(1);
    await expect(shiftButton(SUNDAY, '15:00–close')).toHaveCount(1);
  });

  test('drops the unconfirmed message once the form changes, and shows the days it saved', async () => {
    week = addDays(week, 7);
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await openAddShift(TUESDAY);
    await dayButton(WEDNESDAY).click();
    await dialog().getByRole('button', { name: '10:00 to 18:00', exact: true }).click();
    await page.route('**/shift-days', async (route) => {
      await route.fetch();
      await route.abort('failed');
    });
    await dialog().getByRole('button', { name: 'Add 2 Shifts' }).click();
    await expect(dialog().getByRole('button', { name: 'Try again', exact: true })).toBeVisible();
    await page.unroute('**/shift-days');
    await dialog().getByLabel('Notes (optional)').fill('Open up');

    await expect(dialog().getByRole('button', { name: 'Try again', exact: true })).toHaveCount(0);
    await expect(dialog().getByText("We couldn't confirm whether these were added")).toHaveCount(0);
    await expect(dayButton(TUESDAY)).toContainText('Shift');
    await expect(dayButton(WEDNESDAY)).toContainText('Shift');
  });

  test('locks the form while several days save, so a failure is still shown', async () => {
    week = addDays(week, 7);
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await openAddShift(TUESDAY);
    await dayButton(WEDNESDAY).click();
    await dialog().getByRole('button', { name: '10:00 to 18:00', exact: true }).click();
    const answer = Promise.withResolvers<boolean>();
    await page.route('**/shift-days', async (route) => {
      await answer.promise;
      await route.abort('failed');
    });
    await dialog().getByRole('button', { name: 'Add 2 Shifts' }).click();

    for (const locked of [
      dialog().getByLabel('Notes (optional)'),
      dialog().getByLabel('Role', { exact: true }),
      dialog().getByLabel('Start hour'),
      dialog().getByRole('checkbox', { name: 'Until close' }),
      dialog().getByRole('button', { name: '10:00 to 18:00', exact: true }),
      dayButton(THURSDAY),
    ]) {
      await expect(locked).toBeDisabled();
    }
    answer.resolve(true);

    await expect(dialog().getByRole('button', { name: 'Try again', exact: true })).toBeVisible();
    await expect(dayButton(THURSDAY)).toBeEnabled();
    await page.unroute('**/shift-days');
  });

  test('keeps the times when a second day is picked before the taken times arrive', async () => {
    week = addDays(week, 7);
    await page.goto(`/venues/${venueId}/rota/${week}`);
    const thursdayCell = new RegExp(`^Add Shift for ${staffName}, ${dayOfWeek(THURSDAY)}`);
    await expect(page.getByRole('button', { name: thursdayCell })).toBeVisible();
    const priya = await staffMemberNamed(owner, { venueId, name: staffName });
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: priya.id, date: addDays(week, THURSDAY), startTime: '10:00', endTime: '18:00' },
    );
    const busyTimes = Promise.withResolvers<boolean>();
    await page.route('**/busy-times/**', async (route) => {
      await busyTimes.promise;
      await route.continue();
    });
    await openAddShift(TUESDAY);
    await dayButton(THURSDAY).click();
    await dayButton(TUESDAY).click();
    await pickTime(dialog(), 'Start', '12:00');
    await dayButton(FRIDAY).click();
    const answered = page.waitForResponse((response) => response.url().includes('/busy-times/'));
    busyTimes.resolve(true);
    await answered;

    await expectTime(dialog(), 'Start', '12:00');
    await page.unroute('**/busy-times/**');
  });
});
