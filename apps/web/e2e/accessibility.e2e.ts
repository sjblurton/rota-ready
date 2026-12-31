import AxeBuilder from '@axe-core/playwright';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { addDays, formatLocalDate, type Venue } from '@rota-ready/shared';
import { openPageIn, screenshotStep } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  addUnavailableEveryWeek,
  createVenue,
  logIn,
  publishWeek,
  askForCoverAsStaffMember,
  markSeenAsStaffMember,
  setOpeningHours,
  signUpOwner,
  staffLinkOf,
  staffMemberNamed,
  thisWeekShownTo,
  type Owner,
  weekHeadingName,
} from './seed';

const venueName = 'The Rose & Crown';
const wcagAaTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function settle(page: Page) {
  const viewport = page.viewportSize();
  if (viewport) {
    await page.mouse.move(viewport.width - 1, viewport.height - 1);
  }
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
      .every((animation) => animation.playState !== 'running'),
  );
}

async function seriousViolations(page: Page) {
  await settle(page);
  const { violations } = await new AxeBuilder({ page }).withTags(wcagAaTags).analyze();
  return violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .flatMap((violation) =>
      violation.nodes.map(
        (node) => `${violation.id}: ${node.target.join(' ')} ${node.html}\n${String(node.failureSummary)}`,
      ),
    );
}

test.describe.serial('Accessibility of the main screens', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venue: Venue;
  let thisWeek: string;
  let lastWeek: string;
  let plannedWeek: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    context = await browser.newContext({ reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    thisWeek = await thisWeekShownTo(page, venue.id);
    lastWeek = addDays(thisWeek, -7);
    plannedWeek = addDays(thisWeek, 14);
    await setOpeningHours(owner, venue.id, {
      weekdays: [1, 2, 3, 4, 5, 6],
      periods: [{ opensAt: '11:00', closesAt: '23:00' }],
    });
    const floor = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    const sam = await addStaffMember(owner, venue.id, {
      name: 'Sam Jones',
      roleId: floor.id,
      email: 'sam@example.com',
    });
    const jo = await addStaffMember(owner, venue.id, { name: 'Jo Bloggs', roleId: floor.id, email: 'jo@example.com' });
    await addUnavailableEveryWeek(owner, {
      venueId: venue.id,
      staffMemberId: sam.id,
      entry: {
        days: 'monday_to_friday',
        time: 'before',
        endsAt: '12:00',
      },
    });
    const samsShift = await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: addDays(plannedWeek, 1),
      startTime: '12:00',
      endTime: '18:00',
    });
    const josShift = await addShift(owner, venue, {
      staffMemberId: jo.id,
      date: addDays(plannedWeek, 2),
      startTime: '17:00',
      endTime: '23:00',
    });
    await publishWeek(owner, { venueId: venue.id, weekStart: plannedWeek });
    await markSeenAsStaffMember(owner, {
      staffLink: await staffLinkOf(owner, { venueId: venue.id, staffMemberId: sam.id }),
      shiftId: samsShift.id,
    });
    await askForCoverAsStaffMember(owner, {
      staffLink: await staffLinkOf(owner, { venueId: venue.id, staffMemberId: jo.id }),
      shiftId: josShift.id,
      reason: 'Dentist appointment',
    });
    await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: addDays(plannedWeek, 4),
      startTime: '12:00',
      endTime: '18:00',
    });
    await addShift(owner, venue, {
      staffMemberId: jo.id,
      date: addDays(plannedWeek, 6),
      startTime: '10:00',
      endTime: '14:00',
      notes: 'Stock take',
    });
    await addShift(owner, venue, {
      staffMemberId: jo.id,
      date: lastWeek,
      startTime: '10:00',
      endTime: '14:00',
      notes: 'Deep clean',
    });
    await addShift(owner, venue, {
      staffMemberId: jo.id,
      date: addDays(thisWeek, 6),
      startTime: '10:00',
      endTime: '14:00',
      notes: 'Deliveries',
    });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('the Rota, with a Shift on its closed Sunday, has no serious or critical axe violations', async () => {
    await page.goto(`/venues/${venue.id}/rota/${plannedWeek}`);
    await expect(page.getByRole('heading', { name: weekHeadingName(plannedWeek) })).toBeVisible();
    await expect(page.getByRole('table', { name: 'Rota' }).getByRole('row', { name: 'Jo Bloggs' })).toBeVisible();
    const lastDayOfPlannedWeek = addDays(plannedWeek, 6);
    await expect(
      page.getByRole('columnheader', { name: `${formatLocalDate(lastDayOfPlannedWeek)} Closed` }),
    ).toBeVisible();
    await expect(page.getByRole('table', { name: 'Rota' }).getByText('Stock take')).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
  });

  test('Compare has no serious or critical axe violations', async () => {
    await page.getByRole('button', { name: 'Compare' }).click();
    const compared = page.getByRole('dialog').getByRole('list', { name: 'Staff Members compared' });
    await expect(compared).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  });

  test("last Week's Rota, with every day marked Past, has no serious or critical axe violations", async () => {
    await page.goto(`/venues/${venue.id}/rota/${lastWeek}`);
    await expect(page.getByRole('table', { name: 'Rota' }).getByText('Deep clean')).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
  });

  test("this Week's Rota, with Today marked, has no serious or critical axe violations", async () => {
    await page.goto(`/venues/${venue.id}/rota/${thisWeek}`);
    await expect(page.getByRole('table', { name: 'Rota' }).getByText('Deliveries')).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
  });

  test('the Staff tab has no serious or critical axe violations', async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(page.getByRole('table', { name: 'Staff' }).getByText('Mon–Fri before 12:00')).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
  });

  test('Settings has no serious or critical axe violations', async () => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(page.getByRole('heading', { name: 'Roles' })).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
  });

  test('the whole Rota on a Staff Link has no serious or critical axe violations', async () => {
    const sam = await staffMemberNamed(owner, { venueId: venue.id, name: 'Sam Jones' });
    const saturday = { staffMemberId: sam.id, date: addDays(thisWeek, 5), startTime: '13:00', endTime: '19:00' };
    await addShift(owner, venue, saturday);
    await publishWeek(owner, { venueId: venue.id, weekStart: thisWeek });
    const staffLink = await staffLinkOf(owner, { venueId: venue.id, staffMemberId: sam.id });
    await page.goto(`${staffLink}?rota=true`);
    await expect(page.getByRole('table', { name: 'Rota' }).getByText('13:00–19:00')).toBeAttached();
    expect(await seriousViolations(page)).toEqual([]);
  });

  test('the Getting started page has no serious or critical axe violations', async () => {
    await page.goto('/help');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Getting started');
    expect(await seriousViolations(page)).toEqual([]);
  });
});
