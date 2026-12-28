import { addDays, formatYearlyDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, screenshotCloseUp, screenshotStep, pickTime } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  roleNamed,
  setOpeningHours,
  setStaffMemberHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
  weekHeadingName,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Bell';
const phone360 = { width: 360, height: 740 };
const minimumTapHeight = 44;
const SATURDAY = 5;

test.describe.serial('The phone Staff Member panel', () => {
  let context: BrowserContext;
  let page: Page;
  let venueId: string;
  let owner: Owner;
  let longName: string;
  let publishedWeek: string;
  let draftWeek: string;

  async function openWeek(week: string) {
    const signedIn = page.waitForResponse('**/api/me');
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await signedIn;
    await expect(page.getByRole('heading', { name: weekHeadingName(week) })).toBeVisible();
  }

  function panelOf(name: string) {
    return page.getByRole('dialog', { name });
  }

  function weekendRowOf(name: string, week: string) {
    return panelOf(name)
      .getByRole('row')
      .filter({ hasText: formatYearlyDate(addDays(week, SATURDAY)) });
  }

  async function openPanelOf(name: string) {
    await page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
    await expect(panelOf(name)).toBeVisible();
    await expect(panelOf(name).getByText('Loading…')).toHaveCount(0);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    const ana = await addStaffMember(owner, venueId, { name: 'Ana Ash', roleId: chef.id, email: 'ana@example.com' });
    await addStaffMember(owner, venueId, { name: 'Bo Birch', roleId: chef.id, email: 'bo@example.com' });
    longName = 'Bartholomew Featherstonehaugh-Cholmondeley';
    const long = await addStaffMember(owner, venueId, { name: longName, roleId: chef.id, email: 'long@example.com' });
    await setStaffMemberHours(owner, { venueId, staffMemberId: long.id, hours: { targetHours: 10, maximumHours: 20 } });
    await addStaffMember(owner, venueId, { name: 'Cai Cole', roleId: chef.id, email: 'cai@example.com' });
    const cy = await addStaffMember(owner, venueId, { name: 'Cy Cole', roleId: chef.id, email: 'cy@example.com' });
    await setStaffMemberHours(owner, { venueId, staffMemberId: ana.id, hours: { targetHours: 10, maximumHours: 20 } });
    context = await browser.newContext({ viewport: phone360, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    publishedWeek = addDays(await thisWeekShownTo(page, venueId), 7);
    draftWeek = addDays(publishedWeek, 7);
    for (const [week, day] of [
      [publishedWeek, SATURDAY],
      [draftWeek, SATURDAY],
    ] as const) {
      await addShift(
        owner,
        { id: venueId, timeZone: 'Europe/London' },
        { staffMemberId: ana.id, date: addDays(week, day), startTime: '09:00', endTime: '13:00' },
      );
    }
    for (const day of [0, 1, 2, 3, 4, 5, 6]) {
      await addShift(
        owner,
        { id: venueId, timeZone: 'Europe/London' },
        { staffMemberId: long.id, date: addDays(draftWeek, day), startTime: '09:00', endTime: '17:00' },
      );
    }
    await addShift(
      owner,
      { id: venueId, timeZone: 'Europe/London' },
      { staffMemberId: cy.id, date: addDays(draftWeek, SATURDAY), startTime: '10:00', endTime: '14:00' },
    );
    await publishWeek(owner, { venueId, weekStart: publishedWeek });
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('opens from the name, with the usual Role, hours, weekends, big days and this Week’s Shifts', async ({
    browserName,
  }, testInfo) => {
    await openWeek(publishedWeek);
    await openPanelOf('Ana Ash');
    const panel = panelOf('Ana Ash');
    await expect(panel).toContainText('Chef, 4h this Week. Target 10h, maximum 20h.');
    await expect(panel.getByRole('heading', { name: 'Weekends' })).toBeVisible();
    await expect(weekendRowOf('Ana Ash', publishedWeek).getByRole('cell')).toHaveText([/./, 'Planned', 'Off']);
    await expect(panel.getByText('Worked or planned 1 of 2 weekend days on record.')).toBeVisible();
    await expect(panel.getByRole('heading', { name: 'Bank Holidays and big days' })).toBeVisible();
    await expect(panel.getByRole('heading', { name: 'This Week' })).toBeVisible();
    await expect(panel.getByRole('list', { name: 'This Week' }).getByRole('listitem')).toHaveText([
      /^Sat 09:00–13:00, 4h/,
    ]);
    await expect(panel.getByText('No record of any of these days yet.')).toBeVisible();
    await expect(panel.getByRole('table')).toHaveCount(1);
    await screenshotStep(page, { browserName, testInfo });
    await screenshotCloseUp(panel, { name: 'panel', browserName, testInfo });
  });

  test('names the header button by its details and says what it opens', async () => {
    await openWeek(publishedWeek);
    const details = page.getByRole('button', { name: /^Ana Ash/ });
    await expect(details).toHaveAccessibleName(/Ana Ash.*4h of 10h/);
    await expect(details).toHaveAccessibleDescription('Opens their weekends and Bank Holidays');
  });

  test('counts a Draft Week, marked as one, and leaves out Weeks before the first Rota', async () => {
    await openWeek(draftWeek);
    await openPanelOf('Ana Ash');
    const weekends = panelOf('Ana Ash').getByRole('table').first();
    await expect(weekends.getByRole('row')).toHaveCount(3);
    await expect(weekendRowOf('Ana Ash', draftWeek)).toContainText('Draft');
    await expect(weekendRowOf('Ana Ash', publishedWeek)).not.toContainText('Draft');
    await expect(panelOf('Ana Ash')).toContainText(
      'Worked or planned 2 of 4 weekend days on record, the Draft included.',
    );
  });

  test('opens a Shift from the panel with a tap target of at least 44 px, and returns to the panel', async () => {
    await openWeek(publishedWeek);
    await openPanelOf('Ana Ash');
    const edit = panelOf('Ana Ash').getByRole('button', { name: /Ana Ash's Shift on .*09:00–13:00/ });
    await expect.poll(async () => (await edit.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(minimumTapHeight);
    await edit.click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
    await expect(
      page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Add another Shift' }),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeHidden();
    await expect(panelOf('Ana Ash')).toBeVisible();
    await edit.click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Add another Shift' }).click();
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Add a Shift' })).toBeHidden();
    await expect(edit).toBeFocused();
  });

  test('copies the Staff Link from the panel, and Escape, Back and the back arrow close only the link', async ({
    browserName,
  }, testInfo) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openWeek(draftWeek);
    await page.getByRole('link', { name: 'Previous Week' }).click();
    await expect(page.getByRole('heading', { name: weekHeadingName(publishedWeek) })).toBeVisible();
    const rotaUrl = page.url();
    await openPanelOf('Ana Ash');
    const opener = panelOf('Ana Ash').getByRole('button', { name: 'Staff Link for Ana Ash' });
    await expect(opener).toBeInViewport({ ratio: 1 });
    await screenshotCloseUp(panelOf('Ana Ash'), { name: 'panel-with-staff-link', browserName, testInfo });
    const link = page.getByRole('dialog', { name: 'Staff Link', exact: true });
    await opener.click();
    await expect(link.getByRole('link', { name: 'Open' })).toBeVisible();
    await expect(link.getByRole('link', { name: 'Choose in WhatsApp who gets Ana Ash' })).toBeVisible();
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    await link.getByRole('button', { name: 'Copy link' }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/s\/[^/]+$/);
    await page.keyboard.press('Escape');
    await expect(link).toBeHidden();
    await expect(opener).toBeFocused();
    await opener.click();
    await expect(link).toBeVisible();
    await page.goBack();
    await expect(link).toBeHidden();
    await expect(panelOf('Ana Ash')).toBeVisible();
    await expect(opener).toBeFocused();
    await opener.click();
    await link.getByRole('button', { name: 'Back' }).click();
    await expect(link).toBeHidden();
    await expect(opener).toBeFocused();
    expect(page.url()).toBe(rotaUrl);
  });

  test('closes with the back arrow, with no button to the Rota at the bottom', async () => {
    await openWeek(publishedWeek);
    await openPanelOf('Ana Ash');
    await panelOf('Ana Ash').getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('marks a Draft Week’s weekend, and removes a Staff Member with no Shifts from the Rota', async ({
    browserName,
  }, testInfo) => {
    await openWeek(draftWeek);
    await openPanelOf('Bo Birch');
    const panel = panelOf('Bo Birch');
    await expect(panel.getByText('No Shifts on this Rota this Week.')).toBeVisible();
    await expect(weekendRowOf('Bo Birch', draftWeek).getByRole('cell')).toHaveText([/Draft/, 'Off', 'Off']);
    await screenshotStep(page, { browserName, testInfo });
    await panel.getByRole('button', { name: 'Remove from this Week' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('table', { name: 'Rota' })).not.toContainText('Bo Birch');
    await expect(page.getByRole('button', { name: /^Cai Cole/ })).toBeFocused();
  });

  test('opens from the details beside the name, not only the name', async () => {
    await openWeek(publishedWeek);
    await page.getByRole('table', { name: 'Rota' }).getByText('4h of 10h').click();
    await expect(panelOf('Ana Ash')).toBeVisible();
    await panelOf('Ana Ash').getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('keeps the name row one 44 px line at 360 px, with no Remove icon', async ({ browserName }, testInfo) => {
    await openWeek(draftWeek);
    const details = page.getByRole('button', { name: /^Ana Ash/ });
    const detailsBox = await details.boundingBox();
    expect(detailsBox?.height ?? 0).toBeGreaterThanOrEqual(minimumTapHeight);
    expect(detailsBox?.height ?? 0).toBeLessThan(minimumTapHeight * 1.5);
    await expect(page.getByRole('button', { name: /^Remove .* from this week$/ })).toHaveCount(0);
    await screenshotStep(page, { browserName, testInfo });
    await screenshotCloseUp(page.getByRole('table', { name: 'Rota' }).locator('tbody').first(), {
      name: 'row-header',
      browserName,
      testInfo,
    });
  });

  for (const size of [phone360, { width: 384, height: 832 }, { width: 412, height: 915 }]) {
    for (const textSize of [100, 115, 130]) {
      test(`lines every row’s hours up on the right at ${size.width} px and ${textSize}% text, with a long name and several badges`, async ({
        browserName,
      }, testInfo) => {
        await resizeWindow(page, size);
        await openWeek(draftWeek);
        await page.addStyleTag({
          content: `html { font-size: ${textSize}%; -webkit-text-size-adjust: ${textSize}%; text-size-adjust: ${textSize}%; }`,
        });
        await screenshotStep(page, { browserName, testInfo });
        const rows = await page.getByRole('table', { name: 'Rota' }).evaluate((table) =>
          [...table.querySelectorAll('tbody')].map((row) => {
            const opener = row.querySelector(':scope th button[aria-describedby]');
            const [left, hours] = [...(opener?.querySelector(':scope > span')?.children ?? [])].map((part) =>
              part.getBoundingClientRect(),
            );
            const box = opener?.getBoundingClientRect();
            return left && hours && box
              ? { right: Math.round(box.right - hours.right), clear: left.right <= hours.left }
              : null;
          }),
        );
        const withHours = rows.filter((row) => row !== null);
        expect(withHours.length).toBeGreaterThan(2);
        expect(new Set(withHours.map(({ right }) => right)).size).toBe(1);
        expect(withHours.every(({ clear }) => clear)).toBe(true);
      });
    }
  }

  for (const size of [phone360, { width: 384, height: 832 }]) {
    test(`keeps a long name to one line at ${size.width} px, and the panel and Staff Link fit it`, async ({
      browserName,
    }, testInfo) => {
      await resizeWindow(page, size);
      await openWeek(draftWeek);
      const nameOf = (name: string) =>
        page.getByRole('button', { name: new RegExp(`^${name}`) }).getByText(name, { exact: true });
      const short = await nameOf('Ana Ash').boundingBox();
      const long = await nameOf(longName).boundingBox();
      expect(long?.height ?? 0).toBeLessThanOrEqual((short?.height ?? 0) + 2);
      await openPanelOf('Bartholomew');
      await expect(page.getByRole('dialog', { name: longName })).toBeVisible();
      const opener = page.getByRole('button', { name: `Staff Link for ${longName}` });
      await expect(opener).toBeInViewport({ ratio: 1 });
      await screenshotCloseUp(page.getByRole('dialog', { name: longName }), {
        name: 'long-name-panel',
        browserName,
        testInfo,
      });
      await opener.click();
      const link = page.getByRole('dialog', { name: 'Staff Link', exact: true });
      await expect(link.getByRole('link', { name: 'Open' })).toBeVisible();
      await expect.poll(() => link.evaluate((dialog) => dialog.scrollWidth - dialog.clientWidth)).toBe(0);
      await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
      await link.getByRole('button', { name: 'Back' }).click();
      await page.getByRole('dialog', { name: longName }).getByRole('button', { name: 'Back' }).click();
    });
  }

  test('shows the full name in a tooltip on hover, only when the name is cut', async ({ browser }) => {
    const mouseContext = await browser.newContext({ viewport: phone360 });
    const mousePage = await openPageIn(mouseContext);
    await logIn(mousePage, owner, venueName);
    await mousePage.goto(`/venues/${venueId}/rota/${draftWeek}`);
    const grid = mousePage.getByRole('table', { name: 'Rota' });
    await grid.getByText('Ana Ash', { exact: true }).hover();
    await expect(mousePage.getByRole('tooltip')).toHaveCount(0);
    await grid.getByText(longName, { exact: true }).hover();
    await expect(mousePage.getByRole('tooltip')).toHaveText(longName);
    await mouseContext.close();
  });

  test('on a computer, removing from the panel puts focus on the next row’s name', async ({ browser }) => {
    const computerContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const computerPage = await openPageIn(computerContext);
    await logIn(computerPage, owner, venueName);
    await computerPage.goto(`/venues/${venueId}/rota/${draftWeek}`);
    await computerPage.getByRole('button', { name: 'Cai Cole: weekends and Bank Holidays' }).click();
    await computerPage
      .getByRole('dialog', { name: 'Cai Cole' })
      .getByRole('button', { name: 'Remove from this Week' })
      .click();
    await expect(computerPage.getByRole('dialog')).toHaveCount(0);
    await expect(computerPage.getByRole('table', { name: 'Rota' })).not.toContainText('Cai Cole');
    await expect(computerPage.getByRole('button', { name: 'Cy Cole: weekends and Bank Holidays' })).toBeFocused();
    await computerContext.close();
  });

  test('removes a Staff Member from the week from their panel, after the confirmation', async () => {
    await openWeek(draftWeek);
    await openPanelOf('Cy Cole');
    await panelOf('Cy Cole').getByRole('button', { name: 'Remove from this Week' }).click();
    const confirmation = page.getByRole('alertdialog');
    await expect(confirmation).toContainText('Remove Cy Cole and their 1 Shift?');
    await confirmation.getByRole('button', { name: 'Cancel' }).click();
    await expect(panelOf('Cy Cole')).toBeVisible();
    await panelOf('Cy Cole').getByRole('button', { name: 'Remove from this Week' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.getByRole('table', { name: 'Rota' })).not.toContainText('Cy Cole');
  });

  test('on a computer, closing a running removal from the panel leaves focus on the next name, not the page', async ({
    browser,
  }) => {
    const computerContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const computerPage = await openPageIn(computerContext);
    await logIn(computerPage, owner, venueName);
    await computerPage.goto(`/venues/${venueId}/rota/${draftWeek}`);
    await computerPage.getByRole('button', { name: `${longName}: weekends and Bank Holidays` }).click();
    await computerPage
      .getByRole('dialog', { name: longName })
      .getByRole('button', { name: 'Remove from this Week' })
      .click();
    const held = Promise.withResolvers<undefined>();
    await computerPage.route('**/api/**', async (route) => {
      if (route.request().method() === 'DELETE') {
        await held.promise;
      }
      await route.continue();
    });
    await computerPage.getByRole('alertdialog').getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(computerPage.locator('[role="dialog"]')).toHaveCount(0);
    await computerPage.getByRole('alertdialog').getByRole('button', { name: 'Close' }).click();
    await expect(computerPage.getByRole('alertdialog')).toHaveCount(0);
    await expect(computerPage.getByRole('button', { name: 'Ana Ash: weekends and Bank Holidays' })).toBeFocused();
    held.resolve(undefined);
    await expect(computerPage.getByRole('alertdialog')).toHaveCount(0);
    await expect(computerPage.getByRole('table', { name: 'Rota' })).not.toContainText(longName);
    await computerContext.close();
  });

  test('lists each Shift this Week on one line with its length, and Edit opens Edit Shift', async ({
    browserName,
  }, testInfo) => {
    const week = addDays(draftWeek, 7);
    const venue = { id: venueId, timeZone: 'Europe/London' };
    const chef = await roleNamed(owner, { venueId, name: 'Chef' });
    const di = await addStaffMember(owner, venueId, { name: 'Di Dunn', roleId: chef.id });
    await setOpeningHours(owner, venueId, {
      weekdays: [1, 2, 3, 4, 5, 6, 7],
      periods: [{ opensAt: '12:00', closesAt: '23:00' }],
    });
    for (const [day, startTime, endTime, untilClose] of [
      [0, '17:00', '21:00', false],
      [0, '09:00', '12:30', false],
      [1, '18:00', '02:00', false],
      [2, '14:00', '23:00', true],
      [3, '17:00', '23:30', false],
      [4, '07:00', '12:00', false],
    ] as const) {
      await addShift(owner, venue, {
        staffMemberId: di.id,
        date: addDays(week, day),
        startTime,
        endTime,
        untilClose,
      });
    }
    await resizeWindow(page, phone360);
    await openWeek(week);
    const overnight = page
      .getByRole('table', { name: 'Rota' })
      .getByRole('button', { name: /^Edit Di Dunn's Shift on .*18:00–02:00 \(\+1\)/ });
    await expect(overnight).toHaveText('18:0002:00');
    await screenshotCloseUp(page.getByRole('table', { name: 'Rota' }), {
      name: 'overnight-box',
      browserName,
      testInfo,
    });
    await openPanelOf('Di Dunn');
    const lines = panelOf('Di Dunn').getByRole('list', { name: 'This Week' }).getByRole('listitem');
    await expect(lines).toHaveText([
      /^Mon 09:00–12:30, 3h 30m/,
      /^Mon 17:00–21:00, 4h/,
      /^Tue 18:00–02:00 \(\+1\), 8h/,
      /^Wed 14:00–close, 10h/,
      /^Thu 17:00–23:30, 6h 30m/,
      /^Fri 07:00–12:00, 5h/,
    ]);
    await expect(lines.filter({ hasText: 'Fri 07:00' })).toContainText('has a warning');
    await expect(lines.filter({ hasText: 'Tue 18:00' })).not.toContainText('has a warning');
    await screenshotCloseUp(panelOf('Di Dunn'), { name: 'this-week', browserName, testInfo });
    const edit = lines.first().getByRole('button', { name: /^Edit Di Dunn's Shift on .*09:00–12:30/ });
    await edit.click();
    const dialog = page.getByRole('dialog', { name: 'Edit Shift' });
    await pickTime(dialog, 'End', '13:00');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(dialog).toBeHidden();
    await expect(lines.first()).toContainText('Mon 09:00–13:00, 4h');
    await expect(lines.first().getByRole('button', { name: /^Edit / })).toBeFocused();
    await setOpeningHours(owner, venueId, { weekdays: [3], periods: [] });
    await openWeek(week);
    await openPanelOf('Di Dunn');
    const untilCloseLine = lines.filter({ hasText: 'Wed 14:00' });
    await expect(untilCloseLine).toContainText('has a warning, No close time, Venue closed');
    await expect(untilCloseLine.getByRole('button', { name: /^Edit / })).toHaveAccessibleDescription(/No close time/);
  });

  test('on a Published Week, removes them and their Shift, then offers no Remove', async () => {
    await openWeek(publishedWeek);
    await openPanelOf('Ana Ash');
    await panelOf('Ana Ash').getByRole('button', { name: 'Remove from this Week' }).click();
    const confirmation = page.getByRole('alertdialog');
    await expect(confirmation).toContainText('Their Staff Link shows it as removed once you Send Updates.');
    await expect(confirmation.getByRole('button', { name: 'Cancel' })).toBeVisible();
    await confirmation.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('table', { name: 'Rota' })).toContainText('Removed from Rota');
    await openPanelOf('Ana Ash');
    await expect(panelOf('Ana Ash').getByText('No Shifts on this Rota this Week.')).toBeVisible();
    await expect(panelOf('Ana Ash').getByRole('button', { name: 'Remove from this Week' })).toHaveCount(0);
  });
});

test.describe.serial('Remove from this Week, for the only person on the Rota', () => {
  let context: BrowserContext;
  let page: Page;
  let venueId: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    const owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    await addStaffMember(owner, venueId, { name: 'Ana Ash', roleId: chef.id });
    context = await browser.newContext({ viewport: phone360, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    await page.goto(`/venues/${venueId}/rota/${addDays(await thisWeekShownTo(page, venueId), 7)}`);
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('cannot be tapped again while it saves, and leaves focus on the Week heading', async () => {
    const held = Promise.withResolvers<undefined>();
    let removals = 0;
    await page.route('**/api/**', async (route) => {
      if (route.request().method() === 'DELETE') {
        removals += 1;
        await held.promise;
      }
      await route.continue();
    });
    const name = page.getByRole('button', { name: /^Ana Ash/ });
    const remove = page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('button', { name: 'Remove from this Week' });
    await name.click();
    await remove.click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: /^Week of / })).toBeFocused();
    await name.click();
    await expect(remove).toBeDisabled();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    held.resolve(undefined);
    await expect(name).toHaveCount(0);
    expect(removals).toBe(1);
  });

  test('leaves focus on the Week heading on a computer too', async () => {
    await page.unroute('**/api/**');
    await resizeWindow(page, { width: 1280, height: 800 });
    const week = addDays(await thisWeekShownTo(page, venueId), 14);
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(page.getByRole('link', { name: 'Today' })).toBeVisible();
    await page.getByRole('combobox', { name: 'Add a row' }).selectOption({ label: 'Ana Ash' });
    await page.getByRole('button', { name: 'Add row' }).click();
    await page.getByRole('button', { name: /^Ana Ash/ }).click();
    await page.getByRole('dialog', { name: 'Ana Ash' }).getByRole('button', { name: 'Remove from this Week' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: weekHeadingName(week) })).toBeFocused();
  });
});
