import { addDays } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Locator, type Page, type Request } from '@playwright/test';
import { STUB_HOLD_UNTIL_RELEASED, releaseHeldStub } from './anthropic-stub';
import { openPageIn, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addRole,
  addShiftNeed,
  addStaffMember,
  createVenue,
  logIn,
  putVenueOnPlan,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';
import { centreOf, swipeAcross } from './swipe';
import { resizeWindow } from './resize-window';
import { expectNothingCutOffSideways } from './phone-fit/check';

const venueName = 'The Phone Horse';
const phone360 = { width: 360, height: 740 };

async function boxOf(button: Locator) {
  const box = await button.boundingBox();
  if (!box) {
    throw new Error('The button is not on the screen');
  }
  return box;
}

function recordDraftsStarted(page: Page) {
  const started: string[] = [];
  const record = (request: Request) => {
    if (request.method() === 'POST' && request.url().endsWith('/draft')) {
      started.push(request.url());
    }
  };
  page.on('request', record);
  return { started, stopRecording: () => page.off('request', record) };
}

test.describe.serial('Drafting and adding rows on the phone Rota', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let emptyWeek: string;
  let otherWeek: string;
  let thirdWeek: string;
  let fourthWeek: string;
  let fifthWeek: string;
  let sixthWeek: string;
  let eighthWeek: string;

  function bar() {
    return page.getByRole('region', { name: 'Rota actions' });
  }

  function moreButton() {
    return bar().getByRole('button', { name: 'More' });
  }

  function inMore(name: string) {
    return page.getByRole('dialog', { name: 'More' }).getByRole('button', { name });
  }

  function draftDialog() {
    return page.getByRole('dialog', { name: 'Draft with AI' });
  }

  function samsShifts() {
    return page.getByRole('table', { name: 'Rota' }).getByRole('button', { name: /Sam Jones's Shift on/ });
  }

  async function expectAcrossTheBottom(button: Locator) {
    const screen = page.viewportSize() ?? phone360;
    await expect
      .poll(async () => {
        const box = await button.boundingBox();
        return !!box && box.width > screen.width * 0.8 && box.y + box.height > screen.height - 40;
      })
      .toBe(true);
  }

  async function expectFitsSmallPhoneWithLargerText() {
    await resizeWindow(page, { width: 320, height: 640 });
    await page.evaluate(() => (document.documentElement.style.fontSize = '150%'));
    await expectNothingCutOffSideways(page);
    await page.evaluate(() => (document.documentElement.style.fontSize = ''));
    await resizeWindow(page, phone360);
  }

  async function doubleTap({ x, y, width, height }: Awaited<ReturnType<typeof boxOf>>) {
    await page.touchscreen.tap(x + width / 2, y + height / 2);
    await page.touchscreen.tap(x + width / 2, y + height / 2);
  }

  async function openWeek(week: string) {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    await expect(
      page.getByRole('table', { name: 'Rota' }).or(page.getByText(/Nobody is on this Rota yet/)),
    ).toBeVisible();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    await putVenueOnPlan(venueId, 'preview');
    const floor = await addRole(owner, { venueId, name: 'Floor' });
    await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floor.id, email: 'sam@example.com' });
    await addShiftNeed(owner, venueId, {
      roleId: floor.id,
      weekday: 1,
      startTime: '09:00',
      endTime: '17:00',
      headcount: 1,
    });
    context = await browser.newContext({ viewport: phone360, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    emptyWeek = addDays(await thisWeekShownTo(page, venueId), 14);
    otherWeek = addDays(emptyWeek, 7);
    thirdWeek = addDays(emptyWeek, 14);
    fourthWeek = addDays(emptyWeek, 28);
    fifthWeek = addDays(emptyWeek, 35);
    sixthWeek = addDays(emptyWeek, 42);
    eighthWeek = addDays(emptyWeek, 56);
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('keeps drafting an empty Week after the first Shift lands and the dialog is closed, then tells the Owner it finished', async ({
    browserName,
  }, testInfo) => {
    await openWeek(emptyWeek);
    await expect(page.getByRole('main').getByRole('button', { name: 'Draft with AI' })).toBeVisible();
    await expect(bar().getByRole('button', { name: 'Draft with AI' })).toHaveCount(0);
    await page.getByRole('main').getByRole('button', { name: 'Draft with AI' }).click();
    await expect(draftDialog()).toBeVisible();
    await expect(draftDialog().getByRole('heading', { name: 'Draft with AI' })).toHaveCount(1);
    await expect(draftDialog().getByText(/^The AI adds Shifts to this Week's Draft/)).toHaveCount(1);
    await expect(draftDialog().getByRole('link', { name: /How does this work|Help/ })).toBeVisible();
    const release = crypto.randomUUID();
    await draftDialog()
      .getByLabel('Instructions for this Week (optional)')
      .fill(`${STUB_HOLD_UNTIL_RELEASED} ${release}`);
    await draftDialog().getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(draftDialog().getByText('1 Shift added')).toBeVisible();
    await draftDialog().getByRole('button', { name: 'Back' }).click();
    await expect(draftDialog()).toBeHidden();
    await expect(moreButton()).toBeFocused();
    await expect(bar().getByRole('button', { name: 'Publish' })).toBeDisabled();
    await expect(bar().getByRole('button', { name: 'Publish' })).toHaveAccessibleDescription(
      'Publish is off while the AI is drafting this Week.',
    );
    await expect(samsShifts()).toHaveCount(1);
    await screenshotStep(page, { browserName, testInfo, name: 'closed-mid-draft' });
    const grid = page.getByRole('table', { name: 'Rota' });
    await swipeAcross(page, { from: await centreOf(grid), sideways: -160 });
    await expect(page).toHaveURL(new RegExp(`/rota/${emptyWeek}`));
    await releaseHeldStub(release);
    await expect(page.locator('[data-sonner-toast]')).toContainText('Finished: 3 Shifts added');
    await expect(samsShifts()).toHaveCount(3);
    await expect(bar().getByRole('button', { name: 'Publish' })).toBeEnabled();
  });

  test('offers Draft with AI in More and shows how the draft ended', async () => {
    await moreButton().click();
    await inMore('Draft with AI').click();
    await expect(draftDialog().locator('p', { hasText: 'Finished: 3 Shifts added' })).toBeVisible();
    await draftDialog().getByRole('button', { name: 'Back' }).click();
    await expect(moreButton()).toBeFocused();
  });

  test('draws a drafted Shift with a dashed border and no icon, and says Drafted by AI in Edit Shift', async ({
    browserName,
  }, testInfo) => {
    const drafted = samsShifts().first();
    await expect(drafted).toHaveAccessibleName(/Drafted by AI$/);
    await expect(drafted).toHaveClass(/border-dashed/);
    await expect(drafted.locator('svg')).toHaveCount(0);
    await screenshotCloseUp(page.getByRole('table', { name: 'Rota' }), { name: 'drafted', browserName, testInfo });
    await drafted.click();
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await expect(edit.getByRole('list', { name: 'About this Shift' }).getByRole('listitem')).toHaveText([
      'Drafted by AI',
    ]);
    await page.keyboard.press('Escape');
    await expect(edit).toBeHidden();
  });

  test('does not offer Draft with AI in More once the Week is Published, even after a draft ran there', async () => {
    await bar().getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
    await moreButton().click();
    await expect(inMore('Add someone to the Rota')).toBeVisible();
    await expect(inMore('Draft with AI')).toHaveCount(0);
    await page.keyboard.press('Escape');
  });

  test('shows one status badge, and at most one Copy Last Week and Draft with AI, after changing Week forward and back', async () => {
    await openWeek(emptyWeek);
    const steps = [
      { link: 'Next Week', offset: 1 },
      { link: 'Next Week', offset: 2 },
      { link: 'Next Week', offset: 3 },
      { link: 'Previous Week', offset: 2 },
      { link: 'Previous Week', offset: 1 },
    ];
    for (const { link, offset } of steps) {
      const weekPath = new RegExp(`/rota/${addDays(emptyWeek, offset * 7)}`);
      const weekLink = page.getByRole('link', { name: link });
      await expect(weekLink).toHaveAttribute('href', weekPath);
      await weekLink.click();
      await expect(page).toHaveURL(weekPath);
      await expect(page.getByText('Draft', { exact: true })).toHaveCount(1);
      expect(await page.getByRole('button', { name: 'Copy Last Week' }).count()).toBeLessThanOrEqual(1);
      expect(await page.getByRole('button', { name: 'Draft with AI' }).count()).toBeLessThanOrEqual(1);
    }
  });

  test('keeps the end of the Rota clear of the bar', async () => {
    await openWeek(emptyWeek);
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const content = await page.getByRole('main').boundingBox();
    const barBox = await bar().boundingBox();
    expect((content?.y ?? 0) + (content?.height ?? 0)).toBeLessThanOrEqual((barBox?.y ?? 0) + 1);
  });

  test('tells the Owner to use More, then Add someone to the Rota, when nobody is on the Rota', async () => {
    await openWeek(otherWeek);
    await page.getByRole('button', { name: /^Sam Jones/ }).click();
    await page.getByRole('button', { name: 'Remove from this Week' }).click();
    await expect(page.getByText('Nobody is on this Rota yet. Select More, then Add someone to the Rota')).toBeVisible();
    await expect(page.getByText(/Add a row below/)).toHaveCount(0);
  });

  test('keeps another dialog open when a slow Add to the Rota finishes after its own dialog was closed', async () => {
    await openWeek(thirdWeek);
    await expect(page.getByText(/Nobody is on this Rota yet/)).toBeVisible();
    const { promise: rowHeld, resolve: releaseRow }: PromiseWithResolvers<void> = Promise.withResolvers();
    await page.route(/\/rows$/, async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }
      await rowHeld;
      await route.continue();
    });
    await moreButton().click();
    await inMore('Add someone to the Rota').click();
    const rowDialog = page.getByRole('dialog', { name: 'Add someone to the Rota' });
    await rowDialog.getByLabel('Staff Member').selectOption({ label: 'Sam Jones' });
    await rowDialog.getByRole('button', { name: 'Add to the Rota' }).click();
    await rowDialog.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await moreButton().click();
    await inMore('Add someone to the Rota').click();
    await expect(rowDialog).toBeVisible();
    releaseRow();
    await expect(page.getByRole('table', { name: 'Rota', includeHidden: true })).toContainText('Sam Jones');
    await expect(rowDialog).toBeVisible();
  });

  test('carries a running draft across the 1024 px breakpoint and back', async () => {
    await openWeek(fourthWeek);
    await page.getByRole('main').getByRole('button', { name: 'Draft with AI' }).click();
    const release = crypto.randomUUID();
    await draftDialog()
      .getByLabel('Instructions for this Week (optional)')
      .fill(`${STUB_HOLD_UNTIL_RELEASED} ${release}`);
    await draftDialog().getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(draftDialog().getByText('1 Shift added')).toBeVisible();
    await draftDialog().getByRole('button', { name: 'Back' }).click();
    await resizeWindow(page, { width: 1280, height: 800 });
    await expect(bar()).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Publish' })).toBeDisabled();
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    const panel = page.getByRole('region', { name: 'Draft with AI' });
    await expect(panel.getByText('1 Shift added')).toBeVisible();
    await releaseHeldStub(release);
    await expect(panel.locator('p', { hasText: 'Finished: 3 Shifts added' })).toBeVisible();
    await resizeWindow(page, phone360);
    await expect(bar()).toBeVisible();
    await moreButton().click();
    await inMore('Draft with AI').click();
    await expect(draftDialog().locator('p', { hasText: 'Finished: 3 Shifts added' })).toBeVisible();
    await draftDialog().getByRole('button', { name: 'Back' }).click();
  });

  test('puts toasts at the top while the phone layout is on, between 640 and 1023 px', async () => {
    await resizeWindow(page, { width: 800, height: 900 });
    await openWeek(fifthWeek);
    await page.getByRole('main').getByRole('button', { name: 'Draft with AI' }).click();
    await draftDialog().getByRole('button', { name: 'Draft', exact: true }).click();
    await draftDialog().getByRole('button', { name: 'Back' }).click();
    await expect(page.locator('[data-sonner-toast]')).toContainText('Finished', { timeout: 20_000 });
    await expect(page.locator('[data-sonner-toaster]')).toHaveAttribute('data-y-position', 'top');
    await resizeWindow(page, phone360);
  });

  test('tells the Owner the draft finished when the window got narrower with the computer panel open', async () => {
    await resizeWindow(page, { width: 1280, height: 800 });
    await openWeek(sixthWeek);
    await expect(bar()).toHaveCount(0);
    await page.getByRole('button', { name: 'Draft with AI' }).click();
    const panel = page.getByRole('region', { name: 'Draft with AI' });
    const release = crypto.randomUUID();
    await panel.getByLabel('Instructions for this Week (optional)').fill(`${STUB_HOLD_UNTIL_RELEASED} ${release}`);
    await panel.getByRole('button', { name: 'Draft', exact: true }).click();
    await expect(panel.getByText('1 Shift added')).toBeVisible();
    await resizeWindow(page, phone360);
    await expect(bar()).toBeVisible();
    await releaseHeldStub(release);
    await expect(page.locator('[data-sonner-toast]')).toContainText('Finished', { timeout: 20_000 });
  });

  for (const { width, height, textSize, weeksOn } of [
    { width: 390, height: 844, textSize: '100%', weeksOn: 63 },
    { width: 320, height: 640, textSize: '150%', weeksOn: 70 },
  ]) {
    test(`keeps Draft in place and Stop clear of it on a ${width} px phone with ${textSize} text`, async ({
      browserName,
    }, testInfo) => {
      const drafts = recordDraftsStarted(page);
      await resizeWindow(page, { width, height });
      await openWeek(addDays(emptyWeek, weeksOn));
      await page.evaluate((size) => (document.documentElement.style.fontSize = size), textSize);
      await page.getByRole('main').getByRole('button', { name: 'Draft with AI' }).click();
      const draft = draftDialog().getByRole('button', { name: 'Draft', exact: true });
      const stop = draftDialog().getByRole('button', { name: 'Stop' });
      const retry = draftDialog().getByRole('button', { name: 'Retry' });
      await expect(draftDialog().getByText(/drafts left/)).toBeVisible();
      await expectAcrossTheBottom(draft);
      await expectNothingCutOffSideways(page);
      const release = crypto.randomUUID();
      await draftDialog()
        .getByLabel('Instructions for this Week (optional)')
        .fill(`${STUB_HOLD_UNTIL_RELEASED} ${release}`);
      const draftBefore = await boxOf(draft);

      await doubleTap(draftBefore);
      await expect(draftDialog().getByText('1 Shift added')).toBeVisible();
      await expect(stop).toBeVisible();
      expect(drafts.started).toHaveLength(1);
      expect(await boxOf(draft)).toEqual(draftBefore);
      const stopBox = await boxOf(stop);
      expect(stopBox.y + stopBox.height).toBeLessThanOrEqual(draftBefore.y);
      await screenshotStep(page, { browserName, testInfo, name: `running-${width}`, viewportOnly: true });
      await expectNothingCutOffSideways(page);

      await draftDialog()
        .locator('[data-slot="dialog-body"]')
        .evaluate((body) => (body.scrollTop = body.scrollHeight));
      await doubleTap(stopBox);
      await releaseHeldStub(release);
      await expect(retry).toBeVisible();
      await expect(stop).toHaveCount(0);
      expect(drafts.started).toHaveLength(1);
      expect(await boxOf(draft)).toEqual(draftBefore);
      const retryBox = await boxOf(retry);
      expect(retryBox.y + retryBox.height <= stopBox.y || retryBox.y >= stopBox.y + stopBox.height).toBe(true);
      await screenshotStep(page, { browserName, testInfo, name: `stopped-${width}`, viewportOnly: true });
      await expectNothingCutOffSideways(page);

      drafts.stopRecording();
      await page.evaluate(() => (document.documentElement.style.fontSize = ''));
      await draftDialog().getByRole('button', { name: 'Back' }).click();
      await resizeWindow(page, phone360);
    });
  }

  test('puts Add to the Rota at the bottom of the screen, with a new Staff Member just above', async ({
    browserName,
  }, testInfo) => {
    await openWeek(eighthWeek);
    await page.getByRole('button', { name: /^Sam Jones/ }).click();
    await page.getByRole('button', { name: 'Remove from this Week' }).click();
    await moreButton().click();
    await inMore('Add someone to the Rota').click();
    const rowDialog = page.getByRole('dialog', { name: 'Add someone to the Rota' });
    await expect(rowDialog.getByRole('button', { name: 'Add a new Staff Member' })).toBeVisible();
    await screenshotStep(page, { browserName, testInfo, name: 'add-someone' });
    await expectAcrossTheBottom(rowDialog.getByRole('button', { name: 'Add to the Rota' }));
    await expectFitsSmallPhoneWithLargerText();
    await rowDialog.getByRole('button', { name: 'Back' }).click();
  });
});
