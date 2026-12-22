import AxeBuilder from '@axe-core/playwright';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { addDays, daysBetween, departmentListSchema, formatLocalDate, type Shift } from '@rota-ready/shared';
import { required } from './required';
import {
  openJourneyPage,
  openPageIn,
  phoneOptions,
  screenshotCloseUp,
  screenshotStep,
  fastForwardOnceApiIsIdle,
} from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  signUpOwner,
  staffLinkOf,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';
const HOUR_IN_MS = 60 * 60 * 1000;
const PHONE_WIDTHS = [360, 412];

test.describe.serial('Staff Link: Seen all marks every Shift on the page, on a phone', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let venue: { id: string; timeZone: string };
  let plannedWeek: string;
  let nextWeek: string;
  let tuesday: Shift;
  let privateWindow: BrowserContext;
  let staffLinkPage: Page;

  function staffLinkShift(day: string) {
    return staffLinkPage.getByRole('listitem').filter({ hasText: formatLocalDate(day) });
  }

  function seenAll() {
    return staffLinkPage.getByRole('button', { name: 'Seen all' });
  }

  function failureToast() {
    return staffLinkPage.getByText('Check what you entered and try again.');
  }

  function markingMessage() {
    return staffLinkPage.getByRole('status').filter({ hasText: 'Marking your Shifts Seen' });
  }

  function answeredMessage() {
    return staffLinkPage.getByRole('status').filter({ hasText: /marked Seen|Reload/ });
  }

  async function departmentPath() {
    const [first] = departmentListSchema.parse(
      await (await owner.api.get(`/api/venues/${venueId}/departments`)).json(),
    );
    if (!first) {
      throw new Error('The Venue has no Department');
    }
    return `/api/venues/${venueId}/departments/${first.id}`;
  }

  function ownersCell(day: string) {
    return page
      .getByRole('table', { name: 'Rota' })
      .getByRole('row', { name: 'Sam Jones' })
      .getByRole('cell')
      .nth(1 + daysBetween({ from: plannedWeek, to: day }));
  }

  function ownersPhoneShifts(answer: string) {
    return page.getByRole('button', { name: new RegExp(String.raw`^Edit Sam Jones's Shift on .*\. ${answer}`) });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    plannedWeek = addDays(await thisWeekShownTo(page, venue.id), 14);
    nextWeek = addDays(plannedWeek, 7);
    const floor = await addRole(owner, { venueId, name: 'Floor' });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floor.id, email: 'sam@example.com' });
    const evening = { staffMemberId: sam.id, startTime: '18:00', endTime: '23:00' };
    await addShift(owner, venue, { ...evening, date: plannedWeek });
    tuesday = await addShift(owner, venue, { ...evening, date: addDays(plannedWeek, 1) });
    await addShift(owner, venue, { ...evening, date: addDays(plannedWeek, 2) });
    await addShift(owner, venue, { ...evening, date: addDays(plannedWeek, 3) });
    await addShift(owner, venue, { ...evening, date: nextWeek });
    await addShift(owner, venue, { ...evening, date: addDays(nextWeek, 1) });
    await publishWeek(owner, { venueId, weekStart: plannedWeek });
    await publishWeek(owner, { venueId, weekStart: nextWeek });
    const staffLink = await staffLinkOf(owner, { venueId, staffMemberId: sam.id });
    privateWindow = await browser.newContext(phoneOptions(browser));
    staffLinkPage = await openPageIn(privateWindow);
    await staffLinkPage.goto(staffLink);
  });

  test.afterAll(async () => {
    await privateWindow.close();
    await page.close();
    await owner.api.dispose();
  });

  test('offers one Seen all at the top, counting every new Shift, and no Confirm buttons', async ({
    browserName,
  }, testInfo) => {
    await expect(seenAll()).toHaveCount(1);
    await expect(staffLinkPage.getByText('6 new or changed')).toBeVisible();
    await expect(staffLinkPage.getByRole('button', { name: /^Confirm/ })).toHaveCount(0);
    const buttonBox = required(await seenAll().boundingBox(), 'The button is not on the page');
    const firstShiftBox = required(await staffLinkShift(plannedWeek).boundingBox(), 'The Shift is not on the page');
    expect(buttonBox.y).toBeLessThan(firstShiftBox.y);
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link' });
    await screenshotCloseUp(staffLinkPage.getByRole('main'), { name: 'top', browserName, testInfo });
  });

  for (const width of PHONE_WIDTHS) {
    test(`fits ${width} px wide, with the button and its line in full`, async ({ browserName }, testInfo) => {
      await staffLinkPage.setViewportSize({ width, height: 800 });
      const scrollsSideways = await staffLinkPage.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(scrollsSideways).toBe(false);
      const buttonBox = required(await seenAll().boundingBox(), 'The button is not on the page');
      expect(buttonBox.x + buttonBox.width).toBeLessThanOrEqual(width);
      await screenshotStep(staffLinkPage, { browserName, testInfo, name: `staff-link-${width}` });
    });
  }

  test('does not count opening the page as seen', async () => {
    await staffLinkPage.reload();
    await expect(staffLinkPage.getByText('6 new or changed')).toBeVisible();
    await expect(staffLinkShift(plannedWeek)).toContainText('Not seen');
  });

  test('shows the Owner every Shift as Not seen on the Rota, at computer width and at 360 px', async ({
    browserName,
  }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${plannedWeek}`);
    await expect(ownersCell(addDays(plannedWeek, 2))).toContainText('Not seen');
    await page.setViewportSize({ width: 360, height: 800 });
    await expect(ownersPhoneShifts('Not seen')).toHaveCount(4);
    await screenshotStep(page, { browserName, testInfo, name: 'rota-360-not-seen' });
    await page.setViewportSize({ width: 1280, height: 800 });
  });

  test('declines Monday, which leaves five Shifts to see', async () => {
    await staffLinkPage.getByRole('button', { name: `Decline your Shift on ${formatLocalDate(plannedWeek)}` }).click();
    await staffLinkPage.getByRole('dialog').getByLabel('Reason (optional)').fill('Dentist appointment');
    await staffLinkPage.getByRole('dialog').getByRole('button', { name: 'Decline Shift' }).click();
    await expect(staffLinkShift(plannedWeek)).toContainText('Declined');
    await expect(staffLinkPage.getByText('5 new or changed')).toBeVisible();
  });

  test('disables Decline while Seen all runs, and enables it again if it fails', async () => {
    const tuesdayDay = formatLocalDate(addDays(plannedWeek, 1));
    let finish!: () => void;
    const held = new Promise<void>((resolve) => (finish = resolve));
    const seenShiftsRequest = /\/seen-shifts$/;
    await staffLinkPage.route(seenShiftsRequest, async (route) => {
      await held;
      await route.fulfill({ status: 400, json: { code: 'invalid_request' } });
    });

    await seenAll().click();

    const tappedButton = staffLinkPage.getByRole('button', { name: 'Marking your Shifts Seen…' });
    await expect(markingMessage()).toBeAttached();
    await expect(tappedButton).toHaveAttribute('aria-disabled', 'true');
    await expect(tappedButton).toHaveCSS('opacity', '0.5');
    await expect(staffLinkPage.getByRole('button', { name: `Decline your Shift on ${tuesdayDay}` })).toBeDisabled();
    const { violations } = await new AxeBuilder({ page: staffLinkPage }).withRules(['color-contrast']).analyze();
    expect(violations.map(({ id }) => id)).toEqual([]);

    finish();

    await expect(markingMessage()).toBeHidden();
    await expect(seenAll()).toHaveCSS('opacity', '1');
    await expect(staffLinkPage.getByRole('button', { name: `Decline your Shift on ${tuesdayDay}` })).toBeEnabled();
    await expect(failureToast()).toBeHidden();
    await staffLinkPage.unroute(seenShiftsRequest);
  });

  test('marks every Shift in both Weeks Seen but not Tuesday, which the Owner changed since the page loaded', async ({
    browserName,
  }, testInfo) => {
    const path = await departmentPath();
    const moved = {
      staffMemberId: tuesday.staffMemberId,
      roleId: tuesday.roleId,
      notes: '',
      startsAt: new Date(Date.parse(tuesday.startsAt) + HOUR_IN_MS).toISOString(),
      endsAt: new Date(Date.parse(tuesday.endsAt) + HOUR_IN_MS).toISOString(),
    };
    expect((await owner.api.patch(`${path}/rotas/${plannedWeek}/shifts/${tuesday.id}`, { data: moved })).ok()).toBe(
      true,
    );
    expect((await owner.api.post(`${path}/rotas/${plannedWeek}/send-updates`)).ok()).toBe(true);

    await seenAll().click();

    await expect(answeredMessage()).toHaveText(
      '4 Shifts marked Seen. 1 Shift is still Not seen. 1 Shift changed since this page loaded, so it is still Not seen and the page shows the new times.',
    );
    await expect(answeredMessage()).toBeFocused();
    await expect(staffLinkShift(addDays(plannedWeek, 1))).toContainText('Not seen');
    await expect(staffLinkShift(addDays(plannedWeek, 1))).toContainText('was ');
    await expect(staffLinkShift(addDays(plannedWeek, 2))).toContainText('Seen');
    await expect(staffLinkShift(addDays(plannedWeek, 3))).toContainText('Seen');
    await expect(staffLinkShift(nextWeek)).toContainText('Seen');
    await expect(staffLinkShift(addDays(nextWeek, 1))).toContainText('Seen');
    await expect(staffLinkShift(plannedWeek)).toContainText('Declined');
    await expect(staffLinkPage.getByText('1 new or changed')).toBeVisible();
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link' });
  });

  test('hides Seen all once nothing is left to see, and keeps the answers after a reload', async () => {
    await seenAll().click();
    await expect(staffLinkShift(addDays(plannedWeek, 1))).toContainText('Seen');
    await expect(seenAll()).toHaveCount(0);
    await staffLinkPage.reload();
    await expect(staffLinkShift(addDays(plannedWeek, 1))).toContainText('Seen');
    await expect(staffLinkShift(plannedWeek)).toContainText('Declined');
    await expect(seenAll()).toHaveCount(0);
  });

  test('shows the Owner Seen and Not seen on the Rota, at computer width and at 360 px', async ({
    browserName,
  }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${plannedWeek}`);
    await fastForwardOnceApiIsIdle(page, 30_000);
    await expect(ownersCell(addDays(plannedWeek, 2))).toContainText('Seen');
    await expect(ownersCell(addDays(plannedWeek, 2))).not.toContainText('Not seen');
    await expect(ownersCell(plannedWeek)).toContainText('Declined');
    await page.setViewportSize({ width: 360, height: 800 });
    await expect(ownersPhoneShifts('Seen')).toHaveCount(3);
    await expect(ownersPhoneShifts('Not seen')).toHaveCount(0);
    await screenshotStep(page, { browserName, testInfo, name: 'rota-360-seen' });
  });
});
