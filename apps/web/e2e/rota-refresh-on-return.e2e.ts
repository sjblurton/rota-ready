import { expect, test, type Browser, type Page, type Route } from '@playwright/test';
import { addDays, daysBetween, formatLocalDate } from '@rota-ready/shared';
import { fastForwardOnceApiIsIdle, openJourneyPage, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  changeShift,
  deleteShift,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  markSeenAsStaffMember,
  signUpOwner,
  staffLinkOf,
  thisWeekShownTo,
  type Owner,
} from './seed';

const rotaWeekUrl = /\/rota\/\d{4}-\d{2}-\d{2}$/;

function isRotaRequest(url: URL) {
  return /\/departments\/[^/]+\/rotas\/\d{4}-\d{2}-\d{2}$/.test(url.pathname);
}

test.describe.serial('Refreshing a Published Rota when the Owner comes back to it', () => {
  let page: Page;
  let owner: Owner;
  let week: string;
  let samsLink: string;
  let tuesdayShiftId: string;
  let wednesdayShiftId: string;
  function rotaCell(day: string) {
    return page
      .getByRole('table', { name: 'Rota' })
      .getByRole('row', { name: 'Sam Jones' })
      .getByRole('cell')
      .nth(1 + daysBetween({ from: week, to: day }));
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: 'The Rose & Crown', timeZone: 'Europe/London' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, 'The Rose & Crown');
    week = addDays(await thisWeekShownTo(page, venue.id), 14);
    const floor = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    const sam = await addStaffMember(owner, venue.id, {
      name: 'Sam Jones',
      roleId: floor.id,
      email: 'sam@example.com',
    });
    const shiftOn = (date: string) =>
      addShift(owner, venue, { staffMemberId: sam.id, date, startTime: '10:00', endTime: '16:00' });
    tuesdayShiftId = (await shiftOn(addDays(week, 1))).id;
    wednesdayShiftId = (await shiftOn(addDays(week, 2))).id;
    await publishWeek(owner, { venueId: venue.id, weekStart: week });
    samsLink = await staffLinkOf(owner, { venueId: venue.id, staffMemberId: sam.id });
    await page.goto(`/venues/${venue.id}/rota/${week}`);
    await expect(rotaCell(addDays(week, 1))).toContainText('10:00–16:00');
    await page
      .getByRole('button', { name: /^Edit Sam Jones's Shift/ })
      .first()
      .click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Cancel' }).click();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('shows an answer given while the tab was hidden as soon as the Owner returns, without the 30-second timer', async () => {
    await fastForwardOnceApiIsIdle(page, 5000);
    await setTabVisibility(page, 'hidden');
    await markSeenAsStaffMember(owner, {
      staffLink: samsLink,
      shiftId: tuesdayShiftId,
    });
    await expect(rotaCell(addDays(week, 1))).not.toContainText('Seen');
    await setTabVisibility(page, 'visible');
    await expect(rotaCell(addDays(week, 1))).toContainText('Seen');
  });

  test('shows an answer given while the Owner was on the Staff page when they come back, keeping the saved Rota on screen meanwhile', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByRole('heading', { name: 'Staff', exact: true })).toBeVisible();
    await markSeenAsStaffMember(owner, {
      staffLink: samsLink,
      shiftId: wednesdayShiftId,
    });
    await fastForwardOnceApiIsIdle(page, 5000);
    let release: (() => void) | undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    const heldRequests: Route[] = [];
    await page.route(
      (url) => isRotaRequest(url),
      async (route) => {
        heldRequests.push(route);
        await held;
        await route.continue();
      },
    );
    await page.getByRole('tab', { name: 'Rota' }).click();
    await page.waitForURL(rotaWeekUrl);
    await expect(rotaCell(addDays(week, 2))).toContainText('10:00–16:00');
    await expect(rotaCell(addDays(week, 2))).not.toContainText('Seen');
    await expect.poll(() => heldRequests.length).toBeGreaterThan(0);
    release?.();
    await expect(rotaCell(addDays(week, 2))).toContainText('Seen');
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test('sends no Rota request when the Owner opens an Add or Edit Shift dialog', async () => {
    await fastForwardOnceApiIsIdle(page, 5000);
    const rotaRequests: string[] = [];
    page.on('request', (request) => {
      if (isRotaRequest(new URL(request.url()))) {
        rotaRequests.push(request.url());
      }
    });
    await page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(addDays(week, 4))}` }).click();
    const shiftDialog = page.getByRole('dialog', { name: 'Add a Shift' });
    await expect(shiftDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(shiftDialog).toBeHidden();
    const secondDayOfWeek = addDays(week, 1);
    await page
      .getByRole('button', { name: new RegExp(`^Edit Sam Jones's Shift on ${formatLocalDate(secondDayOfWeek)}`) })
      .click();
    const editDialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(editDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(editDialog).toBeHidden();
    await fastForwardOnceApiIsIdle(page, 1000);
    expect(rotaRequests).toEqual([]);
  });
});

