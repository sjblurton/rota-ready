import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Plough';
const timeZone = 'Europe/London';

async function boxOf(locator: Locator) {
  const box = await locator.boundingBox();
  if (!box) {
    throw new Error('not visible');
  }
  return box;
}

test.describe.serial('Rota day cells grow with their Shifts', () => {
  let page: Page;
  let owner: Owner;
  let tuesday: string;
  let venueId: string;
  let nextWeek: string;

  function rotaRow(name: string | RegExp) {
    return page.getByRole('table', { name: 'Rota' }).getByRole('row', { name });
  }

  function tuesdayCell(name: string) {
    return rotaRow(new RegExp(name)).getByRole('cell').nth(2);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
    const sam = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: chef.id, email: 'sam@example.com' });
    const alex = await addStaffMember(owner, venue.id, {
      name: 'Alex Smith',
      roleId: chef.id,
      email: 'alex@example.com',
    });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    venueId = venue.id;
    nextWeek = addDays(await thisWeekShownTo(page, venue.id), 7);
    tuesday = addDays(nextWeek, 1);
    await addShift(owner, venue, {
      staffMemberId: alex.id,
      date: tuesday,
      startTime: '09:00',
      endTime: '12:00',
      notes: 'Deliveries',
    });
    await addShift(owner, venue, { staffMemberId: alex.id, date: tuesday, startTime: '17:00', endTime: '22:00' });
    await addShift(owner, venue, { staffMemberId: sam.id, date: tuesday, startTime: '12:00', endTime: '18:00' });
    await page.goto(`/venues/${venue.id}/rota/${nextWeek}`);
    await expect(rotaRow(/Alex Smith/)).toBeVisible();
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test("keeps the + inside Alex's Tuesday, under both Shifts and above Sam's row", async () => {
    const cell = await boxOf(tuesdayCell('Alex Smith'));
    const add = await boxOf(tuesdayCell('Alex Smith').getByRole('button', { name: /^Add Shift for Alex Smith/ }));
    const lateShift = await boxOf(tuesdayCell('Alex Smith').getByRole('button', { name: /17:00–22:00/ }));
    const samsRow = await boxOf(rotaRow(/Sam Jones/));
    expect(add.y).toBeGreaterThanOrEqual(lateShift.y + lateShift.height);
    expect(add.y + add.height).toBeLessThanOrEqual(cell.y + cell.height);
    expect(cell.y + cell.height).toBeLessThanOrEqual(samsRow.y + 1);
  });

  test("lets the + fill the empty space in Alex's Monday, the full height of the row", async () => {
    const monday = rotaRow(/Alex Smith/)
      .getByRole('cell')
      .nth(1);
    const cell = await boxOf(monday);
    const add = await boxOf(monday.getByRole('button', { name: /^Add Shift for Alex Smith/ }));
    expect(add.height).toBeGreaterThan(cell.height / 2);
  });

  test("on a phone, makes Alex's Monday box as tall as the two Shifts on Tuesday", async () => {
    await resizeWindow(page, { width: 390, height: 844 });
    await page.goto(`/venues/${venueId}/rota/${nextWeek}`);
    const grid = page.getByRole('table', { name: 'Rota' });
    const monday = await boxOf(
      grid.getByRole('button', { name: `Add Shift for Alex Smith, ${formatLocalDate(nextWeek)}` }),
    );
    const early = await boxOf(grid.getByRole('button', { name: /^Edit Alex Smith's Shift on .*09:00–12:00/ }));
    const late = await boxOf(grid.getByRole('button', { name: /^Edit Alex Smith's Shift on .*17:00–22:00/ }));
    expect(Math.abs(monday.y - early.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(monday.y + monday.height - (late.y + late.height))).toBeLessThanOrEqual(1);
  });
});
