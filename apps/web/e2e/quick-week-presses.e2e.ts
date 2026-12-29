import { addDays, departmentListSchema } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openPageIn } from './journey-page';
import {
  addDepartment,
  clickWeekLinkWithoutWaiting,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  weekHeadingName,
  type Owner,
} from './seed';
import { swipeAcross } from './swipe';

const venueName = 'The Swan';
const slowRunnerMarginMs = 10_000;

const devices = [
  { device: 'a computer', options: { viewport: { width: 1280, height: 800 } } },
  { device: 'a phone', options: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
];

async function holdEveryWeekBut(page: Page, weekShown: string) {
  const arrival = Promise.withResolvers<boolean>();
  await page.route(
    (url) => url.pathname.includes('/rotas/') && !url.pathname.includes(weekShown),
    async (route) => {
      await arrival.promise;
      await route.continue().catch(() => undefined);
    },
  );
  return () => arrival.resolve(true);
}

async function pauseClockWhereItIs(page: Page) {
  const shownTime = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(shownTime + slowRunnerMarginMs);
}

function swipeToNextWeek(page: Page) {
  return swipeAcross(page, { from: { x: 200, y: 600 }, sideways: -160 });
}

for (const { device, options } of devices) {
  test.describe(`Pressing for another Week twice in a row on ${device}`, () => {
    let page: Page;
    let owner: Owner;
    let venueId: string;
    let barId: string;
    let thisWeek: string;
    let startWeek: string;
    let releaseWeeks: () => void;

    function rotaAddress(weekStart: string) {
      return new RegExp(String.raw`/rota/${weekStart}\?department=${barId}$`);
    }

    function heading(weekStart: string) {
      return page.getByRole('heading', { name: weekHeadingName(weekStart) });
    }

    async function letWeeksArrive() {
      await page.clock.resume();
      releaseWeeks();
    }

    test.beforeAll(async ({ browser, baseURL }) => {
      owner = await signUpOwner(baseURL);
      venueId = (await createVenue(owner, { name: venueName, timeZone: 'Europe/London' })).id;
      await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
      const departments = departmentListSchema.parse(
        await (await owner.api.get(`/api/venues/${venueId}/departments`)).json(),
      );
      barId = departments.find(({ name }) => name === 'Bar')?.id ?? '';
      page = await openPageIn(await browser.newContext(options));
      await logIn(page, owner, venueName);
      thisWeek = await thisWeekShownTo(page, venueId);
      startWeek = addDays(thisWeek, 14);
    });

    test.beforeEach(async () => {
      await page.goto(`/venues/${venueId}/rota/${startWeek}?department=${barId}`);
      await expect(heading(startWeek)).toBeVisible();
      releaseWeeks = await holdEveryWeekBut(page, startWeek);
      await pauseClockWhereItIs(page);
    });

    test.afterEach(async () => {
      await page.clock.resume();
      await page.unrouteAll({ behavior: 'ignoreErrors' });
    });

    test.afterAll(async () => {
      await page.context().close();
      await owner.api.dispose();
    });

    test.describe('when Next Week is pressed and that Week is still loading', () => {
      test.beforeEach(async () => {
        await clickWeekLinkWithoutWaiting(page, { link: 'Next Week' });
      });

      test('gives Next Week the address of the Week after the one loading', async () => {
        await expect(page.getByRole('link', { name: 'Next Week' })).toHaveAttribute(
          'href',
          rotaAddress(addDays(startWeek, 14)),
        );
      });

      test.describe('when Next Week is pressed again', () => {
        test.beforeEach(async () => {
          await clickWeekLinkWithoutWaiting(page, { link: 'Next Week' });
          await letWeeksArrive();
        });

        test('moves two Weeks on, keeping the Department', async () => {
          await expect(heading(addDays(startWeek, 14))).toBeVisible();
          await expect(page).toHaveURL(rotaAddress(addDays(startWeek, 14)));
        });
      });

      test.describe('when Today is pressed', () => {
        test.beforeEach(async () => {
          await page.getByRole('link', { name: /^Today$|Go to this Week$/ }).click();
          await letWeeksArrive();
        });

        test('goes to this Week, keeping the Department', async () => {
          await expect(heading(thisWeek)).toBeVisible();
          await expect(page).toHaveURL(rotaAddress(thisWeek));
        });
      });

      if (options.viewport.width < 500) {
        test.describe('when the page is then swiped to the next Week', () => {
          test.beforeEach(async () => {
            await swipeToNextWeek(page);
            await letWeeksArrive();
          });

          test('moves two Weeks on', async () => {
            await expect(heading(addDays(startWeek, 14))).toBeVisible();
            await expect(page).toHaveURL(rotaAddress(addDays(startWeek, 14)));
          });
        });
      }
    });

    test.describe('when Previous Week and then Next Week are pressed', () => {
      test.beforeEach(async () => {
        await clickWeekLinkWithoutWaiting(page, { link: 'Previous Week' });
        await clickWeekLinkWithoutWaiting(page, { link: 'Next Week' });
        await letWeeksArrive();
      });

      test('ends on the Week it started from', async () => {
        await expect(page).toHaveURL(rotaAddress(startWeek));
        await expect(heading(startWeek)).toBeVisible();
      });
    });

    if (options.viewport.width < 500) {
      test.describe('when the page is swiped to the next Week and then Next Week is pressed', () => {
        test.beforeEach(async () => {
          await swipeToNextWeek(page);
          await clickWeekLinkWithoutWaiting(page, { link: 'Next Week' });
          await letWeeksArrive();
        });

        test('moves two Weeks on', async () => {
          await expect(heading(addDays(startWeek, 14))).toBeVisible();
          await expect(page).toHaveURL(rotaAddress(addDays(startWeek, 14)));
        });
      });
    }
  });
}
