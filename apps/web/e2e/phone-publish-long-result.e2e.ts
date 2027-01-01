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

function anHourAfter(instant: string) {
  return new Date(Date.parse(instant) + 3_600_000).toISOString();
}

test.describe.serial('the result of a long Publish or Send Updates', () => {
  let context: BrowserContext;
  let page: Page;
  let computerContext: BrowserContext;
  let computer: Page;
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

  function computerDone() {
    return computer.getByRole('alertdialog').getByRole('button', { name: 'Done' });
  }

  async function expectDoneInView() {
    await expect(computerDone()).toBeInViewport({ ratio: 1 });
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
    computerContext = await browser.newContext({ viewport: { width: 1280, height: 500 } });
    computer = await openPageIn(computerContext);
    await logIn(computer, owner, venueName);
    await computer.goto(`/venues/${venueId}/rota/${addDays(week, 7)}`);
  });

  test.afterAll(async () => {
    await context.close();
    await computerContext.close();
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
      await changeShift(owner, { venueId, shift, changes: { endsAt: anHourAfter(shift.endsAt) } });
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

  test('starts at the top on a computer too', async () => {
    await computer.getByRole('button', { name: 'Publish' }).click();
    const question = computer.getByRole('alertdialog');
    await expect(question.getByRole('heading', { name: '12 warnings' })).toBeVisible();
    await scrollToTheEnd(computer);
    await question.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(question).toHaveAccessibleName(/^Published the Week of/);
    await expectTheTop(computer);
  });

  test('has Done in view on a computer after Publish', async ({ browserName }, testInfo) => {
    await expectDoneInView();
    await screenshotStep(computer, { browserName, testInfo, viewportOnly: true });
  });

  test('shows the last person in full above Done', async () => {
    await scrollToTheEnd(computer);
    const lastPerson = computer.getByRole('alertdialog').getByRole('listitem').last();
    await expect(lastPerson).toBeInViewport({ ratio: 1 });
    const person = await lastPerson.boundingBox();
    const done = await computerDone().boundingBox();
    expect((person?.y ?? 0) + (person?.height ?? 0)).toBeLessThanOrEqual(done?.y ?? 0);
  });

  test('has Done in view on a computer after Send Updates', async () => {
    await computerDone().click();
    const ofNextWeek = shifts.filter((_, index) => index % 2 === 1);
    for (const shift of ofNextWeek) {
      await changeShift(owner, { venueId, shift, changes: { endsAt: anHourAfter(shift.endsAt) } });
    }
    await computer.reload();
    await computer.getByRole('button', { name: 'Send Updates' }).click();
    await computer.getByRole('alertdialog').getByRole('button', { name: 'Send Updates' }).click();
    await expect(computer.getByRole('alertdialog')).toHaveAccessibleName(/^Sent updates/);
    await expectDoneInView();
  });
});
