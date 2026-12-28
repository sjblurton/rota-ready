import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { addDays, daysBetween, formatLocalDate } from '@rota-ready/shared';
import {
  fastForwardOnceApiIsIdle,
  openJourneyPage,
  openPageIn,
  screenshotStep,
  screenshotCloseUp,
  phoneOptions,
} from './journey-page';
import {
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

const venueName = 'The Rose & Crown';
const rotaWeekUrl = /\/rota\/\d{4}-\d{2}-\d{2}$/;

type StaffMemberDay = { staffMemberName: string; day: string };

test.describe.serial('Publishing and Staff Links', () => {
  let page: Page;
  let owner: Owner;
  let plannedWeek: string;
  let nextWeek: string;
  let samsLink: string;
  let samsPublishedLink: string;
  let samsNewLink: string;
  let privateWindow: BrowserContext;
  let staffLinkPage: Page;

  function weekHeading(weekStart: string) {
    return page.getByRole('heading', {
      name: weekHeadingName(weekStart),
    });
  }

  async function openRota(weekStart: string) {
    if (!rotaWeekUrl.test(page.url())) {
      await page.getByRole('tab', { name: 'Rota' }).click();
      await page.waitForURL(rotaWeekUrl);
    }
    const shownWeek = page.url().slice(-10);
    const weeksAway = daysBetween({ from: shownWeek, to: weekStart }) / 7;
    const link = weeksAway > 0 ? 'Next Week' : 'Previous Week';
    for (let step = 1; step <= Math.abs(weeksAway); step++) {
      await page.getByRole('link', { name: link }).click();
      const direction = Math.sign(weeksAway);
      await expect(weekHeading(addDays(shownWeek, 7 * direction * step))).toBeVisible();
    }
    await expect(weekHeading(weekStart)).toBeVisible();
  }

  function toast() {
    return page.locator('[data-sonner-toast]');
  }

  async function dismissToasts() {
    await fastForwardOnceApiIsIdle(page, 10_000);
    await expect(toast()).toHaveCount(0);
  }

  function rotaGrid() {
    return page.getByRole('table', { name: 'Rota' });
  }

  function rotaCell({ staffMemberName, day }: StaffMemberDay, weekStart = plannedWeek) {
    return rotaGrid()
      .getByRole('row', { name: staffMemberName })
      .getByRole('cell')
      .nth(1 + daysBetween({ from: weekStart, to: day }));
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    plannedWeek = addDays(await thisWeekShownTo(page, venue.id), 14);
    nextWeek = addDays(plannedWeek, 7);
    const floor = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    const kitchen = await addRole(owner, { venueId: venue.id, name: 'Kitchen' });
    const sam = await addStaffMember(owner, venue.id, {
      name: 'Sam Jones',
      roleId: floor.id,
      email: 'sam@example.com',
      phone: '07700 900102',
    });
    await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: addDays(plannedWeek, 6),
      startTime: '20:00',
      endTime: '02:00',
    });
    await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: addDays(nextWeek, 3),
      startTime: '18:00',
      endTime: '23:00',
      roleId: kitchen.id,
      notes: 'Open up at 17:45',
    });
    await page.goto(`/venues/${venue.id}`);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('keeps Publish disabled until the Rota asked for on opening has answered', async () => {
    await openRota(plannedWeek);
    const { promise: gate, resolve: release }: PromiseWithResolvers<void> = Promise.withResolvers();
    const rotaGet = `**/rotas/${plannedWeek}`;
    await page.route(rotaGet, async (route) => {
      if (route.request().method() === 'GET') {
        await gate;
      }
      await route.continue();
    });
    await page.getByRole('button', { name: 'Publish' }).click();
    const confirm = page.getByRole('alertdialog').getByRole('button', { name: 'Publish' });
    await expect(confirm).toBeDisabled();
    release();
    await expect(confirm).toBeEnabled();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
    await page.unroute(rotaGet);
  });

  test('keeps Publish disabled when the Rota asked for on opening fails', async () => {
    const rotaGet = `**/rotas/${plannedWeek}`;
    await page.route(rotaGet, (route) =>
      route.request().method() === 'GET'
        ? route.fulfill({ status: 500, json: { code: 'internal_error' } })
        : route.continue(),
    );
    const failed = page.waitForResponse(
      (response) => response.url().endsWith(plannedWeek) && response.status() === 500,
    );
    await page.getByRole('button', { name: 'Publish' }).click();
    await failed;
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Publish' })).toBeDisabled();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
    await page.unroute(rotaGet);
  });

  test('asks for confirmation before Publishing the Week', async ({ browserName }, testInfo) => {
    await openRota(plannedWeek);
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByRole('alertdialog')).toContainText(
      `Publish the Week of ${formatLocalDate(plannedWeek, { withYear: true })}?`,
    );
    await expect(page.getByRole('alertdialog')).toContainText(
      "Rota Ready won't message anyone. Next, you can message your staff group on WhatsApp and send each person their Staff Link.",
    );
    await screenshotCloseUp(page.getByRole('alertdialog'), { name: 'publish-question', browserName, testInfo });
  });

  test('Publishes the Week and lists Sam to notify, with buttons for their Staff Link', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText(`Published the Week of ${formatLocalDate(plannedWeek, { withYear: true })}`);
    await expect(dialog.getByRole('list', { name: 'Send these yourself' }).getByRole('listitem')).toHaveText([
      'Sam JonesCopy linkOpenWhatsApp',
    ]);
  });

  test("copies Sam's Staff Link from the Publish result, which opens Sam's page", async ({ browser }) => {
    await page.getByRole('alertdialog').getByRole('button', { name: "Copy Sam Jones's Staff Link" }).click();
    await expect(toast()).toHaveText("Sam Jones's link copied");
    await expect(page.getByRole('alertdialog').getByRole('listitem')).toContainText('Link copied');
    samsPublishedLink = await page.evaluate(() => navigator.clipboard.readText());
    await dismissToasts();
    const linkWindow = await browser.newContext(phoneOptions(browser));
    const linkPage = await openPageIn(linkWindow);
    await linkPage.goto(samsPublishedLink);
    await expect(linkPage.getByRole('heading', { level: 1 })).toHaveText('Hi Sam');
    await linkWindow.close();
  });

  test('closes the results and shows the Published badge in place of the Publish button', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(page.getByRole('tabpanel').getByText('Published', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Publish' })).toHaveCount(0);
  });

  test('keeps the Week Published after a reload', async () => {
    await page.reload();
    await expect(page.getByRole('tabpanel').getByText('Published', { exact: true })).toBeVisible();
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: addDays(plannedWeek, 6) })).toContainText(
      '20:00–02:00 (+1)',
    );
  });

  test('shows each Shift in the Published Rota as Not seen', async () => {
    await expect(rotaCell({ staffMemberName: 'Sam Jones', day: addDays(plannedWeek, 6) })).toContainText('Not seen');
  });

  test('keeps the next Week a Draft with a Publish button', async () => {
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(weekHeading(nextWeek)).toBeVisible();
    await expect(page.getByRole('tabpanel').getByText('Draft', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Publish' })).toBeVisible();
  });

  test("shows Sam's Staff Link from the Staff page", async () => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page.getByRole('button', { name: 'Staff Link for Sam Jones' }).click();
    await expect(page.getByRole('dialog')).toContainText("Sam Jones's Staff Link");
    await expect(page.getByRole('dialog').getByLabel('Link', { exact: true })).toHaveValue(/\/s\/[\w-]{43}$/);
    await expect(page.getByRole('dialog').getByLabel('Link', { exact: true })).toHaveValue(samsPublishedLink);
    samsLink = samsPublishedLink;
  });

  test("offers Open and WhatsApp beside Sam's Staff Link", async ({ browserName }, testInfo) => {
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('link', { name: 'Open' })).toHaveAttribute('href', samsLink);
    const href = await dialog.getByRole('link', { name: 'WhatsApp' }).getAttribute('href');
    const message = new URL(href ?? '');
    expect(message.pathname).toBe('/447700900102');
    expect(message.searchParams.get('text')).toContain(samsLink);
    await screenshotCloseUp(dialog, { name: 'staff-link-dialog', browserName, testInfo });
  });

  test("copies Sam's Staff Link", async () => {
    await page.getByRole('dialog').getByRole('button', { name: 'Copy link' }).click();
    await expect(toast()).toHaveText("Sam Jones's link copied");
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(samsLink);
    await dismissToasts();
  });

  test("opens Sam's page from the Staff Link in a private window, without logging in", async ({
    browser,
    browserName,
  }, testInfo) => {
    privateWindow = await browser.newContext(phoneOptions(browser));
    const privatePage = await openPageIn(privateWindow);
    await privatePage.goto(samsLink);
    await expect(privatePage.getByRole('heading', { level: 1 })).toHaveText('Hi Sam');
    await expect(privatePage.getByText('This is your Staff Link for The Rose & Crown.')).toBeVisible();
    await expect(privatePage.getByRole('banner')).toHaveCount(0);
    await screenshotStep(privatePage, { browserName, testInfo, name: 'staff-link' });
  });

  test('asks for confirmation before making a new Staff Link', async () => {
    await page.getByRole('dialog').getByRole('button', { name: 'Make a new link' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('Make a new link for Sam?');
  });

  test('makes a new Staff Link and shows it', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Make a new link' }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(page.getByRole('dialog').getByLabel('Link', { exact: true })).not.toHaveValue(samsLink);
    await expect(page.getByRole('dialog').getByLabel('Link', { exact: true })).toHaveValue(/\/s\/[\w-]{43}$/);
  });

  test("says the old Staff Link isn't valid once there's a new one", async () => {
    const privatePage = await openPageIn(privateWindow);
    await privatePage.goto(samsLink);
    await expect(privatePage.getByRole('heading', { level: 1 })).toHaveText("This link isn't valid");
    await expect(privatePage.getByText('Ask your manager for a new link.')).toBeVisible();
  });

  test("opens Sam's page from the new Staff Link", async () => {
    samsNewLink = await page.getByRole('dialog').getByLabel('Link', { exact: true }).inputValue();
    staffLinkPage = await openPageIn(privateWindow);
    await staffLinkPage.goto(samsNewLink);
    await expect(staffLinkPage.getByRole('heading', { level: 1 })).toHaveText('Hi Sam');
  });

  test("shows only Sam's upcoming Published Shift, not next Week's Draft ones", async ({ browserName }, testInfo) => {
    await expect(
      staffLinkPage.getByRole('region', { name: 'Your upcoming Shifts' }).getByRole('listitem'),
    ).toContainText([`${formatLocalDate(addDays(plannedWeek, 6))}20:00–02:00 (+1)`]);
    await screenshotStep(staffLinkPage, { browserName, testInfo, name: 'staff-link' });
    await privateWindow.close();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
  });
});
