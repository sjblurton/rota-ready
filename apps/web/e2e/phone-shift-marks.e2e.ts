import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, openSection, screenshotCloseUp, screenshotStep } from './journey-page';
import {
  addClosedSpecialDay,
  addRole,
  addShift,
  addStaffMember,
  addUnavailableDate,
  askForCoverAsStaffMember,
  changeShift,
  createVenue,
  logIn,
  markSeenAsStaffMember,
  publishWeek,
  signUpOwner,
  staffLinkOf,
  thisWeekShownTo,
  type Owner,
} from './seed';
import { resizeWindow } from './resize-window';

const venueName = 'The Crown';
const timeZone = 'Europe/London';
const phone = { width: 390, height: 844 };

test.describe.serial('Shift marks on the phone Rota', () => {
  let context: BrowserContext;
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let week: string;

  function shiftOf(name: string) {
    return page
      .getByRole('table', { name: 'Rota' })
      .getByRole('button', { name: new RegExp(`^Edit ${name}'s Shift on`) });
  }

  function editShift() {
    return page.getByRole('dialog', { name: 'Edit Shift' });
  }

  function listedMarks() {
    return editShift().getByRole('list', { name: 'About this Shift' }).getByRole('listitem');
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
    const venue = { id: venueId, timeZone };
    const role = await addRole(owner, { venueId, name: 'Chef' });
    context = await browser.newContext({ viewport: phone, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await logIn(page, owner, venueName);
    week = addDays(await thisWeekShownTo(page, venueId), 14);

    async function staffMemberWithShift(name: string, offset: number, notes: string) {
      const staffMember = await addStaffMember(owner, venueId, {
        name,
        roleId: role.id,
        email: `${name.split(' ', 1)[0]?.toLowerCase() ?? ''}@example.com`,
      });
      const shift = await addShift(owner, venue, {
        staffMemberId: staffMember.id,
        date: addDays(week, offset),
        startTime: '11:00',
        endTime: '19:00',
        notes,
      });
      return { staffMember, shift };
    }

    const kit = await staffMemberWithShift('Kit Morgan', 0, 'Ask about the late bus');
    const ivy = await staffMemberWithShift('Ivy Cole', 1, 'Deliveries');
    const dan = await staffMemberWithShift('Dan Price', 2, '');
    await addClosedSpecialDay(owner, { venueId, date: addDays(week, 2) });
    await publishWeek(owner, { venueId, weekStart: week });
    await staffMemberWithShift('Ellie Ward', 3, '');
    await addUnavailableDate(owner, {
      venueId,
      staffMemberId: kit.staffMember.id,
      dates: { firstDate: week },
    });
    await askForCoverAsStaffMember(owner, {
      staffLink: await staffLinkOf(owner, { venueId, staffMemberId: kit.staffMember.id }),
      shiftId: kit.shift.id,
      reason: 'Family wedding',
    });
    await markSeenAsStaffMember(owner, {
      staffLink: await staffLinkOf(owner, { venueId, staffMemberId: dan.staffMember.id }),
      shiftId: dan.shift.id,
    });
    await changeShift(owner, {
      venueId,
      shift: ivy.shift,
      changes: { endsAt: new Date(Date.parse(ivy.shift.endsAt) + 60 * 60 * 1000).toISOString() },
    });
    await addUnavailableDate(owner, {
      venueId,
      staffMemberId: ivy.staffMember.id,
      dates: { firstDate: addDays(week, 1) },
    });
  });

  test.afterAll(async () => {
    await context.close();
    await owner.api.dispose();
  });

  test('draws at most two icons on a Shift box, then +1, and names every mark', async ({ browserName }, testInfo) => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
    const worst = shiftOf('Ivy Cole');
    await expect(worst).toHaveAccessibleName(/has a warning, Not seen, Not sent to staff yet, has a note$/);
    await expect(worst.locator('svg')).toHaveCount(2);
    await expect(worst).toContainText('+1');
    await expect(worst).toHaveClass(/border-warning-border/);
    await screenshotStep(page, { browserName, testInfo, name: 'boxes' });
    await screenshotCloseUp(page.getByRole('table', { name: 'Rota' }), { name: 'grid', browserName, testInfo });
  });

  test('colours a Shift that needs cover apart from Unavailable, with its own mark', async () => {
    const asked = shiftOf('Kit Morgan');
    await expect(asked).toHaveAccessibleName(/has a warning, Needs cover, has a note$/);
    await expect(asked).toHaveClass(/bg-needs-cover/);
    await expect(asked).toHaveClass(/inset-ring-needs-cover-foreground/);
    await expect(asked.locator('svg')).toHaveCount(2);
  });

  test('keeps the icons inside the boxes at 360 px', async ({ browserName }, testInfo) => {
    await resizeWindow(page, { width: 360, height: 1000 });
    const overflows = await page
      .getByRole('table', { name: 'Rota' })
      .getByRole('button', { name: /^Edit .*'s Shift on/ })
      .evaluateAll((buttons) =>
        buttons.map((button) => {
          const box = button.getBoundingClientRect();
          return Math.max(
            ...[...button.querySelectorAll('span, svg')].map((inside) => {
              const rect = inside.getBoundingClientRect();
              return Math.max(box.left - rect.left, rect.right - box.right);
            }),
          );
        }),
      );
    expect(overflows).toHaveLength(4);
    expect(Math.max(...overflows)).toBeLessThanOrEqual(0);
    await screenshotStep(page, { browserName, testInfo, name: 'boxes-360' });
    await screenshotCloseUp(page.getByRole('table', { name: 'Rota' }), { name: 'grid-360', browserName, testInfo });
    await resizeWindow(page, phone);
  });

  test('greys a Shift on a closed day, with no lock', async () => {
    const closed = shiftOf('Dan Price');
    await expect(closed).toHaveAccessibleName(/Seen, Venue closed$/);
    await expect(closed).toHaveClass(/bg-closed/);
    await expect(closed.locator('svg')).toHaveCount(1);
  });

  test('lists every mark in words in Edit Shift', async () => {
    await shiftOf('Ivy Cole').click();
    await expect(listedMarks()).toHaveText(['Not seen yet', 'Not sent to staff yet', 'Has a note, under Notes below']);
  });

  test('says the warning in words when its line is opened', async () => {
    await editShift().locator('[data-shift-warnings]').getByRole('button', { expanded: false }).click();
    await expect(
      editShift()
        .locator('[data-shift-warnings]')
        .getByText(/Ivy Cole is Unavailable/),
    ).toHaveCount(1);
  });

  test('keeps the warning above the buttons', async ({ browserName }, testInfo) => {
    await expect(editShift().locator('[data-dialog-footer] [data-shift-warnings]')).toBeVisible();
    const warningLine = await editShift().locator('[data-shift-warnings]').boundingBox();
    const saveButton = await editShift().getByRole('button', { name: 'Save changes' }).boundingBox();
    expect((warningLine?.y ?? 0) + (warningLine?.height ?? 0)).toBeLessThanOrEqual(saveButton?.y ?? 0);
    await screenshotStep(page, { browserName, testInfo, name: 'edit-warned', viewportOnly: true });
  });

  test('closes Edit Shift on Escape', async () => {
    await page.keyboard.press('Escape');
    await expect(editShift()).toBeHidden();
  });

  test('says Needs cover once, with the reason', async ({ browserName }, testInfo) => {
    await shiftOf('Kit Morgan').click();
    await expect(listedMarks()).toHaveText(['Needs cover: “Family wedding”', 'Has a note, under Notes below']);
    await expect(editShift().getByText('Needs cover')).toHaveCount(1);
    await screenshotStep(page, { browserName, testInfo, name: 'edit-needs-cover', viewportOnly: true });
    await page.keyboard.press('Escape');
  });

  test('says a Shift added since the last send is not sent yet, not that it changed', async () => {
    await expect(shiftOf('Ellie Ward')).toHaveAccessibleName(/Not seen, Not sent to staff yet$/);
    await shiftOf('Ellie Ward').click();
    await expect(listedMarks()).toHaveText(['Not seen yet', 'Not sent to staff yet']);
    await page.keyboard.press('Escape');
  });

  test('says that the Venue is closed that day in Edit Shift', async () => {
    await shiftOf('Dan Price').click();
    await expect(listedMarks()).toHaveText(['Seen']);
    await editShift().locator('[data-shift-warnings]').getByRole('button', { expanded: false }).click();
    await expect(editShift().locator('[data-shift-warnings]')).toContainText(
      'Closed that day for a Special Day. You can still save this Shift, but not Until close.',
    );
    await expect(editShift()).toContainText(formatLocalDate(addDays(week, 2)));
  });
});

test.describe.serial("when the Owner opens the Rota's help page on a phone", () => {
  let context: BrowserContext;
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    context = await browser.newContext({ viewport: phone, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page = await openPageIn(context);
    await page.goto('/help/build-a-week');
  });

  test.afterAll(async () => {
    await context.close();
  });

  test("explains every mark, in Edit Shift's words", async ({ browserName }, testInfo) => {
    const key = page.getByRole('list', { name: 'Marks on Shift boxes' });
    await openSection(page.getByRole('button', { name: 'Key', exact: true }), page.getByRole('main'));
    await expect(key.getByRole('listitem')).toHaveText([
      'Needs cover',
      "Not seen yet: it isn't marked Seen. Once the Shift has started it is No reply",
      'Not sent to staff yet',
      'Has a note',
      'Seen',
      '+1More marks: tap the Shift to see them all',
      'Has a warning',
      'Drafted by AI',
      '9–5Removed: staff still see the Shift until you Send Updates',
    ]);
    await screenshotStep(page, { browserName, testInfo, name: 'help-key' });
    await screenshotCloseUp(key, { name: 'mark-key', browserName, testInfo });
  });
});
