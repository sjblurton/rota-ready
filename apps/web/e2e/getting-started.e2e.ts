import { expect, test, type Locator, type Page } from '@playwright/test';
import { planAllows } from '@rota-ready/shared';
import { openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import { createVenue, logIn, signUpOwner, type Owner } from './seed';
import { resizeWindow } from './resize-window';

async function scrollEveryImageIntoView(images: Locator) {
  const all = await images.all();
  for (const image of all) {
    await image.scrollIntoViewIfNeeded();
  }
}

const venueName = 'The Rose & Crown';
const taskCards: (string | RegExp)[] = [
  'Set up your Venue',
  'Add your staff',
  'Build a week',
  'Copy last week',
  'Publish and send Staff Links',
  "See who's seen their Shifts",
  'Change a published Week',
  /^Draft a week with AI\s*Paid extra$/,
  'Staff: put your Shifts on your phone',
];
const venueSetUpSteps = [
  'On the Settings tab, go to Roles and add the Roles people work, such as Bar or Floor.',
  'If different people run different parts of your Venue, such as the kitchen and the bar, click Add a Department for each. Each Department has its own Opening Hours.',
  'Click Edit on a day to set its Opening Hours. On a phone, tap the day.',
  "For a date you're closed or open different hours, such as Christmas Day, click Add Special Day. On a phone, tap the Special Days line, then Add a Special Day. Tick Repeat every year if it comes round every year. You can also open the day on the Rota and click Make it a Special Day.",
  "Under Bank Holidays, choose your part of the UK, then click Make it a Special Day next to one to close or change your hours that day every year, even when its date moves, as Easter Monday's does. You can also open its day on the Rota and click Make it a Special Day. On a phone, tap the Bank Holidays line, then tap one.",
];
const staffAddingSteps = [
  'On the Staff tab, fill in the Name and Role, add an Email if they have one, then click Add staff member. On a phone, tap Add a staff member, tick every Role they can work, the usual one first or picked under Usual Role, then tap Add.',
  "Click a Staff Member's Roles, tick every Role they can work and choose their usual Role. On a phone, tap their name first. Their page has Roles, Hours, Note and Unavailable.",
  'Click their Hours to set their Target Hours and Maximum Hours.',
  'Open their Note to write down anything you want to remember about them.',
  "Open their Unavailable section to add dates they can't work. On a phone, tap On dates, then Add dates.",
];
const copyLastWeekSteps = [
  'Click Next Week until you reach a Week with no Shifts yet.',
  "Click Copy Last Week to fill it with last Week's Shifts, moved forward seven days.",
  'Check the Shifts it added, and click one to change it.',
];
const buildAWeekSteps = [
  "Click the + on the day, in the Staff Member's row.",
  'Pick the Role for the Shift.',
  'Tap a recent time, or pick the Start and End times.',
  'Click Add Shift.',
  'The Shift shows on the Rota. Click it to change or delete it.',
  "Tap a day's heading to see who works that day and who could.",
];
const publishSteps = [
  'Click Publish, once the Week has Shifts and looks right.',
  "Click Publish again to confirm. On Free, Rota Ready won't message anyone.",
  'Click Message the group to tell your staff group on WhatsApp that the Rota is out.',
  'Send a Staff Link to anyone new, or who asks for theirs, with WhatsApp or Copy link. Without a mobile number, use Choose in WhatsApp and pick their chat.',
  'To find a link again, click Staff Link on their row on the Staff tab, or click their name on the Rota.',
];
const changeSteps = [
  'Click a Shift on a Published Week.',
  'Change its day, times or Staff Member, then click Save changes.',
  'The Shift shows Changed and Not seen on your Rota. Staff still see the old Shift.',
  'Click Send Updates.',
  "Click Send Updates again to confirm. On Free, Rota Ready won't message anyone.",
  'Click Message the group to say the Rota has changed, and send a Staff Link with WhatsApp or Copy link to anyone who needs it.',
];
const draftSteps = [
  "Open a Draft Week that hasn't started.",
  'Click Draft with AI.',
  'Click Draft, and watch the Shifts appear.',
  'Check each Shift marked Drafted by AI.',
  'Click a Shift to change or delete it.',
  'Click Publish when the Week looks right.',
];
const confirmedSteps = [
  'Open a Published Week on the Rota.',
  'Read the badge under each Shift: Not seen or Seen. On a phone, a tick means Seen and a crossed-out speech bubble means Not seen. Open the Shift to read it in words.',
  'Click a Needs cover badge to read the reason, if they gave one. On a phone, or from the purple message at the top of the Week, open the Shift to read it.',
  "No reply means the Shift has started and it isn't marked Seen.",
];
function overviewOf(steps: string[]) {
  return `The whole screen with each step ringed and numbered. ${steps.map((step, index) => `${index + 1}. ${step}`).join(' ')}`;
}

async function textLeftInPlainEnglish(root: Locator): Promise<string[]> {
  return root.evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const texts: string[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim();
      if (text) {
        texts.push(text);
      }
    }
    return texts.filter((text) => !/^\[.*\]$/s.test(text));
  });
}

