import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, screenshotCloseUp, screenshotStep } from './journey-page';
import { createVenue, logIn, signUpOwner, type Owner } from './seed';

const venueName = 'The Rose & Crown';
const taskCards: (string | RegExp)[] = [
  'Set up your Venue',
  'Add your staff',
  'Build a week',
  'Copy last week',
  'Publish and send Staff Links',
  "See who's confirmed",
  'Change a published Week',
  /^Draft a week with AI\s*Paid extra$/,
];
const setUpYourVenueSteps = [
  'On the Settings tab, click Manage Roles and add the Roles people work, such as Bar or Floor.',
  'If different people run different parts of your Venue, such as the kitchen and the bar, click Add a Department for each. Each Department has its own Opening Hours.',
  'Click Edit on a day to set its Opening Hours.',
  "For a date you're closed or open different hours, such as Christmas Day, click Add Special Day. Tick Repeat every year if it comes round every year.",
  "Under Bank Holidays, choose your part of the UK, then click Make it a Special Day next to one to close or change your hours that day every year, even when its date moves, as Easter Monday's does.",
];
const addYourStaffSteps = [
  'On the Staff tab, fill in the Name, Email and Role, then click Add staff member.',
  "Click a Staff Member's Roles, tick every Role they can work and choose their usual Role.",
  'Click their Hours to set their Target Hours and Maximum Hours.',
  'Open their Note to tell the AI anything it should know.',
  "Open their Unavailable section to add dates they can't work.",
];
const copyLastWeekSteps = [
  'Click Next Week until you reach a Week with no Shifts yet.',
  "Click Copy Last Week to fill it with last Week's Shifts, moved forward seven days.",
  'Check the Shifts it added, and click one to change it.',
];
const buildAWeekSteps = [
  "Click the + on the day, in the Staff Member's row.",
  'Pick the Role for the Shift.',
  'Pick the Start and End times.',
  'Click Add Shift.',
  'The Shift shows on the Rota. Click it to change or delete it.',
];
const publishSteps = [
  'Click Publish above the Rota, once the Week looks right.',
  'Click Publish again to confirm.',
  'Click Copy link next to a Staff Member, then send it to them, for example on WhatsApp. Do this for each one.',
  'To find a link again, click Staff Link on their row on the Staff tab.',
];
const changeSteps = [
  'Click a Shift on a Published Week.',
  'Change its day, times or Staff Member, then click Save changes.',
  'The Shift shows Changed, and its answer goes back to Pending.',
  'Click Send Updates above the Rota.',
  'Click Send Updates again to confirm.',
  'Click Copy link next to each Staff Member listed, then tell them what changed.',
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
  'Read the badge under each Shift: Pending or Confirmed.',
  'Click a Declined badge to read the reason, if they gave one.',
  'No reply means the Shift has started and they never answered.',
];
function overviewOf(steps: string[]) {
  return `The whole screen with each step ringed and numbered. ${steps.map((step, index) => `${index + 1}. ${step}`).join(' ')}`;
}
const stepHeadings = [
  'Sign up and set up your Venue',
  'Add your Staff Members',
  'Build the week',
  'Publish',
  'Responses',
  'Changing a published Rota',
  'Free and Pro',
];

async function textLeftInPlainEnglish(root: Locator): Promise<string[]> {
  return root.evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const texts: string[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent?.trim();
      if (text) texts.push(text);
    }
    return texts.filter((text) => !/^\[.*\]$/s.test(text));
  });
}

