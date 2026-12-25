import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, screenshotCloseUp } from './journey-page';
import {
  addRole,
  addShift,
  addStaffMember,
  addUnavailableDate,
  createVenue,
  logIn,
  setCloseDownTime,
  setOpeningHours,
  setStaffMemberHours,
  setStaffMemberRoles,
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

const MONDAY = 1;
const LONG_ROLE = 'Glassware and Cellar Coordinator';
const UNAVAILABLE = 'Unavailable';
const LONG_NOTE = 'Starts an hour later than usual because the delivery and the cellar check overlap';

async function widthsOfDayColumns(table: Locator) {
  const [, ...days] = await table.getByRole('columnheader').all();
  return Promise.all(days.map(async (day) => (await boxOf(day)).width));
}

function textCutOffIn(table: Locator) {
  return table.evaluate((element) =>
    [...element.querySelectorAll('td')].flatMap((cell) =>
      [...cell.querySelectorAll<HTMLElement>('[data-slot="badge"], button, span, p')]
        .filter((part) => {
          if (part.clientWidth <= 1) {
            return false;
          }
          const isOverflowingItself = part.scrollWidth > part.clientWidth + 1;
          return isOverflowingItself || part.getBoundingClientRect().right > cell.getBoundingClientRect().right;
        })
        .map((part) => part.textContent),
    ),
  );
}

function wordsSplitIn(table: Locator) {
  return table.evaluate((element) => {
    const split: string[] = [];
    const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    for (let text = texts.nextNode(); text; text = texts.nextNode()) {
      const words = (text.textContent ?? '').matchAll(/\S+/g);
      for (const word of words) {
        const range = document.createRange();
        range.setStart(text, word.index);
        range.setEnd(text, word.index + word[0].length);
        const lines = new Set([...range.getClientRects()].map((box) => Math.round(box.top)));
        if (lines.size > 1) {
          split.push(word[0]);
        }
      }
    }
    return split;
  });
}

test.describe.serial('Rota day columns stay the same width, whatever a day holds', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let nextWeek: string;

  function rota() {
    return page.getByRole('table', { name: 'Rota' });
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone });
    venueId = venue.id;
    const chef = await addRole(owner, { venueId, name: 'Chef' });
    const cellar = await addRole(owner, { venueId, name: LONG_ROLE });
    const sam = await addStaffMember(owner, venueId, { name: 'Sam Jones', roleId: chef.id, email: 'sam@example.com' });
    await setStaffMemberRoles(owner, {
      venueId,
      staffMemberId: sam.id,
      roles: { roleIds: [chef.id, cellar.id], usualRoleId: chef.id },
    });
    await setOpeningHours(owner, venueId, {
      weekdays: [MONDAY],
      periods: [{ opensAt: '12:00', closesAt: '23:00' }],
    });
    await setCloseDownTime(owner, venueId, 30);
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    nextWeek = addDays(await thisWeekShownTo(page, venueId), 7);
    await addShift(owner, venue, { staffMemberId: sam.id, date: nextWeek, startTime: '23:45', endTime: '02:00' });
    await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: nextWeek,
      startTime: '17:00',
      endTime: '23:00',
      untilClose: true,
    });
    await addShift(owner, venue, {
      staffMemberId: sam.id,
      date: addDays(nextWeek, 1),
      startTime: '12:00',
      endTime: '18:00',
      roleId: cellar.id,
      notes: LONG_NOTE,
    });
    await setOpeningHours(owner, venueId, {
      weekdays: [MONDAY],
      periods: [{ opensAt: '12:00', closesAt: '00:00' }],
    });
    const tuesday = addDays(nextWeek, 1);
    await addUnavailableDate(owner, { venueId, staffMemberId: sam.id, dates: { firstDate: tuesday } });
    await setStaffMemberHours(owner, { venueId, staffMemberId: sam.id, hours: { targetHours: 1, maximumHours: 2 } });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  for (const width of [1024, 1280]) {
    test(`keeps the seven days equal and shows each in full at ${width} px`, async ({ browserName }, testInfo) => {
      await resizeWindow(page, { width, height: 844 });
      await page.goto(`/venues/${venueId}/rota/${nextWeek}`);
      await expect(rota()).toContainText(LONG_NOTE);
      await expect(rota()).toContainText('Not following close');
      const widths = await widthsOfDayColumns(rota());
      expect(widths).toHaveLength(7);
      expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
      expect(await textCutOffIn(rota())).toEqual([]);
      expect(await wordsSplitIn(rota())).toEqual([]);
      const badge = (name: string) => rota().locator('[data-slot="badge"]').filter({ hasText: name }).first();
      expect((await boxOf(badge(UNAVAILABLE))).height).toBe((await boxOf(badge('Rest'))).height);
      await screenshotCloseUp(rota(), { name: `rota-columns-${width}`, browserName, testInfo });
    });
  }
});
