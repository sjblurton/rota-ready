import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, screenshotStep } from './journey-page';
import { createVenue, logIn, signUpOwner, type Owner } from './seed';

const venueName = 'The Rose & Crown';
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
    return page.getByRole('main').getByRole('heading', { level: 2 }).filter({ hasNotText: 'Steps' });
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

  test('explains that creating an account logs the Owner in, with no email to confirm', async () => {
    const accountStep = page.getByText(/Create an account with your email and a password/);
    await expect(accountStep).toHaveText(/and Rota Ready logs you in\. Give your Venue its name and timezone/);
    await expect(accountStep).not.toContainText('confirm your email');
    await expect(accountStep).not.toContainText('then log in');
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

  test('opens from the logged-in header', async () => {
    await logIn(page, owner, venueName);
    await page.getByRole('banner').getByRole('link', { name: 'Help' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Getting started');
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