test.describe.serial('The Getting started page', () => {
  let page: Page;
  let owner: Owner;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    page = await openJourneyPage(browser);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test("opens from the landing page's header and shows the task cards and the Plans card", async () => {
    await page.goto('/');
    await page.getByRole('banner').getByRole('link', { name: 'Help' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Getting started');
    await expect(page.getByRole('region', { name: 'Free and Pro' })).toContainText(
      `up to ${planAllows.free.staffMemberLimit} Staff Members`,
    );
    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveText(['Pick a task', 'Free and Pro']);
  });

  test('offers a logged-out visitor Log in and Sign up', async () => {
    await expect(page.getByRole('banner').getByRole('link', { name: 'Sign up' })).toBeVisible();
    await expect(page.getByRole('banner').getByRole('link', { name: 'Log in' })).toBeVisible();
  });

  test('shows a card for each task, in order', async ({ browserName }, testInfo) => {
    const cards = page.getByRole('region', { name: 'Pick a task' });
    await expect(cards.getByRole('link')).toHaveText(taskCards);
    await screenshotCloseUp(cards, { name: 'task-cards', browserName, testInfo });
  });

  test('opens Set up your Venue from its card with a step and a picture for each', async ({
    browserName,
  }, testInfo) => {
    await page.getByRole('region', { name: 'Pick a task' }).getByRole('link', { name: 'Set up your Venue' }).click();
    await expect(page).toHaveURL(/\/help\/set-up-your-venue$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Set up your Venue');
    const steps = page.getByRole('main').locator('ol > li');
    await expect(steps).toHaveText(venueSetUpSteps);
    await expect(page.getByRole('main').getByRole('img')).toHaveCount(venueSetUpSteps.length + 1);
    await expect(page.getByRole('img', { name: overviewOf(venueSetUpSteps) })).toBeVisible();
    for (const step of venueSetUpSteps) {
      await expect(page.getByRole('img', { name: step, exact: true })).toBeVisible();
    }
    const images = page.getByRole('main').getByRole('img');
    await scrollEveryImageIntoView(images);
    await expect
      .poll(() => images.evaluateAll((all) => all.every((image) => (image as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
    await screenshotCloseUp(steps.first(), { name: 'first-step', browserName, testInfo });
  });

  test('ends Set up your Venue with its last step and no Tips', async () => {
    await expect(page.getByRole('main').getByRole('heading', { name: 'Tips' })).toHaveCount(0);
  });

  test('goes back to all the help from Set up your Venue', async () => {
    await page.getByRole('link', { name: 'All help' }).click();
    await expect(page).toHaveURL(/\/help$/);
  });

  test('opens Add your staff from its card with a step and a picture for each', async ({ browserName }, testInfo) => {
    await page.getByRole('region', { name: 'Pick a task' }).getByRole('link', { name: 'Add your staff' }).click();
    await expect(page).toHaveURL(/\/help\/add-your-staff$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Add your staff');
    const steps = page.getByRole('main').locator('ol > li');
    await expect(steps).toHaveText(staffAddingSteps);
    await expect(page.getByRole('main').getByRole('img')).toHaveCount(staffAddingSteps.length + 1);
    await expect(page.getByRole('img', { name: overviewOf(staffAddingSteps) })).toBeVisible();
    for (const step of staffAddingSteps) {
      await expect(page.getByRole('img', { name: step, exact: true })).toBeVisible();
    }
    const images = page.getByRole('main').getByRole('img');
    await scrollEveryImageIntoView(images);
    await expect
      .poll(() => images.evaluateAll((all) => all.every((image) => (image as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
    await screenshotCloseUp(steps.first(), { name: 'first-step', browserName, testInfo });
  });

  test('ends Add your staff with Tips on Unavailable days and archiving', async ({ browserName }, testInfo) => {
    const tipItems = page.getByRole('main').locator('ul > li');
    await expect(tipItems).toHaveText([
      /Every week.*Monday to Friday before 12:00/,
      /Free allows up to 15 Staff Members.*archive them/,
    ]);
    await screenshotCloseUp(page.getByRole('main').locator('[data-slot="card"]'), {
      name: 'tips',
      browserName,
      testInfo,
    });
  });

  test('goes back to all the help from Add your staff', async () => {
    await page.getByRole('link', { name: 'All help' }).click();
    await expect(page).toHaveURL(/\/help$/);
  });

  test('opens Copy last week from its card with a step and a picture for each', async ({ browserName }, testInfo) => {
    await page.getByRole('region', { name: 'Pick a task' }).getByRole('link', { name: 'Copy last week' }).click();
    await expect(page).toHaveURL(/\/help\/copy-last-week$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Copy last week');
    const steps = page.getByRole('main').locator('ol > li');
    await expect(steps).toHaveText(copyLastWeekSteps);
    await expect(page.getByRole('main').getByRole('img')).toHaveCount(copyLastWeekSteps.length + 1);
    await expect(page.getByRole('img', { name: overviewOf(copyLastWeekSteps) })).toBeVisible();
    for (const step of copyLastWeekSteps) {
      await expect(page.getByRole('img', { name: step, exact: true })).toBeVisible();
    }
    const images = page.getByRole('main').getByRole('img');
    await scrollEveryImageIntoView(images);
    await expect
      .poll(() => images.evaluateAll((all) => all.every((image) => (image as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
    await screenshotCloseUp(steps.first(), { name: 'first-step', browserName, testInfo });
  });

  test('ends Copy last week with Tips on the empty Week, overlapping Shifts, empty rows and Departments', async ({
    browserName,
  }, testInfo) => {
    const tipItems = page.getByRole('main').locator('ul > li');
    await expect(tipItems).toHaveText([
      /only shows on a Draft Week with no Shifts/,
      /would overlap one the Staff Member already has is left out.*the \+ on the day/,
      /Look for empty rows: everyone in the Department gets one/,
      /each Department's tab copies its own last Week/,
    ]);
    await screenshotCloseUp(page.getByRole('main').locator('[data-slot="card"]'), {
      name: 'tips',
      browserName,
      testInfo,
    });
  });

  test('goes back to all the help from Copy last week', async () => {
    await page.getByRole('link', { name: 'All help' }).click();
    await expect(page).toHaveURL(/\/help$/);
  });

  test('opens Publish and send Staff Links from its card with a step and a picture for each', async ({
    browserName,
  }, testInfo) => {
    await page
      .getByRole('region', { name: 'Pick a task' })
      .getByRole('link', { name: 'Publish and send Staff Links' })
      .click();
    await expect(page).toHaveURL(/\/help\/publish-and-send-staff-links$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Publish and send Staff Links');
    const steps = page.getByRole('main').locator('ol > li');
    await expect(steps).toHaveText(publishSteps);
    await expect(page.getByRole('main').getByRole('img')).toHaveCount(publishSteps.length + 1);
    await expect(page.getByRole('img', { name: overviewOf(publishSteps) })).toBeVisible();
    for (const step of publishSteps) {
      await expect(page.getByRole('img', { name: step, exact: true })).toBeVisible();
    }
    const images = page.getByRole('main').getByRole('img');
    await scrollEveryImageIntoView(images);
    await expect
      .poll(() => images.evaluateAll((all) => all.every((image) => (image as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
    await screenshotCloseUp(steps.first(), { name: 'first-step', browserName, testInfo });
  });

  test('ends Publish and send Staff Links with Tips on checking first, Departments, privacy and Pro', async ({
    browserName,
  }, testInfo) => {
    const tipItems = page.getByRole('main').locator('ul > li');
    await expect(tipItems).toHaveText([
      /can't unpublish a Rota/,
      /each one is published on its own/,
      /send it only to them/,
      /stays the same until you click Make a new link/,
      /On Pro, coming soon, Rota Ready emails each Staff Member/,
    ]);
    await screenshotCloseUp(page.getByRole('main').locator('[data-slot="card"]'), {
      name: 'tips',
      browserName,
      testInfo,
    });
  });

  test('goes back to all the help from Publish and send Staff Links', async () => {
    await page.getByRole('link', { name: 'All help' }).click();
    await expect(page).toHaveURL(/\/help$/);
  });

  test("opens See who's seen their Shifts from its card with a step and a picture for each", async ({
    browserName,
  }, testInfo) => {
    await page
      .getByRole('region', { name: 'Pick a task' })
      .getByRole('link', { name: "See who's seen their Shifts" })
      .click();
    await expect(page).toHaveURL(/\/help\/see-whos-confirmed$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("See who's seen their Shifts");
    const steps = page.getByRole('main').locator('ol > li');
    await expect(steps).toHaveText(confirmedSteps);
    await expect(page.getByRole('main').getByRole('img')).toHaveCount(confirmedSteps.length + 1);
    await expect(page.getByRole('img', { name: overviewOf(confirmedSteps) })).toBeVisible();
    for (const step of confirmedSteps) {
      await expect(page.getByRole('img', { name: step, exact: true })).toBeVisible();
    }
    const images = page.getByRole('main').getByRole('img');
    await scrollEveryImageIntoView(images);
    await expect
      .poll(() => images.evaluateAll((all) => all.every((image) => (image as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
    await screenshotCloseUp(steps.first(), { name: 'first-step', browserName, testInfo });
  });

  test("ends See who's seen their Shifts with Tips on Not seen, changed Shifts and Departments", async ({
    browserName,
  }, testInfo) => {
    const tipItems = page.getByRole('main').locator('ul > li');
    await expect(tipItems).toHaveText([
      /message anyone still Not seen/,
      /Click Send Updates to put it on their Staff Link\. On Free, tell them yourself/,
      /check every tab/,
    ]);
    await screenshotCloseUp(page.getByRole('main').locator('[data-slot="card"]'), {
      name: 'tips',
      browserName,
      testInfo,
    });
  });

  test("goes back to all the help from See who's seen their Shifts", async () => {
    await page.getByRole('link', { name: 'All help' }).click();
    await expect(page).toHaveURL(/\/help$/);
  });

  test('opens Change a published Week from its card with a step and a picture for each', async ({
    browserName,
  }, testInfo) => {
    await page
      .getByRole('region', { name: 'Pick a task' })
      .getByRole('link', { name: 'Change a published Week' })
      .click();
    await expect(page).toHaveURL(/\/help\/change-a-published-week$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Change a published Week');
    const steps = page.getByRole('main').locator('ol > li');
    await expect(steps).toHaveText(changeSteps);
    await expect(page.getByRole('main').getByRole('img')).toHaveCount(changeSteps.length + 1);
    await expect(page.getByRole('img', { name: overviewOf(changeSteps) })).toBeVisible();
    for (const step of changeSteps) {
      await expect(page.getByRole('img', { name: step, exact: true })).toBeVisible();
    }
    const images = page.getByRole('main').getByRole('img');
    await scrollEveryImageIntoView(images);
    await expect
      .poll(() => images.evaluateAll((all) => all.every((image) => (image as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
    await screenshotCloseUp(steps.first(), { name: 'first-step', browserName, testInfo });
  });

  test('ends Change a published Week with Tips on new and Removed Shifts, notes, Staff Links, Discard changes and Departments', async ({
    browserName,
  }, testInfo) => {
    const tipItems = page.getByRole('main').locator('ul > li');
    await expect(tipItems).toHaveText([
      /shows New until you click Send Updates/,
      /and it shows Removed for the person who had it/,
      /only a Shift's notes or Role/,
      /Staff keep seeing the old Shift on their Staff Link until you click Send Updates/,
      /click Discard changes to put the Week back to what Staff Links show/,
      /click Send Updates on each Department's tab/,
    ]);
    await screenshotCloseUp(page.getByRole('main').locator('[data-slot="card"]'), {
      name: 'tips',
      browserName,
      testInfo,
    });
  });

  test('goes back to all the help from Change a published Week', async () => {
    await page.getByRole('link', { name: 'All help' }).click();
    await expect(page).toHaveURL(/\/help$/);
  });

  test('opens Draft a week with AI from its card with a step and a picture for each, and Paid extra', async ({
    browserName,
  }, testInfo) => {
    await page.getByRole('region', { name: 'Pick a task' }).getByRole('link', { name: 'Draft a week with AI' }).click();
    await expect(page).toHaveURL(/\/help\/draft-a-week-with-ai$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Draft a week with AI');
    await expect(page.getByRole('main').getByText('Paid extra', { exact: true })).toBeVisible();
    const steps = page.getByRole('main').locator('ol > li');
    await expect(steps).toHaveText(draftSteps);
    await expect(page.getByRole('main').getByRole('img')).toHaveCount(draftSteps.length + 1);
    await expect(page.getByRole('img', { name: overviewOf(draftSteps) })).toBeVisible();
    for (const step of draftSteps) {
      await expect(page.getByRole('img', { name: step, exact: true })).toBeVisible();
    }
    const images = page.getByRole('main').getByRole('img');
    await scrollEveryImageIntoView(images);
    await expect
      .poll(() => images.evaluateAll((all) => all.every((image) => (image as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
    await screenshotCloseUp(steps.first(), { name: 'first-step', browserName, testInfo });
  });

  test('ends Draft a week with AI with Tips on Shift Needs, Staff details, Instructions, Stop, clearing and checking Shifts', async ({
    browserName,
  }, testInfo) => {
    const tipItems = page.getByRole('main').locator('ul > li');
    await expect(tipItems).toHaveText([
      /Before you draft, add your Shift Needs in Settings/,
      /Target Hours, Maximum Hours, Note and Unavailable days/,
      /Use the Instructions box/,
      /Click Stop to keep the Shifts already added/,
      /Click Clear Shifts drafted by AI/,
      /Staff never see Drafted by AI/,
    ]);
    await screenshotCloseUp(page.getByRole('main').locator('[data-slot="card"]'), {
      name: 'tips',
      browserName,
      testInfo,
    });
  });

  test('goes back to all the help from Draft a week with AI', async () => {
    await page.getByRole('link', { name: 'All help' }).click();
    await expect(page).toHaveURL(/\/help$/);
  });

  test('opens Build a week from its card with a step and a picture for each', async ({ browserName }, testInfo) => {
    await page.getByRole('region', { name: 'Pick a task' }).getByRole('link', { name: 'Build a week' }).click();
    await expect(page).toHaveURL(/\/help\/build-a-week$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Build a week');
    const steps = page.getByRole('main').locator('ol > li');
    await expect(steps).toHaveText(buildAWeekSteps);
    await expect(page.getByRole('main').getByRole('img')).toHaveCount(buildAWeekSteps.length + 1);
    await expect(page.getByRole('img', { name: overviewOf(buildAWeekSteps) })).toBeVisible();
    for (const step of buildAWeekSteps) {
      await expect(page.getByRole('img', { name: step, exact: true })).toBeVisible();
    }
    await screenshotCloseUp(steps.first(), { name: 'first-step', browserName, testInfo });
  });

  test('shows every picture of Build a week loaded', async () => {
    const images = page.getByRole('main').getByRole('img');
    await scrollEveryImageIntoView(images);
    await expect
      .poll(() => images.evaluateAll((all) => all.every((image) => (image as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
  });

  test('ends Build a week with Tips on overnight Shifts, Until close, Rest and hours warnings', async ({
    browserName,
  }, testInfo) => {
    const tips = page.getByRole('main').getByRole('heading', { name: 'Tips' });
    await tips.scrollIntoViewIfNeeded();
    const tipItems = page.getByRole('main').locator('ul > li');
    await expect(tipItems).toHaveText([
      /same Shift on other days.*under Days.*Add Shift/,
      /Overnight Shift.*End hour marked next day/,
      /Until close.*when the Department closes/,
      /Rest badge.*less than 11 hours.*24-hour break/,
      /Unavailable or Max hours badge/,
    ]);
    await screenshotCloseUp(page.getByRole('main').locator('[data-slot="card"]'), {
      name: 'tips',
      browserName,
      testInfo,
    });
  });

  test('goes back to all the help from Build a week', async () => {
    await page.getByRole('link', { name: 'All help' }).click();
    await expect(page).toHaveURL(/\/help$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Getting started');
  });

  test('sends an address with no matching task to a not found message', async () => {
    await page.goto('/help/no-such-task');
    await expect(page.getByText("We couldn't find this page")).toBeVisible();
    await page.goto('/help');
  });

  test('shows what Pro will add from the Plans card', async () => {
    await page.getByRole('main').getByRole('button', { name: 'Upgrade to Pro' }).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Upgrade to Pro' })).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('fits a phone screen without scrolling sideways', async () => {
    await resizeWindow(page, { width: 390, height: 844 });
    await page.goto('/help');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Getting started');
    const scrollsSideways = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(scrollsSideways).toBe(false);
  });

  test('shows every string as pseudo-text with ?lng=pseudo', async () => {
    await resizeWindow(page, { width: 1280, height: 720 });
    await page.goto('/help?lng=pseudo');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^\[.*\]$/);
    expect(await textLeftInPlainEnglish(page.locator('body'))).toEqual([]);
  });

  test('shows every step and tip of Build a week as pseudo-text with ?lng=pseudo', async () => {
    await page.goto('/help/build-a-week?lng=pseudo');
    await expect(page.getByRole('img').first()).toBeVisible();
    const texts = await page.getByRole('main').locator('li').allTextContents();
    expect(texts.filter((text) => !/^\[.*\]$/s.test(text))).toEqual([]);
  });

  test('opens from the logged-in header', async () => {
    await logIn(page, owner, venueName);
    await page.getByRole('banner').getByRole('link', { name: 'Help' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Getting started');
    await expect(page.getByRole('region', { name: 'Pick a task' }).getByRole('link')).toHaveText(taskCards);
  });

  test('takes a logged-in Owner back to their Venue', async () => {
    await page.getByRole('banner').getByRole('link', { name: 'Back to your Venue' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(venueName);
  });

  test('keeps Help, Pro and Log out in the logged-in header on a phone', async () => {
    await resizeWindow(page, { width: 390, height: 844 });
    const header = page.getByRole('banner');
    await header.getByRole('button', { name: 'Menu' }).click();
    const menu = page.getByRole('menu');
    await expect(menu.getByRole('menuitem', { name: 'Help' })).toBeInViewport();
    await expect(menu.getByRole('menuitem', { name: 'Upgrade to Pro' })).toBeInViewport();
    await expect(menu.getByRole('menuitem', { name: 'Log out' })).toBeInViewport();
  });
});
