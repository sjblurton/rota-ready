import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, phoneOptions, screenshotCloseUp } from './journey-page';

const phoneSteps = [
  'Tap the Next Week arrow (›) until you reach a Week with no Shifts yet.',
  "Tap Copy Last Week to fill it with last Week's Shifts, moved forward seven days.",
  'Check the Shifts it added, and tap one to change it.',
];
const computerSteps = [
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

const venuePhoneSteps = [
  'On the Settings tab, tap Roles, then Add a Role for each job people do, such as Bar or Floor.',
  'If different people run different parts of your Venue, such as the kitchen and the bar, tap Departments, then Add a Department for each. Each Department has its own Opening Hours.',
  'Tap Opening Hours, then tap a day to set it.',
  "For a date you're closed or open different hours, such as Christmas Day, tap Special Days, then Add a Special Day. Tick Repeat every year if it comes round every year. You can also open the day on the Rota and tap Make it a Special Day.",
  "Tap Bank Holidays, choose your part of the UK, then tap one to close or change your hours that day every year, even when its date moves, as Easter Monday's does. You can also open its day on the Rota and tap Make it a Special Day.",
];
const venueComputerSteps = [
  'On the Settings tab, go to Roles and add the Roles people work, such as Bar or Floor.',
  'If different people run different parts of your Venue, such as the kitchen and the bar, click Add a Department for each. Each Department has its own Opening Hours.',
  'Click Edit on a day to set its Opening Hours.',
  "For a date you're closed or open different hours, such as Christmas Day, click Add Special Day. Tick Repeat every year if it comes round every year. You can also open the day on the Rota and click Make it a Special Day.",
  "Under Bank Holidays, choose your part of the UK, then click Make it a Special Day next to one to close or change your hours that day every year, even when its date moves, as Easter Monday's does. You can also open its day on the Rota and click Make it a Special Day.",
];
const staffPhoneSteps = [
  'On the Staff tab, tap Add a staff member, fill in the Name, add an Email if they have one, tick every Role they can work, the usual one first or picked under Usual Role, then tap Add.',
  'Tap a Staff Member, then Roles. Tick every Role they can work, choose their usual Role and tap Save.',
  'Tap Hours to set their Target Hours and Maximum Hours.',
  'Tap Note to write down anything you want to remember about them.',
  "Tap Unavailable, then On dates and Add dates to add dates they can't work.",
];
const staffComputerSteps = [
  'On the Staff tab, fill in the Name and Role, add an Email if they have one, then click Add staff member.',
  "Click a Staff Member's Roles, tick every Role they can work and choose their usual Role.",
  'Click their Hours to set their Target Hours and Maximum Hours.',
  'Open their Note to write down anything you want to remember about them.',
  "Open their Unavailable section to add dates they can't work.",
];

test.describe.serial('Copy last week on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto('/help/copy-last-week');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(3);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the phone steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(phoneSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a phone', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('copy-last-week-phone-overview'),
      expect.stringContaining('copy-last-week-phone-step-1'),
      expect.stringContaining('copy-last-week-phone-step-2'),
      expect.stringContaining('copy-last-week-phone-step-3'),
    ]);
  });
});

test.describe.serial('Copy last week on a computer', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    await page.goto('/help/copy-last-week');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(3);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the computer steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(computerSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a computer', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('copy-last-week-overview'),
      expect.stringContaining('copy-last-week-step-1'),
      expect.stringContaining('copy-last-week-step-2'),
      expect.stringContaining('copy-last-week-step-3'),
    ]);
  });
});

test.describe.serial('Set up your Venue on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto('/help/set-up-your-venue');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(5);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the phone steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(venuePhoneSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a phone', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('set-up-your-venue-phone-overview'),
      expect.stringContaining('set-up-your-venue-phone-step-1'),
      expect.stringContaining('set-up-your-venue-phone-step-2'),
      expect.stringContaining('set-up-your-venue-phone-step-3'),
      expect.stringContaining('set-up-your-venue-phone-step-4'),
      expect.stringContaining('set-up-your-venue-phone-step-5'),
    ]);
  });
});

test.describe.serial('Set up your Venue on a computer', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    await page.goto('/help/set-up-your-venue');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(5);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the computer steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(venueComputerSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a computer', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('set-up-your-venue-overview'),
      expect.stringContaining('set-up-your-venue-step-1'),
      expect.stringContaining('set-up-your-venue-step-2'),
      expect.stringContaining('set-up-your-venue-step-3'),
      expect.stringContaining('set-up-your-venue-step-4'),
      expect.stringContaining('set-up-your-venue-step-5'),
    ]);
  });
});

test.describe.serial('Add your staff on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto('/help/add-your-staff');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(5);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the phone steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(staffPhoneSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a phone', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('add-your-staff-phone-overview'),
      expect.stringContaining('add-your-staff-phone-step-1'),
      expect.stringContaining('add-your-staff-phone-step-2'),
      expect.stringContaining('add-your-staff-phone-step-3'),
      expect.stringContaining('add-your-staff-phone-step-4'),
      expect.stringContaining('add-your-staff-phone-step-5'),
    ]);
  });
});

test.describe.serial('Add your staff on a computer', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    await page.goto('/help/add-your-staff');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(5);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the computer steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(staffComputerSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a computer', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('add-your-staff-overview'),
      expect.stringContaining('add-your-staff-step-1'),
      expect.stringContaining('add-your-staff-step-2'),
      expect.stringContaining('add-your-staff-step-3'),
      expect.stringContaining('add-your-staff-step-4'),
      expect.stringContaining('add-your-staff-step-5'),
    ]);
  });
});

test.describe.serial('a help page with one set of steps, on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto('/help/build-a-week');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Build a week');
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows its computer steps', async () => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(buildAWeekSteps);
  });
});

async function loadedPictureNames(images: Locator) {
  const everyImage = await images.all();
  for (const image of everyImage) {
    await image.scrollIntoViewIfNeeded();
  }
  await expect
    .poll(() => images.evaluateAll((all) => all.every((image) => (image as HTMLImageElement).naturalWidth > 0)))
    .toBe(true);
  return images.evaluateAll((all) => all.map((image) => /[^/]+(?=\.png)/.exec((image as HTMLImageElement).src)?.[0]));
}