test.describe.serial('The Getting started page', () => {
  let page: Page;
  let owner: Owner;

  function stepHeadingsShown() {
    return page
      .getByRole('main')
      .getByRole('heading', { level: 2 })
      .filter({ hasNotText: /^(Steps|Pick a task)$/ });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    page = await openJourneyPage(browser);
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, browserName, testInfo);
  });

  test("opens from the landing page's header and shows the seven steps of a first week", async () => {
    await page.goto('/');
    await page.getByRole('banner').getByRole('link', { name: 'Help' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Getting started');
    await expect(stepHeadingsShown()).toHaveText(stepHeadings);
  });

  test('offers a logged-out visitor Log in and Sign up', async () => {
    await expect(page.getByRole('banner').getByRole('link', { name: 'Sign up' })).toBeVisible();
    await expect(page.getByRole('banner').getByRole('link', { name: 'Log in' })).toBeVisible();
  });

  test('shows a card for each task, in order', async ({ browserName }, testInfo) => {
    const cards = page.getByRole('region', { name: 'Pick a task' });
    await expect(cards.getByRole('link')).toHaveText(taskCards);
    await screenshotCloseUp(cards, 'task-cards', browserName, testInfo);
  });

  test('opens Set up your Venue from its card with a step and a picture for each', async ({
    browserName,
  }, testInfo) => {
    await page.getByRole('region', { name: 'Pick a task' }).getByRole('link', { name: 'Set up your Venue' }).click();
    await expect(page).toHaveURL(/\/help\/set-up-your-venue$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Set up your Venue');
    const steps = page.getByRole('main').locator('ol > li');
    await expect(steps).toHaveText(setUpYourVenueSteps);
    await expect(page.getByRole('main').getByRole('img')).toHaveCount(setUpYourVenueSteps.length + 1);
    await expect(page.getByRole('img', { name: overviewOf(setUpYourVenueSteps) })).toBeVisible();
    for (const step of setUpYourVenueSteps) {
      await expect(page.getByRole('img', { name: step, exact: true })).toBeVisible();
    }
    const images = page.getByRole('main').getByRole('img');
    for (const image of await images.all()) await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => images.evaluateAll((all) => all.every((image) => (image as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
    await screenshotCloseUp(steps.first(), 'first-step', browserName, testInfo);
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
    await expect(steps).toHaveText(addYourStaffSteps);
    await expect(page.getByRole('main').getByRole('img')).toHaveCount(addYourStaffSteps.length + 1);
    await expect(page.getByRole('img', { name: overviewOf(addYourStaffSteps) })).toBeVisible();
    for (const step of addYourStaffSteps) {
      await expect(page.getByRole('img', { name: step, exact: true })).toBeVisible();
    }
    const images = page.getByRole('main').getByRole('img');
    for (const image of await images.all()) await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => images.evaluateAll((all) => all.every((image) => (image as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
    await screenshotCloseUp(steps.first(), 'first-step', browserName, testInfo);
  });

  test('ends Add your staff with Tips on Unavailable days and archiving', async ({ browserName }, testInfo) => {
    const tipItems = page.getByRole('main').locator('ul > li');
    await expect(tipItems).toHaveText([
      /Every week.*Monday to Friday before 12:00/,
      /Free allows up to 15 Staff Members.*archive them/,
    ]);
    await screenshotCloseUp(page.getByRole('main').locator('[data-slot="card"]'), 'tips', browserName, testInfo);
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
    for (const image of await images.all()) await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => images.evaluateAll((all) => all.every((image) => (image as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
    await screenshotCloseUp(steps.first(), 'first-step', browserName, testInfo);
  });

  test('ends Copy last week with Tips on the empty Week, overlapping Shifts and Departments', async ({
    browserName,
  }, testInfo) => {
    const tipItems = page.getByRole('main').locator('ul > li');
    await expect(tipItems).toHaveText([
      /only shows on a Draft Week with no Shifts/,
      /would overlap one the Staff Member already has is left out.*the \+ on the day/,
      /each Department's tab copies its own last Week/,
    ]);
    await screenshotCloseUp(page.getByRole('main').locator('[data-slot="card"]'), 'tips', browserName, testInfo);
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
    for (const image of await images.all()) await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => images.evaluateAll((all) => all.every((image) => (image as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
    await screenshotCloseUp(steps.first(), 'first-step', browserName, testInfo);
  });

  test('ends Publish and send Staff Links with Tips on checking first, Departments, privacy and Pro', async ({
    browserName,
  }, testInfo) => {
    const tipItems = page.getByRole('main').locator('ul > li');
    await expect(tipItems).toHaveText([
      /can't unpublish a Rota/,
      /each one is published on its own/,
      /send it only to them/,
      /stays the same until you click Regenerate/,
      /On Pro, coming soon, Rota Ready emails each Staff Member/,
    ]);
    await screenshotCloseUp(page.getByRole('main').locator('[data-slot="card"]'), 'tips', browserName, testInfo);
  });

  test('goes back to all the help from Publish and send Staff Links', async () => {
    await page.getByRole('link', { name: 'All help' }).click();
    await expect(page).toHaveURL(/\/help$/);
  });

  test("opens See who's confirmed from its card with a step and a picture for each", async ({
    browserName,
  }, testInfo) => {
    await page.getByRole('region', { name: 'Pick a task' }).getByRole('link', { name: "See who's confirmed" }).click();
    await expect(page).toHaveURL(/\/help\/see-whos-confirmed$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("See who's confirmed");
    const steps = page.getByRole('main').locator('ol > li');
    await expect(steps).toHaveText(confirmedSteps);
    await expect(page.getByRole('main').getByRole('img')).toHaveCount(confirmedSteps.length + 1);
    await expect(page.getByRole('img', { name: overviewOf(confirmedSteps) })).toBeVisible();
    for (const step of confirmedSteps) {
      await expect(page.getByRole('img', { name: step, exact: true })).toBeVisible();
    }
    const images = page.getByRole('main').getByRole('img');
    for (const image of await images.all()) await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => images.evaluateAll((all) => all.every((image) => (image as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
    await screenshotCloseUp(steps.first(), 'first-step', browserName, testInfo);
  });

  test("ends See who's confirmed with Tips on Pending, changed Shifts and Departments", async ({
    browserName,
  }, testInfo) => {
    const tipItems = page.getByRole('main').locator('ul > li');
    await expect(tipItems).toHaveText([/message anyone still Pending/, /goes back to Pending/, /check every tab/]);
    await screenshotCloseUp(page.getByRole('main').locator('[data-slot="card"]'), 'tips', browserName, testInfo);
  });

  test("goes back to all the help from See who's confirmed", async () => {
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
    for (const image of await images.all()) await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => images.evaluateAll((all) => all.every((image) => (image as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
    await screenshotCloseUp(steps.first(), 'first-step', browserName, testInfo);
  });

  test('ends Change a published Week with Tips on Removed Shifts, notes, Staff Links and Departments', async ({
    browserName,
  }, testInfo) => {
    const tipItems = page.getByRole('main').locator('ul > li');
    await expect(tipItems).toHaveText([
      /and it shows Removed for the person who had it/,
      /only a Shift's notes or Role/,
      /click Send Updates soon after to tell them/,
      /click Send Updates on each Department's tab/,
    ]);
    await screenshotCloseUp(page.getByRole('main').locator('[data-slot="card"]'), 'tips', browserName, testInfo);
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
    for (const image of await images.all()) await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => images.evaluateAll((all) => all.every((image) => (image as HTMLImageElement).naturalWidth > 0)))
      .toBe(true);
    await screenshotCloseUp(steps.first(), 'first-step', browserName, testInfo);
  });

  test('ends Draft a week with AI with Tips on Shift Needs, Staff details, Instructions, Stop and the badge', async ({
    browserName,
  }, testInfo) => {
    const tipItems = page.getByRole('main').locator('ul > li');
    await expect(tipItems).toHaveText([
      /Add Shift Needs in Settings first/,
      /Target Hours, Maximum Hours, Note and Unavailable days/,
      /Use the Instructions box/,
      /Click Stop to keep the Shifts already added/,
      /Editing a Shift or Publishing the Week removes Drafted by AI/,
      /No Draft with AI button\?/,
    ]);
    await screenshotCloseUp(page.getByRole('main').locator('[data-slot="card"]'), 'tips', browserName, testInfo);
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
    await screenshotCloseUp(steps.first(), 'first-step', browserName, testInfo);
  });

  test('shows every picture of Build a week loaded', async () => {
    const images = page.getByRole('main').getByRole('img');
    for (const image of await images.all()) await image.scrollIntoViewIfNeeded();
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
      /Overnight Shift.*\(next day\)/,
      /Until close.*when the Department closes/,
      /Rest badge.*less than 11 hours.*24-hour break/,
      /Unavailable or Max hours badge/,
    ]);
    await screenshotCloseUp(page.getByRole('main').locator('[data-slot="card"]'), 'tips', browserName, testInfo);
  });

  test('goes back to all the help from Build a week', async () => {
    await page.getByRole('link', { name: 'All help' }).click();
    await expect(page).toHaveURL(/\/help$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Getting started');
  });

  test('sends an address with no matching task to a not found message', async () => {
    await page.goto('/help/no-such-task');
    await expect(page.getByText("We couldn't find what you were looking for.")).toBeVisible();
    await page.goto('/help');
  });

  test('explains that, when asked to check their email, the Owner opens the link to confirm the account and log in', async () => {
    const accountStep = page.getByText(/Create an account with your email and a password/);
    await expect(accountStep).toHaveText(
      /If Rota Ready asks you to check your email, open the link in it: that confirms your account and logs you in\. Give your Venue its name and timezone/,
    );
  });

  test('jumps to a step from the list of steps', async () => {
    await page.getByRole('navigation', { name: 'Steps' }).getByRole('link', { name: 'Free and Pro' }).click();
    await expect(page).toHaveURL(/\/help#plans$/);
    await expect(page.getByRole('heading', { name: 'Free and Pro' })).toBeInViewport();
  });

  test('explains a Rota for each Department in the Build the week step', async () => {
    await page.getByRole('navigation', { name: 'Steps' }).getByRole('link', { name: 'Build the week' }).click();
    await expect(page.getByRole('heading', { name: 'Build the week' })).toBeInViewport();
    await expect(page.getByText(/The Rota then has a tab for each Department/)).toBeVisible();
  });

  test('explains choosing the part of the UK for Bank Holidays', async () => {
    await expect(
      page.getByText(/choose your part of the UK \(England and Wales, Scotland or Northern Ireland\)/),
    ).toBeVisible();
  });

  test('explains making a Bank Holiday a Special Day that follows it every year', async () => {
    await expect(
      page.getByText(
        /Press Make it a Special Day next to one to close or open different hours that day every year, even when its date moves/,
      ),
    ).toBeVisible();
  });

  test('explains that Bank Holidays are marked on the Rota and never change the hours by themselves', async () => {
    await expect(page.getByText(/A Bank Holiday never changes your hours by itself/)).toBeVisible();
    await expect(
      page.getByText(
        /A Bank Holiday has a flag by its date, and a note at the top of the Week names each one, with Make it a Special Day next to any still to come that isn't one yet/,
      ),
    ).toBeVisible();
  });

  test("explains that a new Week starts with last Week's rows, and a Department's first Week with everyone in its Roles", async () => {
    await expect(
      page.getByText(
        /last Week's rows and no Shifts, and a Department's first Week with everyone who works one of its Roles/,
      ),
    ).toBeVisible();
  });

  test("explains a Staff Member's optional Target and Maximum Hours and their Note for the AI", async () => {
    await expect(
      page.getByText(/set the Target Hours and Maximum Hours they work each Week, and their Note for anything the AI/),
    ).toBeVisible();
  });

  test('explains that Add row can bring in anyone at the Venue, or a new Staff Member', async () => {
    await expect(page.getByText(/anyone else at the Venue \(they're given one of the Rota's Roles/)).toBeVisible();
  });

  test('explains that a Shift is added with the + in a day on the Rota, with one of the Roles they work there', async () => {
    await expect(
      page.getByText(
        /select the \+ in their row on a day to give them a Shift: a start, an end and one of the Roles they work in that Department/,
      ),
    ).toBeVisible();
  });

  test("explains that the Shift dialog can give them another of that Department's Roles", async () => {
    await expect(page.getByText(/another of that Department's Roles to give them/)).toBeVisible();
  });

  test('explains that New Role… in the Shift dialog creates a Role in that Department and gives it to them', async () => {
    await expect(page.getByText(/or New Role… to create one there and give it to them/)).toBeVisible();
  });

  test('explains the Today, past, closed day and Bank Holiday markers, and that those days still take Shifts', async () => {
    await expect(
      page.getByText(/The Rota marks Today, past days, closed days and Bank Holidays, with a key above the grid/),
    ).toBeVisible();
    await expect(
      page.getByText(/the Shift form warns when the Venue is closed that day, or when the Shift has already started/),
    ).toBeVisible();
  });

  test('explains rest warnings, and that a Shift with one can still be saved and Published', async () => {
    await expect(
      page.getByText(
        /less than 11 hours off between working days, or a Week with no 24-hour break, shows a Rest badge on the Rota/,
      ),
    ).toBeVisible();
    await expect(
      page.getByText(/the warning above the grid lists them\. Select one to go to that Shift or row/),
    ).toBeVisible();
  });

  test('explains the Unavailable shading and the Unavailable and Max hours badges, and that those Shifts can still be saved', async () => {
    await expect(
      page.getByText(/a darker tint for all day, and a lighter one with the times for part of the day/),
    ).toBeVisible();
    await expect(
      page.getByText(/each Shift of someone over their Maximum Hours for the Week shows a Max hours badge/),
    ).toBeVisible();
  });

  test('explains that Remove takes someone off the Week, but not once the Week has ended or their Shift has started', async () => {
    await expect(
      page.getByText(/Remove, under a name, takes that person off this Week's Rota with their Shifts on it/),
    ).toBeVisible();
  });

  test('explains that each Department has its own Opening Hours and Close-down Time, copied when it is added', async () => {
    await expect(
      page.getByText(/Each Department has its own Opening Hours and Close-down Time under its tab in A usual week/),
    ).toBeVisible();
  });

  test("explains that an Until close Shift ends at its own Department's close", async () => {
    await expect(page.getByText(/An Until close Shift ends when its own Department closes/)).toBeVisible();
  });

  test('explains that a Special Day can give one Department its own hours', async () => {
    await expect(
      page.getByText(
        /each Department shows its hours that day on one line: select the line to keep it on its usual Opening Hours, close it, or give it its own hours/,
      ),
    ).toBeVisible();
  });

  test('explains adding, changing, removing and copying Shift Needs on A usual week, on the Preview Plan', async () => {
    await expect(page.getByText(/Shift Needs are part of the Preview Plan, ready for Draft with AI/)).toBeVisible();
    await expect(page.getByText(/Under a day in A usual week, select \+ Shift Need and choose a Role/)).toBeVisible();
    await expect(page.getByText(/Select a Shift Need to change or remove it/)).toBeVisible();
    await expect(
      page.getByText(
        /A day's Edit lists its Shift Needs alongside its opening periods, one line each that you select to open and change/,
      ),
    ).toBeVisible();
  });

  test('explains that a From opening Shift Need starts at the first opening, following Special Days', async () => {
    await expect(
      page.getByText(
        /From opening starts when the Department opens that day, at its first opening if the day is split/,
      ),
    ).toBeVisible();
  });

  test('explains that someone who covers a Role counts towards its Shift Needs', async () => {
    await expect(
      page.getByText(/to let your Sous Chef cover the Head Chef, add Head Chef to the Roles they can work/),
    ).toBeVisible();
  });

  test('explains adding Unavailable dates on the Staff tab', async () => {
    await expect(page.getByText(/open the Unavailable section for them and add the dates/)).toBeVisible();
  });

  test('explains adding Unavailable every week on the Staff tab', async () => {
    await expect(
      page.getByText(
        /If they can never work certain times, such as Monday to Friday before 12:00, add them under Every week/,
      ),
    ).toBeVisible();
  });

  test('explains that Unavailable time over Shifts still saves and lists them', async () => {
    await expect(
      page.getByText(/Time that overlaps Shifts already on the Rota still saves, and lists those Shifts/),
    ).toBeVisible();
  });

  test('explains the Department filter on the Staff tab in the Build the week step', async () => {
    await expect(page.getByText(/the Department filter shows just the people who work in one/)).toBeVisible();
  });

  test('shows what Pro will add from the Free and Pro step', async () => {
    await page.getByRole('main').getByRole('button', { name: 'Upgrade to Pro' }).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Upgrade to Pro' })).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('fits a phone screen without scrolling sideways', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/help');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Getting started');
    const scrollsSideways = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(scrollsSideways).toBe(false);
  });

  test('shows every string as pseudo-text with ?lng=pseudo', async () => {
    await page.setViewportSize({ width: 1280, height: 720 });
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
    await page.setViewportSize({ width: 390, height: 844 });
    const header = page.getByRole('banner');
    await expect(header.getByRole('link', { name: 'Help' })).toBeInViewport();
    await expect(header.getByRole('button', { name: 'Upgrade to Pro' })).toBeInViewport();
    await expect(header.getByRole('button', { name: 'Log out' })).toBeInViewport();
  });
});
