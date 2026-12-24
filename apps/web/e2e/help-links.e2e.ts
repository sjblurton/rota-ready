import { randomUUID } from 'node:crypto';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { addDays, formatLocalDate } from '@rota-ready/shared';
import { openJourneyPage, screenshotCloseUp, screenshotStep, pickTime } from './journey-page';
import { required } from './required';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  putVenueOnPlan,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Rose & Crown';

function helpLink(scope: Page | Locator, task: string) {
  return scope.getByRole('link', { name: `How does this work? ${task} (opens in a new tab)` });
}

function expectGapBesideTabs(
  screen: 'desktop' | 'phone',
  place: { gapAfterTabs: number; gapBelowTabs: number } | undefined,
) {
  if (screen === 'desktop') {
    expect(place?.gapAfterTabs).toBeGreaterThan(0);
  } else {
    expect(place?.gapBelowTabs).toBeGreaterThanOrEqual(0);
  }
}

test.describe.serial('The How does this work? links', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let publishedWeek: string;
  let draftWeek: string;

  async function opensInNewTab(link: Locator, path: string) {
    const originalUrl = page.url();
    const [newTab] = await Promise.all([page.context().waitForEvent('page'), link.click()]);
    await expect(newTab).toHaveURL(new RegExp(`${path}$`));
    await newTab.close();
    expect(page.url()).toBe(originalUrl);
  }

  async function placeBesideTabs(link: Locator) {
    const tabs = await page.getByRole('tablist').first().boundingBox();
    const box = await link.boundingBox();
    if (!tabs || !box) {
      throw new Error('The tabs and the help link must both be on the screen');
    }
    return {
      gapAfterTabs: box.x - (tabs.x + tabs.width),
      gapBelowTabs: box.y - (tabs.y + tabs.height),
      belowTopOfTabs: box.y - tabs.y,
    };
  }

  async function waitForLayout(screen: 'desktop' | 'phone') {
    await page.getByRole('tab', { name: 'Settings', exact: true }).click();
    const phoneMenu = page.getByRole('list', { name: 'Settings' });
    await expect(phoneMenu).toHaveCount(screen === 'phone' ? 1 : 0);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    publishedWeek = addDays(await thisWeekShownTo(page, venue.id), 14);
    draftWeek = addDays(publishedWeek, 7);
    const floor = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    const sam = await addStaffMember(owner, venue.id, {
      name: 'Sam Jones',
      roleId: floor.id,
      email: 'sam@example.com',
    });
    await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: addDays(publishedWeek, 1),
      startTime: '09:00',
      endTime: '17:00',
    });
    await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: addDays(draftWeek, 1),
      startTime: '09:00',
      endTime: '17:00',
    });
    await publishWeek(owner, { venueId: venue.id, weekStart: publishedWeek });
    await putVenueOnPlan(venue.id, 'preview');
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('opens Set up your Venue in a new tab from the Settings tab', async ({ browserName }, testInfo) => {
    await page.goto(`/venues/${venueId}`);
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(helpLink(page, 'Set up your Venue')).toBeVisible();
    await screenshotCloseUp(page.getByRole('main'), { name: 'settings', browserName, testInfo });
    await opensInNewTab(helpLink(page, 'Set up your Venue'), '/help/set-up-your-venue');
  });

  test('opens Add your staff in a new tab from the Staff tab', async ({ browserName }, testInfo) => {
    await page.getByRole('tab', { name: 'Staff' }).click();
    await expect(helpLink(page, 'Add your staff')).toBeVisible();
    await screenshotCloseUp(page.getByRole('main'), { name: 'staff', browserName, testInfo });
    await opensInNewTab(helpLink(page, 'Add your staff'), '/help/add-your-staff');
  });

  for (const [screen, viewport] of [
    ['desktop', { width: 1280, height: 720 }],
    ['phone', { width: 390, height: 844 }],
  ] as const) {
    test(`sits in the same place on the Rota, Settings and Staff tabs on a ${screen}, clear of the tabs`, async ({
      browserName,
    }, testInfo) => {
      await page.setViewportSize(viewport);
      await waitForLayout(screen);
      const places = [];
      for (const [tab, task] of [
        ['Settings', 'Set up your Venue'],
        ['Staff', 'Add your staff'],
        ['Rota', 'Build a week'],
      ] as const) {
        await page.getByRole('tab', { name: tab, exact: true }).click();
        await expect(helpLink(page, task)).toBeVisible();
        await screenshotCloseUp(page.getByRole('main'), {
          name: `${screen}-${tab.toLowerCase()}`,
          browserName,
          testInfo,
        });
        places.push(await placeBesideTabs(helpLink(page, task)));
      }
      expect(places).toEqual([places[0], places[0], places[0]]);
      expectGapBesideTabs(screen, places[0]);
      await page.setViewportSize({ width: 1280, height: 720 });
    });
  }

  test('offers Build a week, and only that, on a Draft Week', async ({ browserName }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${draftWeek}`);
    await expect(helpLink(page, 'Build a week')).toBeVisible();
    await screenshotCloseUp(page.getByRole('main'), { name: 'draft-week', browserName, testInfo });
    await expect(helpLink(page, "See who's seen their Shifts")).toHaveCount(0);
    await opensInNewTab(helpLink(page, 'Build a week'), '/help/build-a-week');
  });

  test('opens Draft a week with AI from its panel without losing the Instructions typed in it', async ({
    browserName,
  }, testInfo) => {
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    const panel = page.getByRole('region', { name: 'Draft with AI' });
    await panel.getByLabel('Instructions for this Week (optional)').fill('Friday will be busier.');
    await screenshotCloseUp(panel, { name: 'draft-panel', browserName, testInfo });
    await opensInNewTab(helpLink(panel, 'Draft a week with AI'), '/help/draft-a-week-with-ai');
    await expect(panel.getByLabel('Instructions for this Week (optional)')).toHaveValue('Friday will be busier.');
  });

  test('opens Publish and send Staff Links from the Publish dialog, which stays open', async ({
    browserName,
  }, testInfo) => {
    await page.getByRole('button', { name: 'Publish' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await screenshotCloseUp(dialog, { name: 'publish-dialog', browserName, testInfo });
    await opensInNewTab(helpLink(dialog, 'Publish and send Staff Links'), '/help/publish-and-send-staff-links');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
  });

  test('opens Copy last week from the Rota toolbar of an empty Draft Week', async ({ browserName }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${addDays(draftWeek, 7)}`);
    await expect(page.getByRole('button', { name: 'Copy Last Week' })).toBeVisible();
    await screenshotCloseUp(page.getByRole('main'), { name: 'copy-week', browserName, testInfo });
    await opensInNewTab(helpLink(page, 'Copy last week'), '/help/copy-last-week');
  });

  test("opens See who's seen their Shifts from a Published Week", async ({ browserName }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${publishedWeek}`);
    await expect(helpLink(page, "See who's seen their Shifts")).toBeVisible();
    await screenshotCloseUp(page.getByRole('main'), { name: 'published-week', browserName, testInfo });
    await opensInNewTab(helpLink(page, "See who's seen their Shifts"), '/help/see-whos-confirmed');
  });

  test('opens Change a published Week from the Send Updates dialog, which stays open', async ({
    browserName,
  }, testInfo) => {
    await page
      .getByRole('button', {
        name: `Edit Sam Jones's Shift on ${formatLocalDate(addDays(publishedWeek, 1))}, 09:00–17:00`,
      })
      .click();
    const editDialog = page.getByRole('dialog');
    await pickTime(editDialog, 'Start', '10:00');
    await editDialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(editDialog).toBeHidden();
    await page.getByRole('button', { name: 'Send Updates' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await screenshotCloseUp(dialog, { name: 'send-updates-dialog', browserName, testInfo });
    await opensInNewTab(helpLink(dialog, 'Change a published Week'), '/help/change-a-published-week');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
  });

  for (const width of [320, 360, 390]) {
    test(`fits a ${width} px wide screen without scrolling sideways in every place it shows`, async ({
      browserName,
    }, testInfo) => {
      await page.setViewportSize({ width, height: 844 });
      async function expectNoSidewaysScroll() {
        const scrollsSideways = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
        );
        expect(scrollsSideways).toBe(false);
      }
      async function expectBelowTabs(link: Locator) {
        expect((await placeBesideTabs(link)).gapBelowTabs).toBeGreaterThanOrEqual(0);
      }
      async function expectInsideScreen(dialog: Locator) {
        const box = await dialog.boundingBox();
        expect(box).not.toBeNull();
        expect(box?.x).toBeGreaterThanOrEqual(0);
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
      }
      await page.goto(`/venues/${venueId}`);
      await page.getByRole('tab', { name: 'Settings' }).click();
      await expect(helpLink(page, 'Set up your Venue')).toBeVisible();
      await expectBelowTabs(helpLink(page, 'Set up your Venue'));
      await screenshotCloseUp(page.getByRole('main'), { name: 'phone-settings', browserName, testInfo });
      await expectNoSidewaysScroll();
      await page.getByRole('tab', { name: 'Staff' }).click();
      await expect(helpLink(page, 'Add your staff')).toBeVisible();
      await expectBelowTabs(helpLink(page, 'Add your staff'));
      await screenshotCloseUp(page.getByRole('main'), { name: 'phone-staff', browserName, testInfo });
      await expectNoSidewaysScroll();
      await page.goto(`/venues/${venueId}/rota/${addDays(draftWeek, 7)}`);
      await expect(helpLink(page, 'Build a week')).toBeVisible();
      await expectBelowTabs(helpLink(page, 'Build a week'));
      await expect(helpLink(page, 'Copy last week')).toHaveCount(0);
      await page.getByRole('button', { name: 'Draft with AI' }).click();
      const draftDialog = page.getByRole('dialog', { name: 'Draft with AI' });
      await expectInsideScreen(draftDialog);
      await screenshotCloseUp(draftDialog, { name: 'phone-draft-dialog', browserName, testInfo });
      await expectNoSidewaysScroll();
      await draftDialog.getByRole('button', { name: 'Close' }).click();
      await screenshotCloseUp(page.getByRole('main'), { name: 'phone-empty-week', browserName, testInfo });
      await page.goto(`/venues/${venueId}/rota/${draftWeek}`);
      await page.getByRole('button', { name: 'Publish' }).click();
      await expectInsideScreen(page.getByRole('alertdialog'));
      await screenshotCloseUp(page.getByRole('alertdialog'), { name: 'phone-publish-dialog', browserName, testInfo });
      await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
      await page.goto(`/venues/${venueId}/rota/${publishedWeek}`);
      await expect(helpLink(page, "See who's seen their Shifts")).toBeVisible();
      await expectBelowTabs(helpLink(page, "See who's seen their Shifts"));
      await screenshotCloseUp(page.getByRole('main'), { name: 'phone-published-week', browserName, testInfo });
      await expectNoSidewaysScroll();
      await page.getByRole('button', { name: 'Send Updates' }).click();
      await expectInsideScreen(page.getByRole('alertdialog'));
      await screenshotCloseUp(page.getByRole('alertdialog'), {
        name: 'phone-send-updates-dialog',
        browserName,
        testInfo,
      });
      await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();
      await page.goto('/help');
      await expect(page.getByRole('main').getByRole('link', { name: /Build a week/ })).toBeVisible();
      await expectNoSidewaysScroll();
      await page.goto('/help/build-a-week');
      await expect(page.getByRole('main').getByRole('listitem').first()).toBeVisible();
      const pictures = page.getByRole('main').getByRole('img');
      expect(await pictures.count()).toBeGreaterThan(1);
      const allPictures = await pictures.all();
      for (const picture of allPictures) {
        await picture.scrollIntoViewIfNeeded();
        await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
      }
      await expectNoSidewaysScroll();
    });
  }
});

test.describe('The header on a computer with a long email', () => {
  test('stays on one row, shortening the email', async ({ browser, baseURL }) => {
    const owner = await signUpOwner(baseURL, { email: `e2e-${'long-address-'.repeat(4)}${randomUUID()}@example.com` });
    await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    const page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    await page.setViewportSize({ width: 700, height: 844 });
    const header = page.getByRole('banner');
    async function logOutAboveEmailBottom() {
      const email = required(await header.getByText(owner.email).boundingBox(), 'The header must show the email');
      const logOut = required(
        await header.getByRole('button', { name: 'Log out' }).boundingBox(),
        'The header must show Log out',
      );
      return logOut.y < email.y + email.height;
    }
    await expect.poll(logOutAboveEmailBottom).toBe(true);
    await page.close();
    await owner.api.dispose();
  });
});