test.describe.serial('when a Published Shift is answered while the Owner types in it', () => {
  let shown: PublishedShift;

  test.beforeAll(async ({ browser, baseURL }) => {
    shown = await openPublishedShift(browser, baseURL);
    const { page, owner, venueId, shift } = shown;
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)').fill('Bring the keys');
    await fastForwardOnceApiIsIdle(page, 5000);
    await setTabVisibility(page, 'hidden');
    const staffLink = await staffLinkOf(owner, { venueId, staffMemberId: shift.staffMemberId });
    await markSeenAsStaffMember(owner, { staffLink, shiftId: shift.id });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(shown.page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await closePublishedShift(shown);
  });

  test('a refresh keeps Edit Shift open with the note', async () => {
    const { page } = shown;
    const refreshed = page.waitForResponse((response) => isRotaRequest(new URL(response.url())));
    await setTabVisibility(page, 'visible');
    await refreshed;
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(dialog.getByLabel('Notes (optional)')).toHaveValue('Bring the keys');
  });

  test('Cancel asks about the unsaved note', async () => {
    await shown.page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Cancel' }).click();
    const discard = shown.page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' });
    await expect(discard).toBeVisible();
  });

  test('Discard changes closes Edit Shift', async () => {
    await shown.page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click();
    await expect(shown.page.getByRole('dialog', { name: 'Edit Shift' })).toBeHidden();
  });

  test('the Rota shows Seen', async () => {
    await expect(shown.page.getByRole('table', { name: 'Rota' })).toContainText('Seen');
  });
});

test.describe.serial('when a Published Shift changes while the Owner types in it and the Rota refreshes', () => {
  let shown: PublishedShift;

  test.beforeAll(async ({ browser, baseURL }) => {
    shown = await openPublishedShift(browser, baseURL);
    const { page, owner, venueId, shift } = shown;
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByLabel('Notes (optional)').fill('Mine');
    await changeShift(owner, { venueId, shift, changes: { notes: 'Theirs' } });
    await fastForwardOnceApiIsIdle(page, 5000);
    await setTabVisibility(page, 'hidden');
    const refreshed = page.waitForResponse((response) => isRotaRequest(new URL(response.url())));
    await setTabVisibility(page, 'visible');
    await refreshed;
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(shown.page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await closePublishedShift(shown);
  });

  test('Save after a refresh says what they changed', async () => {
    await shown.page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Save changes' }).click();
    await expect(shown.page.getByRole('alertdialog', { name: 'Someone else changed this Shift' })).toContainText(
      'Notes: Theirs (was no notes)',
    );
  });

  test('OK leaves the note in Edit Shift', async () => {
    await shown.page.getByRole('alertdialog').getByRole('button', { name: 'OK' }).click();
    const dialog = shown.page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(dialog.getByLabel('Notes (optional)')).toHaveValue('Mine');
  });
});

test.describe.serial('when a Published Shift is deleted elsewhere', () => {
  let shown: PublishedShift;

  test.beforeAll(async ({ browser, baseURL }) => {
    shown = await openPublishedShift(browser, baseURL);
    const { page, owner, venueId, shift } = shown;
    await page.keyboard.press('Escape');
    await deleteShift(owner, { venueId, shift });
    await fastForwardOnceApiIsIdle(page, 5000);
    await setTabVisibility(page, 'hidden');
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(shown.page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await closePublishedShift(shown);
  });

  test('a refresh removes the deleted Shift', async () => {
    await setTabVisibility(shown.page, 'visible');
    await expect(shown.page.getByRole('button', { name: /^Edit Sam Jones's Shift/ })).toHaveCount(0);
  });
});

async function openPublishedShift(browser: Browser, baseURL: string | undefined) {
  const owner = await signUpOwner(baseURL);
  const venue = await createVenue(owner, { name: 'The Rose & Crown', timeZone: 'Europe/London' });
  const page = await openJourneyPage(browser);
  await logIn(page, owner, 'The Rose & Crown');
  const week = addDays(await thisWeekShownTo(page, venue.id), 14);
  const floor = await addRole(owner, { venueId: venue.id, name: 'Floor' });
  const sam = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: floor.id, email: 'sam@example.com' });
  const times = { date: week, startTime: '10:00', endTime: '16:00' };
  const shift = await addShift(owner, venue, { staffMemberId: sam.id, ...times });
  await publishWeek(owner, { venueId: venue.id, weekStart: week });
  await page.goto(`/venues/${venue.id}/rota/${week}`);
  await page.getByRole('button', { name: new RegExp(`^Edit Sam Jones's Shift on ${formatLocalDate(week)}`) }).click();
  await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
  return { page, owner, venueId: venue.id, shift };
}

type PublishedShift = Awaited<ReturnType<typeof openPublishedShift>>;

async function closePublishedShift({ page, owner }: PublishedShift) {
  await page.close();
  await owner.api.dispose();
}

async function setTabVisibility(page: Page, state: 'hidden' | 'visible') {
  await page.evaluate((visibility) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
  }, state);
}
