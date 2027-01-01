import { addDays, plan } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page, type Route } from '@playwright/test';
import { STUB_HOLD_UNTIL_RELEASED, releaseHeldStub } from './anthropic-stub';
import { openPageIn, screenshotStep } from './journey-page';
import { startGif } from './record-gif';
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

const venueName = 'The Quiet Keyboard';

let context: BrowserContext;
let page: Page;
let owner: Owner;
let venueId: string;
let firstWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
  venueId = venue.id;
  await putVenueOnPlan(venueId, plan.preview);
  const floor = await addRole(owner, { venueId, name: 'Floor' });
  await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: floor.id, email: 'sam@example.com' });
  await addShiftNeed(owner, venueId, {
    roleId: floor.id,
    weekday: 1,
    startTime: '09:00',
    endTime: '17:00',
    headcount: 1,
  });
  context = await browser.newContext({
    viewport: { width: 360, height: 740 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  });
  page = await openPageIn(context);
  await logIn(page, owner, venueName);
  firstWeek = addDays(await thisWeekShownTo(page, venueId), 14);
});

test.afterAll(async () => {
  await context.close();
});

test.describe.serial('when the Owner lets a draft run to its end on a phone', () => {
  const release = crypto.randomUUID();
  let gif: Awaited<ReturnType<typeof startGif>>;

  test.beforeAll(async () => {
    await openDraftForm(firstWeek);
    await instructionsBox().fill(`${STUB_HOLD_UNTIL_RELEASED} ${release}`);
    gif = await startGif(draftDialog(), { name: 'draft-without-keyboard' });
  });

  test.afterAll(async () => {
    await gif.stop();
  });

  test('pressing Draft leaves the Instructions box without the cursor', async ({ browserName }, testInfo) => {
    await gif.press(draftDialog().getByRole('button', { name: 'Draft', exact: true }));
    await expect(draftDialog().getByText('1 Shift added')).toBeVisible();
    await expect(instructionsBox()).not.toBeFocused();
    await screenshotStep(page, { browserName, testInfo, name: 'drafting', viewportOnly: true });
  });

  test('the draft ending, with Stop focused, leaves the box without the cursor', async ({ browserName }, testInfo) => {
    await draftDialog().getByRole('button', { name: 'Stop' }).focus();
    await releaseHeldStub(release);
    await expect(draftDialog().locator('p', { hasText: 'Finished: 3 Shifts added' })).toBeVisible();
    await expect(instructionsBox()).not.toBeFocused();
    await screenshotStep(page, { browserName, testInfo, name: 'finished', viewportOnly: true });
  });
});

test.describe.serial('when the Owner closes the question while the drafted Shifts are removed on a phone', () => {
  let held: Route;

  test.beforeAll(async () => {
    await openDraftForm(addDays(firstWeek, 14));
    await draftDialog().getByRole('button', { name: 'Draft', exact: true }).tap();
    await expect(draftDialog().locator('p', { hasText: 'Finished: 3 Shifts added' })).toBeVisible();
    await page.route('**/drafted-shifts', (route) => {
      held = route;
    });
    await draftDialog().getByRole('button', { name: 'Clear Shifts drafted by AI' }).tap();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Remove Shifts' }).tap();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Close' }).tap();
    await expect(draftDialog().getByRole('button', { name: 'Clear Shifts drafted by AI' })).toBeFocused();
  });

  test.afterAll(async () => {
    await page.unroute('**/drafted-shifts');
  });

  test('the answer leaves the Instructions box without the cursor', async () => {
    await held.continue();
    await expect(draftDialog().getByRole('button', { name: 'Clear Shifts drafted by AI' })).toHaveCount(0);
    await expect(instructionsBox()).not.toBeFocused();
  });
});

test.describe.serial('when the Owner stops a draft on a phone', () => {
  const release = crypto.randomUUID();

  test.beforeAll(async () => {
    await openDraftForm(addDays(firstWeek, 7));
    await instructionsBox().fill(`${STUB_HOLD_UNTIL_RELEASED} ${release}`);
    await draftDialog().getByRole('button', { name: 'Draft', exact: true }).tap();
    await expect(draftDialog().getByText('1 Shift added')).toBeVisible();
    await instructionsBox().blur();
  });

  test('Stop leaves the Instructions box without the cursor', async () => {
    await draftDialog().getByRole('button', { name: 'Stop' }).tap();
    await expect(draftDialog().getByRole('button', { name: 'Retry' })).toBeVisible();
    await expect(instructionsBox()).not.toBeFocused();
  });

  test('Retry leaves the Instructions box without the cursor', async () => {
    await draftDialog().getByRole('button', { name: 'Retry' }).tap();
    await expect(draftDialog().getByRole('button', { name: 'Stop' })).toBeVisible();
    await expect(instructionsBox()).not.toBeFocused();
    await releaseHeldStub(release);
  });
});

function draftDialog() {
  return page.getByRole('dialog', { name: 'Draft with AI' });
}

function instructionsBox() {
  return draftDialog().getByLabel('Instructions for this Week (optional)');
}

async function openDraftForm(week: string) {
  await page.goto(`/venues/${venueId}/rota/${week}`);
  await page.getByRole('main').getByRole('button', { name: 'Draft with AI' }).tap();
}
