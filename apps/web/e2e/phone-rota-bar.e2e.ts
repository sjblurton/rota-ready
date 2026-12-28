import { addDays } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { openPageIn, screenshotStep, pickTime } from './journey-page';
import {
  addRole,
  addRotaRow,
  addShift,
  addStaffMember,
  createVenue,
  firstDepartmentPath,
  logIn,
  publishWeek,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
  weekHeadingName,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Bell';
const phone360 = { width: 360, height: 740 };
const minimumTapHeight = 44;
const barPadding = 16;
const freeStaffLimit = 15;

async function expectTapTarget(button: Locator) {
  await expect.poll(async () => (await button.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(minimumTapHeight);
}

const slowRunnerMarginMs = 10_000;

async function pauseClockWhereItIs(page: Page) {
  const shownTime = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(shownTime + slowRunnerMarginMs);
}

test.describe.serial('The phone Rota bar', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let emptyWeek: string;
  let draftWeek: string;
  let publishedWeek: string;
  let oneShiftWeek: string;
  let emptiedBeforeOpeningWeek: string;
  let emptiedWhileOpenWeek: string;
  let filledByButtonWeek: string;
  let filledFromMoreWeek: string;
  let slowCopyWeek: string;
  const shiftPaths = new Map<string, string>();

  function bar() {
    return page.getByRole('region', { name: 'Rota actions' });
  }

  function moreButton() {
    return bar().getByRole('button', { name: 'More' });
  }

  function moreScreen() {
    return page.getByRole('dialog', { name: 'More' });
  }

  function inMore(name: string) {
    return moreScreen().getByRole('button', { name });
  }

  async function openWeek(week: string) {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(page.getByRole('heading', { name: weekHeadingName(week) })).toBeVisible();
  }

  async function deleteAsAnotherManager(week: string) {
    const response = await owner.api.delete(shiftPaths.get(week) ?? '');
    expect(response.ok()).toBe(true);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    const ana = await addStaffMember(owner, venueId, { name: 'Ana Ash', roleId: chef.id, email: 'ana@example.com' });
    await addStaffMember(owner, venueId, { name: 'Bo Birch', roleId: chef.id, email: 'bo@example.com' });
    context = await browser.newContext({ viewport: phone360, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    emptyWeek = addDays(await thisWeekShownTo(page, venueId), 7);
    draftWeek = addDays(emptyWeek, 7);
    publishedWeek = addDays(emptyWeek, 14);
    oneShiftWeek = addDays(emptyWeek, 21);
    emptiedBeforeOpeningWeek = addDays(emptyWeek, 28);
    emptiedWhileOpenWeek = addDays(emptyWeek, 35);
    filledByButtonWeek = addDays(emptyWeek, 49);
    filledFromMoreWeek = addDays(emptyWeek, 63);
    slowCopyWeek = addDays(emptyWeek, 77);
    const departmentPath = await firstDepartmentPath(owner, venueId);
    const weeksWithAShift = [
      addDays(emptyWeek, -7),
      draftWeek,
      publishedWeek,
      oneShiftWeek,
      emptiedBeforeOpeningWeek,
      emptiedWhileOpenWeek,
      addDays(filledByButtonWeek, -7),
      addDays(filledFromMoreWeek, -7),
      addDays(slowCopyWeek, -7),
    ];
    for (const week of weeksWithAShift) {
      const shift = await addShift(
        owner,
        { id: venueId, timeZone: 'Europe/London' },
        {
          staffMemberId: ana.id,
          date: addDays(week, 2),
          startTime: '09:00',
          endTime: '13:00',
        },
      );
      shiftPaths.set(week, `${departmentPath}/rotas/${week}/shifts/${shift.id}`);
    }
    await publishWeek(owner, { venueId, weekStart: publishedWeek });
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('puts Publish in a bar at the bottom, with tap targets of at least 44 px', async ({ browserName }, testInfo) => {
    await openWeek(draftWeek);
    await expect(bar().getByRole('button', { name: 'Publish' })).toBeVisible();
    await expectTapTarget(bar().getByRole('button', { name: 'Publish' }));
    await expectTapTarget(moreButton());
    const more = await moreButton().boundingBox();
    const publish = await bar().getByRole('button', { name: 'Publish' }).boundingBox();
    expect(more?.width).toBe(publish?.width);
    const box = await bar().boundingBox();
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeCloseTo(phone360.height, 0);
    await expect(page.getByRole('button', { name: 'Publish' })).toHaveCount(1);
    await screenshotStep(page, { browserName, testInfo });
  });

  test('keeps the last row reachable above the bar', async () => {
    await openWeek(draftWeek);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const barBox = await bar().boundingBox();
    const lastRow = await page.getByRole('table', { name: 'Rota' }).locator('tbody tr').last().boundingBox();
    expect((lastRow?.y ?? 0) + (lastRow?.height ?? 0)).toBeLessThanOrEqual(barBox?.y ?? 0);
  });

  test('opens the Publish confirmation over the bar', async () => {
    await openWeek(draftWeek);
    await bar().getByRole('button', { name: 'Publish' }).click();
    const confirmation = page.getByRole('alertdialog');
    await expect(confirmation).toBeVisible();
    await expect(confirmation.getByRole('button', { name: 'Publish' })).toBeVisible();
    await confirmation.getByRole('button', { name: 'Back' }).click();
    await expect(bar().getByRole('button', { name: 'Publish' })).toBeFocused();
  });

  test('opens More as a full screen of big buttons', async ({ browserName }, testInfo) => {
    await openWeek(draftWeek);
    await moreButton().click();
    await expect(moreScreen()).toBeVisible();
    await expect.poll(() => moreScreen().boundingBox()).toEqual({ x: 0, y: 0, ...phone360 });
    await expect(inMore('Add someone to the Rota')).toBeVisible();
    await expect(inMore('Copy Last Week')).toHaveCount(0);
    await expect(inMore('Back to the Rota')).toHaveCount(0);
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expectTapTarget(inMore('Add someone to the Rota'));
    await screenshotStep(page, { browserName, testInfo });
    await inMore('Back').click();
    await expect(moreScreen()).toBeHidden();
    await expect(moreButton()).toBeFocused();
  });

  test('names the Week in More the way the heading does, across two months and two years', async ({
    browserName,
  }, testInfo) => {
    await openWeek('2024-12-30');
    await expect(page.getByRole('heading', { level: 2 })).toHaveText('30 Dec to 5 Jan 2025');
    await moreButton().click();
    await expect(moreScreen()).toHaveAccessibleDescription('30 Dec to 5 Jan 2025');
    await screenshotStep(page, { browserName, testInfo });
  });

  test("closes More on the phone's Back button and returns focus to More", async () => {
    await openWeek(draftWeek);
    await page.getByRole('link', { name: 'Previous Week' }).click();
    await expect(page).toHaveURL(new RegExp(`/rota/${addDays(draftWeek, -7)}`));
    const nextWeek = page.getByRole('link', { name: 'Next Week' });
    await expect(nextWeek).toHaveAttribute('href', new RegExp(`/rota/${draftWeek}`));
    await nextWeek.click();
    await expect(page).toHaveURL(new RegExp(`/rota/${draftWeek}`));
    await expect(nextWeek).toHaveAttribute('href', new RegExp(`/rota/${addDays(draftWeek, 7)}`));
    await moreButton().click();
    await expect(moreScreen()).toBeVisible();
    await page.goBack();
    await expect(moreScreen()).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`/rota/${draftWeek}`));
    await expect(moreButton()).toBeFocused();
  });

  test('returns focus to More when Add someone to the Rota, opened from More, is closed', async () => {
    await openWeek(draftWeek);
    await moreButton().click();
    await inMore('Add someone to the Rota').click();
    const dialog = page.getByRole('dialog', { name: 'Add someone to the Rota' });
    await expect(dialog).toBeVisible();
    await expect(moreScreen()).toHaveCount(0);
    await expect(dialog.locator(':focus')).toHaveCount(1);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(moreButton()).toBeFocused();
  });

  test('adds a new Staff Member from More and returns focus to More', async () => {
    await openWeek(draftWeek);
    await moreButton().click();
    await inMore('Add someone to the Rota').click();
    await page.getByRole('button', { name: 'Add a new Staff Member' }).click();
    const newStaffMember = page.getByRole('dialog', { name: 'Add a new Staff Member' });
    await newStaffMember.getByLabel('Name').fill('Cy Cedar');
    await newStaffMember.getByLabel('Email').fill(`cy-${crypto.randomUUID()}@example.com`);
    await newStaffMember.getByRole('combobox', { name: 'Role', exact: true }).click();
    await page.getByRole('option', { name: 'Chef', exact: true }).click();
    await newStaffMember.getByRole('button', { name: 'Add staff member' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('table', { name: 'Rota' })).toContainText('Cy Cedar');
    await expect(moreButton()).toBeFocused();
  });

  test('shows Copy Last Week as a big button in an empty Week, and in More', async ({ browserName }, testInfo) => {
    await openWeek(emptyWeek);
    const copy = page.getByRole('main').getByRole('button', { name: 'Copy Last Week' });
    await expect(copy).toHaveCount(1);
    await expect.poll(async () => (await copy.boundingBox())?.height).toBe(64);
    const ruledBlock = await copy.locator('..').boundingBox();
    expect(ruledBlock).toMatchObject({ x: 0, width: phone360.width });
    await expect(page.getByRole('main').getByRole('button', { name: 'Draft with AI' })).toHaveCount(0);
    await screenshotStep(page, { browserName, testInfo });
    await moreButton().click();
    await expect(inMore('Copy Last Week')).toBeVisible();
    await expect(inMore('Add someone to the Rota')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(moreScreen()).toBeHidden();
  });

  test('shows no Copy Last Week button on a Week with no Shifts before it', async () => {
    await openWeek(addDays(emptyWeek, -14));
    await expect(moreButton()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy Last Week' })).toHaveCount(0);
  });

  test('copies last Week from the big button on an empty Week', async () => {
    await openWeek(filledByButtonWeek);
    await page.getByRole('main').getByRole('button', { name: 'Copy Last Week' }).click();
    await expect(page.getByRole('button', { name: /Ana Ash's Shift on .*09:00–13:00/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy Last Week' })).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 2 })).toBeFocused();
  });

  test('copies last Week from More, closing More and returning focus to it', async () => {
    await openWeek(filledFromMoreWeek);
    await moreButton().click();
    await inMore('Copy Last Week').click();
    await expect(moreScreen()).toBeHidden();
    await expect(page.getByRole('button', { name: /Ana Ash's Shift on .*09:00–13:00/ })).toBeVisible();
    await expect(moreButton()).toBeFocused();
  });

  test('disables the big button while Copy Last Week, chosen in More, is running', async () => {
    await openWeek(slowCopyWeek);
    const { promise: copyHeld, resolve: releaseCopy }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route(/\/copy-last-week$/, async (route) => {
      await copyHeld;
      await route.continue();
    });
    await moreButton().click();
    await inMore('Copy Last Week').click();
    await expect(moreScreen()).toBeHidden();
    await expect(page.getByRole('main').getByRole('button', { name: 'Copy Last Week' })).toBeDisabled();
    releaseCopy();
    await expect(page.getByRole('button', { name: /Ana Ash's Shift on .*09:00–13:00/ })).toBeVisible();
    await page.unroute(/\/copy-last-week$/);
  });

  async function pressNextWeekAndHoldIt() {
    const { promise: weekHeld, resolve: releaseWeek }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.clock.install();
    await openWeek(draftWeek);
    await page.route(new RegExp(`/api/.*/${publishedWeek}`), async (route) => {
      await weekHeld;
      await route.continue();
    });
    await pauseClockWhereItIs(page);
    await page.getByRole('link', { name: 'Next Week' }).click();
    return releaseWeek;
  }

  test.describe('when More is tapped while the next Week loads', () => {
    let releaseWeek: () => void;

    test.beforeAll(async () => {
      releaseWeek = await pressNextWeekAndHoldIt();
      await moreButton().click();
    });

    test.afterAll(async () => {
      releaseWeek();
      await page.unrouteAll({ behavior: 'wait' });
      await page.clock.resume();
    });

    test('opens nothing', async () => {
      await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 300 });
    });

    test('still shows the Week being left', async () => {
      await expect(page.getByRole('heading', { name: weekHeadingName(draftWeek) })).toBeVisible();
    });

    test.describe('when the next Week then arrives and More is tapped again', () => {
      test.beforeAll(async () => {
        await page.clock.resume();
        releaseWeek();
        await page.getByRole('heading', { name: weekHeadingName(publishedWeek) }).waitFor();
        await moreButton().click();
      });

      test.afterAll(async () => {
        await page.keyboard.press('Escape');
      });

      test('opens More', async () => {
        await expect(moreScreen()).toBeVisible();
      });
    });
  });

  test.describe('when Enter is pressed on More while the next Week loads', () => {
    let releaseWeek: () => void;

    test.beforeAll(async () => {
      releaseWeek = await pressNextWeekAndHoldIt();
      await moreButton().press('Enter');
    });

    test.afterAll(async () => {
      releaseWeek();
      await page.unrouteAll({ behavior: 'wait' });
      await page.clock.resume();
    });

    test('opens nothing', async () => {
      await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 300 });
    });

    test('still shows the Week being left', async () => {
      await expect(page.getByRole('heading', { name: weekHeadingName(draftWeek) })).toBeVisible();
    });
  });

  test('keeps Publish disabled in an empty Week, with the reason as text it is described by', async ({
    browserName,
  }, testInfo) => {
    await openWeek(emptyWeek);
    const publish = bar().getByRole('button', { name: 'Publish' });
    await expect(publish).toBeDisabled();
    await expect(publish).toHaveAccessibleDescription('Add a Shift before you Publish.');
    await expect(page.getByRole('main').getByText('Add a Shift before you Publish.')).toBeVisible();
    await screenshotStep(page, { browserName, testInfo });
  });

  test('disables Publish again once the last Shift of the Week is deleted', async () => {
    await openWeek(oneShiftWeek);
    const publish = bar().getByRole('button', { name: 'Publish' });
    await expect(publish).toBeEnabled();
    await page
      .getByRole('table', { name: 'Rota' })
      .getByRole('button', { name: /Ana Ash's Shift on .*09:00–13:00/ })
      .click();
    await page.getByRole('dialog', { name: 'Edit Shift' }).getByRole('button', { name: 'Delete Shift' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(publish).toBeDisabled();
    await expect(publish).toHaveAccessibleDescription('Add a Shift before you Publish.');
  });

  test('stops the confirm, and says why, when another Manager emptied the Week before Publish was opened', async () => {
    await openWeek(emptiedBeforeOpeningWeek);
    await expect(bar().getByRole('button', { name: 'Publish' })).toBeEnabled();
    await deleteAsAnotherManager(emptiedBeforeOpeningWeek);
    await bar().getByRole('button', { name: 'Publish' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByText('Add a Shift before you Publish.')).toBeVisible();
    const confirm = dialog.getByRole('button', { name: 'Publish' });
    await expect(confirm).toBeDisabled();
    await expect(confirm).toHaveAccessibleDescription('Add a Shift before you Publish.');
    await dialog.getByRole('button', { name: 'Back' }).click();
  });

  test('closes Publish and shows the empty Week when another Manager empties it while Publish is open', async () => {
    await openWeek(emptiedWhileOpenWeek);
    await bar().getByRole('button', { name: 'Publish' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByRole('button', { name: 'Publish' })).toBeEnabled();
    await deleteAsAnotherManager(emptiedWhileOpenWeek);
    await dialog.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByText('This Week has no Shifts. Add a Shift before you Publish.')).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await expect(bar().getByRole('button', { name: 'Publish' })).toBeDisabled();
    await expect(page.getByRole('button', { name: /Ana Ash's Shift on / })).toHaveCount(0);
  });

  test('swaps Publish for Send Updates once a Published Shift changes, and has no main button before', async ({
    browserName,
  }, testInfo) => {
    await openWeek(publishedWeek);
    await expect(bar().getByRole('button', { name: 'Publish' })).toHaveCount(0);
    await expect(bar().getByRole('button', { name: 'Send Updates' })).toHaveCount(0);
    await expect.poll(async () => (await moreButton().boundingBox())?.width).toBe(phone360.width - barPadding * 2);
    await screenshotStep(page, { browserName, testInfo, name: 'more-alone' });
    await page
      .getByRole('table', { name: 'Rota' })
      .getByRole('button', { name: /Ana Ash's Shift on .*09:00–13:00/ })
      .click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await pickTime(edit, 'Start', '10:00');
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(edit).toBeHidden();
    await expect(bar().getByRole('button', { name: 'Send Updates' })).toBeVisible();
    await screenshotStep(page, { browserName, testInfo });
    await bar().getByRole('button', { name: 'Send Updates' }).click();
    const confirmation = page.getByRole('alertdialog');
    await confirmation.getByRole('button', { name: 'Send Updates' }).click();
    await confirmation.getByRole('button', { name: 'Done' }).click();
    await expect(bar().getByRole('button', { name: 'Send Updates' })).toHaveCount(0);
  });

  test('leaves the computer layout without the bar', async () => {
    await resizeWindow(page, { width: 1280, height: 800 });
    await openWeek(draftWeek);
    await expect(bar()).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Publish' })).toBeVisible();
    await resizeWindow(page, phone360);
  });
});

test.describe.serial('The phone Rota bar on a Venue with no room for another Staff Member', () => {
  let context: BrowserContext;
  let page: Page;
  let venueId: string;
  let draftWeek: string;
  let publishedWeek: string;
  let emptyWeek: string;

  function bar() {
    return page.getByRole('region', { name: 'Rota actions', includeHidden: true });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    const owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    const staffMembers = [];
    for (let number = 1; number <= freeStaffLimit; number++) {
      staffMembers.push(
        await addStaffMember(owner, venueId, {
          name: `Staff ${number}`,
          roleId: chef.id,
          email: `staff-${number}@example.com`,
        }),
      );
    }
    context = await browser.newContext({ viewport: phone360, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    draftWeek = addDays(await thisWeekShownTo(page, venueId), 7);
    publishedWeek = addDays(draftWeek, 7);
    for (const week of [draftWeek, publishedWeek]) {
      for (const staffMember of staffMembers) {
        await addShift(
          owner,
          { id: venueId, timeZone: 'Europe/London' },
          { staffMemberId: staffMember.id, date: addDays(week, 2), startTime: '09:00', endTime: '13:00' },
        );
      }
    }
    await publishWeek(owner, { venueId, weekStart: publishedWeek });
    emptyWeek = addDays(publishedWeek, 7);
    for (const staffMember of staffMembers) {
      await addRotaRow(owner, venueId, {
        departmentName: 'Main',
        weekStart: emptyWeek,
        staffMemberId: staffMember.id,
      });
    }
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('leaves More out of the bar on a Draft Week, so Publish fills it', async () => {
    await page.goto(`/venues/${venueId}/rota/${draftWeek}`);
    const publish = bar().getByRole('button', { name: 'Publish' });
    await expect.poll(async () => (await publish.boundingBox())?.width).toBe(phone360.width - barPadding * 2);
    await expect(bar().getByRole('button', { name: 'More' })).toHaveCount(0);
  });

  test('has no bar, and no room kept for one, on a Published Week with nothing to send', async () => {
    await page.goto(`/venues/${venueId}/rota/${publishedWeek}`);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
    await expect(bar()).toBeHidden();
    await expect(page.locator('[data-slot="phone-rota-bar"] button')).toHaveCount(0);
  });

  test('moves focus to the Rota when Copy Last Week was all More had', async () => {
    await page.goto(`/venues/${venueId}/rota/${emptyWeek}`);
    await bar().getByRole('button', { name: 'More' }).click();
    await page.getByRole('dialog', { name: 'More' }).getByRole('button', { name: 'Copy Last Week' }).click();
    await expect(bar().getByRole('button', { name: 'More' })).toHaveCount(0);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeFocused();
  });
});

test.describe.serial('The phone Rota bar on a Venue with room for one more Staff Member', () => {
  let context: BrowserContext;
  let page: Page;
  let venueId: string;
  let publishedWeek: string;

  test.beforeAll(async ({ browser, baseURL }) => {
    const owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    const staffMembers = [];
    for (let number = 1; number < freeStaffLimit; number++) {
      staffMembers.push(
        await addStaffMember(owner, venueId, {
          name: `Staff ${number}`,
          roleId: chef.id,
          email: `staff-${number}@example.com`,
        }),
      );
    }
    context = await browser.newContext({ viewport: phone360, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    publishedWeek = addDays(await thisWeekShownTo(page, venueId), 7);
    for (const staffMember of staffMembers) {
      await addShift(
        owner,
        { id: venueId, timeZone: 'Europe/London' },
        { staffMemberId: staffMember.id, date: addDays(publishedWeek, 2), startTime: '09:00', endTime: '13:00' },
      );
    }
    await publishWeek(owner, { venueId, weekStart: publishedWeek });
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('moves focus to the Rota when adding the last Staff Member takes More away', async () => {
    await page.goto(`/venues/${venueId}/rota/${publishedWeek}`);
    const more = page.getByRole('region', { name: 'Rota actions', includeHidden: true }).getByRole('button', {
      name: 'More',
    });
    await more.click();
    await page.getByRole('dialog', { name: 'More' }).getByRole('button', { name: 'Add someone to the Rota' }).click();
    await page.getByRole('button', { name: 'Add a new Staff Member' }).click();
    const newStaffMember = page.getByRole('dialog', { name: 'Add a new Staff Member' });
    await newStaffMember.getByLabel('Name').fill('Zed Last');
    await newStaffMember.getByLabel('Email').fill(`zed-${crypto.randomUUID()}@example.com`);
    await newStaffMember.getByRole('combobox', { name: 'Role', exact: true }).click();
    await page.getByRole('option', { name: 'Chef', exact: true }).click();
    await newStaffMember.getByRole('button', { name: 'Add staff member' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(more).toHaveCount(0);
    await expect(page.getByRole('table', { name: 'Rota' })).toBeFocused();
  });
});
