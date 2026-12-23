import { expect, test, type Locator, type Page } from '@playwright/test';
import { addDays, formatLocalDate, plan, type Venue } from '@rota-ready/shared';
import { openJourneyPage, screenshotStep } from '../journey-page';
import {
  addDepartment,
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  putVenueOnPlan,
  setOpeningHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from '../seed';

export const venueName = 'The Rose & Crown';
export const phoneWidths = [360, 390];
export const phoneHeight = 844;
export const keyboardOpenHeight = 420;

type Screen = { width: number; height: number };

export async function settledBox(locator: Locator) {
  let previous = '';
  let box = { x: 0, y: 0, width: 0, height: 0 };
  await expect
    .poll(async () => {
      const next = await locator.boundingBox();
      if (!next) {
        return false;
      }
      const isSettled = JSON.stringify(next) === previous;
      previous = JSON.stringify(next);
      box = next;
      return isSettled;
    })
    .toBe(true);
  return box;
}

export async function expectAbove(upper: Locator, lower: Locator) {
  await expect
    .poll(async () => {
      const upperBox = await upper.boundingBox();
      const lowerBox = await lower.boundingBox();
      if (!upperBox || !lowerBox) {
        return false;
      }
      return upperBox.y + upperBox.height <= lowerBox.y;
    })
    .toBe(true);
}

export const zIndexOf = (locator: Locator) => locator.evaluate((element) => Number(getComputedStyle(element).zIndex));

export function onAPhone(width: number) {
  let page: Page;
  let owner: Owner;
  let venue: Venue;
  let thisWeek: string;
  let plannedWeek: string;
  let rotaUrl: string;
  let savedShifts = 0;
  const day = () => addDays(plannedWeek, 3 + savedShifts);
  const shiftDay = () => addDays(plannedWeek, 1);

  function addShiftButton() {
    return page.getByRole('button', { name: `Add Shift for Sam Jones, ${formatLocalDate(day())}` });
  }

  function editShiftButton() {
    return page.getByRole('button', {
      name: `Edit Sam Jones's Shift on ${formatLocalDate(shiftDay())}, 12:00–18:00`,
    });
  }

  function dialog() {
    return page.getByRole('dialog').last();
  }

  async function setScreen({ width: screenWidth, height }: Screen) {
    await page.setViewportSize({ width: screenWidth, height });
  }

  async function expectFillsTheScreen() {
    await expect.poll(() => dialog().boundingBox()).toEqual({ x: 0, y: 0, width, height: phoneHeight });
  }

  async function expectInsideTheScreen(locator: ReturnType<Page['locator']>, height: number) {
    await expect
      .poll(async () => {
        const box = await locator.boundingBox();
        if (!box) {
          return false;
        }
        return box.y >= 0 && box.y + box.height <= height && box.x + box.width <= width;
      })
      .toBe(true);
  }

  async function reachTheRotaByLinks() {
    await page.goto(`/venues/${venue.id}/rota/${thisWeek}`);
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(page).toHaveURL(new RegExp(`/rota/${addDays(thisWeek, 7)}$`));
    const weekAfterThisWeek = addDays(thisWeek, 7);
    await expect(
      page.getByRole('heading', { name: `Week of ${formatLocalDate(weekAfterThisWeek, { withYear: true })}` }),
    ).toBeVisible();
    const pageBefore = page.url();
    await page.getByRole('link', { name: 'Next Week' }).click();
    await expect(page).toHaveURL(rotaUrl);
    await expect(
      page.getByRole('heading', { name: `Week of ${formatLocalDate(plannedWeek, { withYear: true })}` }),
    ).toBeVisible();
    return pageBefore;
  }

  function footer() {
    return dialog().locator('[data-slot="dialog-footer"]');
  }

  async function openAddShift() {
    await page.goto(rotaUrl);
    await addShiftButton().click();
    await expect(dialog()).toBeVisible();
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    await setOpeningHours(owner, venue.id, {
      weekdays: [1, 2, 3, 4, 5, 6],
      periods: [{ opensAt: '11:00', closesAt: '23:00' }],
    });
    const floor = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    const sam = await addStaffMember(owner, venue.id, {
      name: 'Sam Jones',
      roleId: floor.id,
      email: 'sam@example.com',
    });
    await putVenueOnPlan(venue.id, plan.preview);
    await addDepartment(owner, venue.id, { name: 'Kitchen', currentDepartmentName: 'Bar' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    thisWeek = await thisWeekShownTo(page, venue.id);
    plannedWeek = addDays(thisWeek, 14);
    rotaUrl = `/venues/${venue.id}/rota/${plannedWeek}`;
    await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: shiftDay(),
      startTime: '12:00',
      endTime: '18:00',
    });
    await setScreen({ width, height: phoneHeight });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  function startOfNextSavedShift() {
    const start = 13 + savedShifts * 3;
    savedShifts += 1;
    return start;
  }

  return {
    get page() {
      return page;
    },
    get owner() {
      return owner;
    },
    get venue() {
      return venue;
    },
    get rotaUrl() {
      return rotaUrl;
    },
    addShiftButton,
    editShiftButton,
    dialog,
    footer,
    setScreen,
    expectFillsTheScreen,
    expectInsideTheScreen,
    reachTheRotaByLinks,
    openAddShift,
    startOfNextSavedShift,
  };
}
