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

test.describe.serial('The Paid extra badge on Draft a week with AI', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  const failedRequests: string[] = [];

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: 'The Paid Extra', timeZone: 'Europe/London' })).id;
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
    await owner.api.dispose();
  });

  test.describe('when nobody is logged in', () => {
    test.beforeEach(async () => {
      await page.goto('/help');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Getting started');
    });

    test('shows Paid extra on the card', async () => {
      await expect(cards(page)).toHaveCount(1);
    });

    test('shows Paid extra on the page', async () => {
      await page.goto('/help/draft-a-week-with-ai');
      await expect(pageBadge(page)).toBeVisible();
    });

    test('makes no failed API request', () => {
      expect(failedRequests).toEqual([]);
    });
  });

  test.describe('when an Owner is logged in', () => {
    test.beforeAll(async () => {
      await logIn(page, owner, 'The Paid Extra');
    });

    for (const [plan, shown] of [
      ['free', true],
      ['pro', true],
      ['preview', false],
    ] as [Plan, boolean][]) {
      test.describe(`when their only Venue is on ${plan}`, () => {
        test.beforeAll(async () => {
          await putVenueOnPlan(venueId, plan);
          await page.goto('/help');
          await expect(page.getByRole('heading', { level: 1 })).toHaveText('Getting started');
          await expect(page.getByRole('region', { name: 'Pick a task' }).getByRole('link')).toHaveCount(8);
        });

        test(`${shown ? 'shows' : 'hides'} Paid extra on the card`, async () => {
          await expect(cards(page)).toHaveCount(shown ? 1 : 0);
        });

        test(`${shown ? 'shows' : 'hides'} Paid extra on the page`, async ({ browserName }, testInfo) => {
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
  });
});
