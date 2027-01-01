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

for (const { device, options } of devices) {
  test.describe(`Pressing for another Week twice in a row on ${device}`, () => {
    let page: Page;
    let owner: Owner;
    let venueId: string;
    let barId: string;
    let thisWeek: string;
    let startWeek: string;
    let twoWeeksOn: string;
    let releaseWeeks: () => void;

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
      twoWeeksOn = addDays(startWeek, 14);
    });

    test.afterAll(async () => {
      await page.context().close();
      await owner.api.dispose();
    });

    test.describe.serial('when Next Week is pressed twice before the next Week loads', () => {
      test.beforeAll(openStartWeekHoldingTheRest);

      test('the first press gives Next Week the address of the Week after the one loading', async () => {
        await clickWeekLinkWithoutWaiting(page, { link: 'Next Week' });
        await expect(page.getByRole('link', { name: 'Next Week' })).toHaveAttribute('href', rotaAddress(twoWeeksOn));
      });

      test('the second press moves two Weeks on', async () => {
        await clickWeekLinkWithoutWaiting(page, { link: 'Next Week' });
        await letWeeksArrive();
        await expect(page.getByRole('heading', { name: weekHeadingName(twoWeeksOn) })).toBeVisible();
      });

      test('it keeps the Department', async () => {
        await expect(page).toHaveURL(rotaAddress(twoWeeksOn));
      });
    });

    test.describe.serial('when the next Week is still loading after a press of Next Week', () => {
      test.beforeAll(async () => {
        await openStartWeekHoldingTheRest();
        await clickWeekLinkWithoutWaiting(page, { link: 'Next Week' });
      });

      test('Today goes to this Week', async () => {
        await page.getByRole('link', { name: /^Today$|Go to this Week$/ }).click();
        await letWeeksArrive();
        await expect(page.getByRole('heading', { name: weekHeadingName(thisWeek) })).toBeVisible();
      });

      test('it keeps the Department', async () => {
        await expect(page).toHaveURL(rotaAddress(thisWeek));
      });
    });

    if (options.viewport.width < 500) {
      test.describe.serial('when a phone is still loading the next Week after a press of Next Week', () => {
        test.beforeAll(async () => {
          await openStartWeekHoldingTheRest();
          await clickWeekLinkWithoutWaiting(page, { link: 'Next Week' });
        });

        test('a swipe to the next Week moves two Weeks on', async () => {
          await swipeAcross(page, { from: { x: 200, y: 600 }, sideways: -160 });
          await letWeeksArrive();
          await expect(page.getByRole('heading', { name: weekHeadingName(twoWeeksOn) })).toBeVisible();
        });

        test('it keeps the Department', async () => {
          await expect(page).toHaveURL(rotaAddress(twoWeeksOn));
        });
      });

      test.describe.serial('when a phone is still loading the next Week after a swipe', () => {
        test.beforeAll(async () => {
          await openStartWeekHoldingTheRest();
          await swipeAcross(page, { from: { x: 200, y: 600 }, sideways: -160 });
        });

        test('Next Week moves two Weeks on', async () => {
          await clickWeekLinkWithoutWaiting(page, { link: 'Next Week' });
          await letWeeksArrive();
          await expect(page.getByRole('heading', { name: weekHeadingName(twoWeeksOn) })).toBeVisible();
        });

        test('it keeps the Department', async () => {
          await expect(page).toHaveURL(rotaAddress(twoWeeksOn));
        });
      });
    }

    test.describe.serial('when the Week before is still loading after a press of Previous Week', () => {
      test.beforeAll(async () => {
        await openStartWeekHoldingTheRest();
        await clickWeekLinkWithoutWaiting(page, { link: 'Previous Week' });
      });

      test('Next Week ends on the Week it started from', async () => {
        await clickWeekLinkWithoutWaiting(page, { link: 'Next Week' });
        await letWeeksArrive();
        await expect(page).toHaveURL(new RegExp(String.raw`/rota/${startWeek}\?`));
        await expect(page.getByRole('heading', { name: weekHeadingName(startWeek) })).toBeVisible();
      });

      test('it keeps the Department', async () => {
        await expect(page).toHaveURL(rotaAddress(startWeek));
      });
    });

    function rotaAddress(weekStart: string) {
      return new RegExp(String.raw`/rota/${weekStart}\?department=${barId}$`);
    }

    async function openStartWeekHoldingTheRest() {
      await page.unrouteAll({ behavior: 'ignoreErrors' });
      await page.goto(`/venues/${venueId}/rota/${startWeek}?department=${barId}`);
      await expect(page.getByRole('heading', { name: weekHeadingName(startWeek) })).toBeVisible();
      releaseWeeks = await holdEveryWeekBut(page, startWeek);
      await pauseClockWhereItIs(page);
    }

    async function letWeeksArrive() {
      await page.clock.resume();
      releaseWeeks();
    }
  });
}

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
