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
