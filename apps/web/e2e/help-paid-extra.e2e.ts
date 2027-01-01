import { expect, test, type Page } from '@playwright/test';
import type { Plan } from '@rota-ready/shared';
import { openJourneyPage, screenshotCloseUp } from './journey-page';
import { createVenue, logIn, putVenueOnPlan, signUpOwner, type Owner } from './seed';

function cards(page: Page) {
  return page.getByRole('region', { name: 'Pick a task' }).getByText('Paid extra', { exact: true });
}

function pageBadge(page: Page) {
  return page.getByRole('main').getByText('Paid extra', { exact: true });
}

const venueName = 'The Paid Extra';

let owner: Owner;
let venueId: string;

test.beforeAll(async ({ baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
});

test.afterAll(async () => {
  await owner.api.dispose();
});

test.describe.serial('when nobody is logged in', () => {
  let page: Page;
  const failedRequests: string[] = [];

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    page.on('requestfailed', (request) => {
      if (request.url().includes('/api/')) {
        failedRequests.push(request.url());
      }
    });
    page.on('response', (response) => {
      if (response.url().includes('/api/') && response.status() >= 400) {
        failedRequests.push(response.url());
      }
    });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('the help page shows Paid extra on the card', async () => {
    await page.goto('/help');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Getting started');
    await expect(cards(page)).toHaveCount(1);
  });

  test('the task page shows Paid extra', async () => {
    await page.goto('/help/draft-a-week-with-ai');
    await expect(pageBadge(page)).toBeVisible();
  });

  test('neither page makes a failed API request', () => {
    expect(failedRequests).toEqual([]);
  });
});

for (const [plan, shown] of [
  ['free', true],
  ['pro', true],
  ['preview', false],
] as [Plan, boolean][]) {
  test.describe.serial(`when a logged-in Owner's only Venue is on ${plan}`, () => {
    let page: Page;

    test.beforeAll(async ({ browser }) => {
      await putVenueOnPlan(venueId, plan);
      page = await openJourneyPage(browser);
      await logIn(page, owner, venueName);
    });

    test.afterAll(async () => {
      await page.close();
    });

    test(`the help page ${shown ? 'shows' : 'hides'} Paid extra on the card`, async () => {
      await page.goto('/help');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Getting started');
      await expect(page.getByRole('region', { name: 'Pick a task' }).getByRole('link')).toHaveCount(9);
      await expect(cards(page)).toHaveCount(shown ? 1 : 0);
    });

    test(`the task page ${shown ? 'shows' : 'hides'} Paid extra`, async ({ browserName }, testInfo) => {
      await page.goto('/help/draft-a-week-with-ai');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Draft a week with AI');
      await expect(pageBadge(page)).toHaveCount(shown ? 1 : 0);
      await screenshotCloseUp(page.getByRole('heading', { level: 1 }).locator('..'), {
        name: plan,
        browserName,
        testInfo,
      });
    });
  });
}
