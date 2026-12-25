import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { addDays } from '@rota-ready/shared';
import { openPageIn, phoneOptions, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import {
  addRole,
  addShift,
  addStaffMember,
  changeShift,
  createVenue,
  logIn,
  putVenueOnPlan,
  setStaffMemberHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Full House';

const NAMES = ['Ada', 'Ben', 'Cal', 'Dee', 'Eve', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jo', 'Kit', 'Lou'].map(
  (name) => `${name} Ward`,
);

test.describe.serial('the result of a long Publish or Send Updates', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let week: string;
  const shifts: Awaited<ReturnType<typeof addShift>>[] = [];

  function dialog() {
    return page.getByRole('alertdialog');
  }

  function bar() {
    return page.getByRole('region', { name: 'Rota actions' });
  }

  async function scrollToTheEnd(on: Page) {
    await on
      .getByRole('alertdialog')
      .getByRole('link', { name: /How does this work/ })
      .scrollIntoViewIfNeeded();
  }

  async function expectTheTop(on: Page) {
    await expect(on.getByRole('alertdialog').getByRole('heading', { name: 'Send these yourself' })).toBeInViewport({
      ratio: 1,
    });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    await putVenueOnPlan(venueId, 'preview');
    context = await browser.newContext(phoneOptions(browser));
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 14);
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    for (const name of NAMES) {
      const staffMember = await addStaffMember(owner, venueId, { name, roleId: chef.id });
      await setStaffMemberHours(owner, {
        venueId,
        staffMemberId: staffMember.id,
        hours: { targetHours: null, maximumHours: 1 },
      });
      for (const date of [week, addDays(week, 7)]) {
        const times = { staffMemberId: staffMember.id, date, startTime: '10:00', endTime: '14:00' };
        shifts.push(await addShift(owner, venue, times));
      }
    }
    await page.goto(`/venues/${venueId}/rota/${week}`);
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('starts at the top after Publish from the end of 12 warnings', async ({ browserName }, testInfo) => {
    await bar().getByRole('button', { name: 'Publish' }).click();
    await expect(dialog().getByRole('heading', { name: '12 warnings' })).toBeVisible();
    await scrollToTheEnd(page);
    await dialog().getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(dialog()).toHaveAccessibleName('Published this Rota');
    await expectTheTop(page);
    await expect(dialog()).toBeFocused();
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
    await dialog().getByRole('button', { name: 'Done' }).click();
  });

  test('starts at the top after Send Updates from the end of its question', async () => {
    const ofThisWeek = shifts.filter((_, index) => index % 2 === 0);
    for (const shift of ofThisWeek) {
      const endsAt = new Date(Date.parse(shift.endsAt) + 3_600_000).toISOString();
      await changeShift(owner, { venueId, shift, changes: { endsAt } });
    }
    await page.reload();
    await resizeWindow(page, { width: 390, height: 360 });
    await bar().getByRole('button', { name: 'Send Updates' }).click();
    const description = dialog().getByText(/^Each Staff Member affected/);
    await description.hover();
    await page.mouse.wheel(0, 500);
    await expect(description).not.toBeInViewport({ ratio: 1 });
    await dialog().getByRole('button', { name: 'Send Updates' }).click();
    await expect(dialog()).toHaveAccessibleName('Sent updates for this Rota');
    await expect(dialog().getByText(/^Each affected Staff Member/)).toBeInViewport({ ratio: 1 });
    await expect(dialog()).toBeFocused();
  });

  test('starts at the top on a computer too', async ({ browser }) => {
    const computer = await browser.newContext({ viewport: { width: 1280, height: 500 } });
    const wide = await openPageIn(computer);
    await logIn(wide, owner, venueName);
    await wide.goto(`/venues/${venueId}/rota/${addDays(week, 7)}`);
    await wide.getByRole('button', { name: 'Publish' }).click();
    const question = wide.getByRole('alertdialog');
    await expect(question.getByRole('heading', { name: '12 warnings' })).toBeVisible();
    await scrollToTheEnd(wide);
    await question.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(question).toHaveAccessibleName(/^Published the Week of/);
    await expectTheTop(wide);
    await computer.close();
  });
});
