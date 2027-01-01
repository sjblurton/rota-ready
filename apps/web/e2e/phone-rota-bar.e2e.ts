import { addDays } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { openPageIn, pickTime, screenshotStep } from './journey-page';
import { resizeWindow } from './resize-window';
import {
  addRole,
  addShift,
  addStaffMember,
  changeShift,
  createVenue,
  logIn,
  publishWeek,
  signUpOwner,
  thisWeekShownTo,
  weekHeadingName,
  type Owner,
} from './seed';

const venueName = 'The Bell';
const timeZone = 'Europe/London';
const phone360 = { width: 360, height: 740 };
const computer = { width: 1280, height: 800 };
const minimumTapHeight = 44;
const barPadding = 16;
const hourMs = 60 * 60 * 1000;

let context: BrowserContext;
let page: Page;
let owner: Owner;
let venueId: string;
let draftWeek: string;
let longWeek: string;
let nothingToSendWeek: string;
let changedWeek: string;
let unsentWeek: string;
let bar: Locator;
let publish: Locator;
let sendUpdates: Locator;
let more: Locator;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  const chef = await addRole(owner, { venueId, name: 'Chef' });
  const ana = await addStaffMember(owner, venueId, { name: 'Ana Ash', roleId: chef.id, email: 'ana@example.com' });
  await addStaffMember(owner, venueId, { name: 'Bo Birch', roleId: chef.id, email: 'bo@example.com' });
  context = await browser.newContext({ viewport: phone360, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  page = await openPageIn(context);
  await logIn(page, owner, venueName);
  draftWeek = addDays(await thisWeekShownTo(page, venueId), 7);
  longWeek = addDays(draftWeek, 7);
  nothingToSendWeek = addDays(draftWeek, 14);
  changedWeek = addDays(draftWeek, 21);
  unsentWeek = addDays(draftWeek, 28);
  const anasShiftIn = (week: string) =>
    addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: ana.id, date: addDays(week, 2), startTime: '09:00', endTime: '13:00' },
    );
  await anasShiftIn(draftWeek);
  await anasShiftIn(nothingToSendWeek);
  await anasShiftIn(changedWeek);
  const unsentShift = await anasShiftIn(unsentWeek);
  for (const week of [nothingToSendWeek, changedWeek, unsentWeek]) {
    await publishWeek(owner, { venueId, weekStart: week });
  }
  const anHourLater = new Date(Date.parse(unsentShift.endsAt) + hourMs).toISOString();
  await changeShift(owner, { venueId, shift: unsentShift, changes: { endsAt: anHourLater } });
  await addEnoughPeopleToOverflow(chef.id);
  bar = page.getByRole('region', { name: 'Rota actions' });
  publish = bar.getByRole('button', { name: 'Publish' });
  sendUpdates = bar.getByRole('button', { name: 'Send Updates' });
  more = bar.getByRole('button', { name: 'More' });
});

test.afterAll(async () => {
  await context.close();
  await owner.api.dispose();
});

test.describe.serial('when the Owner opens a Draft Week on a phone', () => {
  test.beforeAll(async () => {
    await openWeek(draftWeek);
  });

  test('the bar offers Publish', async ({ browserName }, testInfo) => {
    await expect(publish).toBeVisible();
    await screenshotStep(page, { browserName, testInfo });
  });

  test('the page has no second Publish button', async () => {
    await expect(page.getByRole('button', { name: 'Publish' })).toHaveCount(1);
  });

  test('Publish is tall enough to tap', async () => {
    await expect.poll(async () => (await publish.boundingBox())?.height).toBeGreaterThanOrEqual(minimumTapHeight);
  });

  test('More is tall enough to tap', async () => {
    await expect.poll(async () => (await more.boundingBox())?.height).toBeGreaterThanOrEqual(minimumTapHeight);
  });

  test('More is as wide as Publish', async () => {
    const moreBox = await more.boundingBox();
    const publishBox = await publish.boundingBox();
    expect(moreBox?.width).toBe(publishBox?.width);
  });

  test('the bar sits at the bottom of the screen', async () => {
    const box = await bar.boundingBox();
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeCloseTo(phone360.height, 0);
  });
});

test.describe.serial('when the Rota is longer than the phone screen', () => {
  test.beforeAll(async () => {
    await openWeek(longWeek);
  });

  test('scrolling to the end moves the page', async () => {
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  });

  test('the last row is then above the bar', async () => {
    const barBox = await bar.boundingBox();
    const lastRow = await page.getByRole('table', { name: 'Rota' }).locator('tbody tr').last().boundingBox();
    expect((lastRow?.y ?? 0) + (lastRow?.height ?? 0)).toBeLessThanOrEqual(barBox?.y ?? 0);
  });
});

test.describe.serial('when the Owner asks to Publish from the bar', () => {
  test.beforeAll(async () => {
    await openWeek(draftWeek);
  });

  test('Publish opens its confirmation', async () => {
    await publish.click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
  });

  test('the confirmation is painted over the bar', async () => {
    const barElement = page.getByRole('region', { name: 'Rota actions', includeHidden: true });
    await expect.poll(() => barElement.evaluate(isPaintedOnTopAtItsCentre)).toBe(false);
  });

  test('the confirmation has its own Publish button', async () => {
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Publish' })).toBeVisible();
  });

  test('Back returns focus to Publish', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Back' }).click();
    await expect(publish).toBeFocused();
  });
});

test.describe.serial('when a Published Week has nothing to send', () => {
  test.beforeAll(async () => {
    await openWeek(nothingToSendWeek);
  });

  test('the bar has no Publish', async () => {
    await expect(publish).toHaveCount(0);
  });

  test('the bar has no Send Updates', async () => {
    await expect(sendUpdates).toHaveCount(0);
  });

  test('More fills the bar on its own', async ({ browserName }, testInfo) => {
    await expect.poll(async () => (await more.boundingBox())?.width).toBe(phone360.width - barPadding * 2);
    await screenshotStep(page, { browserName, testInfo, name: 'more-alone' });
  });
});

test.describe.serial('when a Shift on a Published Week is changed', () => {
  test.beforeAll(async () => {
    await openWeek(changedWeek);
  });

  test('pressing the Shift opens Edit Shift', async () => {
    await page
      .getByRole('table', { name: 'Rota' })
      .getByRole('button', { name: /Ana Ash's Shift on .*09:00–13:00/ })
      .click();
    await expect(page.getByRole('dialog', { name: 'Edit Shift' })).toBeVisible();
  });

  test('saving a later start closes Edit Shift', async () => {
    const edit = page.getByRole('dialog', { name: 'Edit Shift' });
    await pickTime(edit, 'Start', '10:00');
    await edit.getByRole('button', { name: 'Save changes' }).click();
    await expect(edit).toBeHidden();
  });

  test('the bar then offers Send Updates', async ({ browserName }, testInfo) => {
    await expect(sendUpdates).toBeVisible();
    await screenshotStep(page, { browserName, testInfo });
  });
});

test.describe.serial('when the Owner sends a Week with unsent changes', () => {
  test.beforeAll(async () => {
    await openWeek(unsentWeek);
  });

  test('Send Updates asks to confirm', async () => {
    await sendUpdates.click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
  });

  test('confirming sends them', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Send Updates' }).click();
    await expect(page.getByRole('alertdialog').getByRole('button', { name: 'Done' })).toBeVisible();
  });

  test('Done leaves no Send Updates in the bar', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Done' }).click();
    await expect(sendUpdates).toHaveCount(0);
  });
});

test.describe.serial('when the window is as wide as a computer', () => {
  test.beforeAll(async () => {
    await resizeWindow(page, computer);
    await openWeek(draftWeek);
  });

  test.afterAll(async () => {
    await resizeWindow(page, phone360);
  });

  test('there is no bar', async () => {
    await expect(bar).toHaveCount(0);
  });

  test('Publish is still on the page', async () => {
    await expect(page.getByRole('button', { name: 'Publish' })).toBeVisible();
  });
});

async function openWeek(week: string) {
  await page.goto(`/venues/${venueId}/rota/${week}`);
  await expect(page.getByRole('heading', { name: weekHeadingName(week) })).toBeVisible();
}

async function addEnoughPeopleToOverflow(roleId: string) {
  for (let number = 1; number <= 10; number++) {
    const staffMember = await addStaffMember(owner, venueId, {
      name: `Cy Number ${number}`,
      roleId,
      email: `cy-${number}@example.com`,
    });
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId: staffMember.id, date: addDays(longWeek, 2), startTime: '09:00', endTime: '13:00' },
    );
  }
}

function isPaintedOnTopAtItsCentre(element: Element) {
  const { x, y, width, height } = element.getBoundingClientRect();
  const { style } = element as HTMLElement;
  const { pointerEvents } = style;
  style.pointerEvents = 'auto';
  const topmost = element.ownerDocument.elementFromPoint(x + width / 2, y + height / 2);
  style.pointerEvents = pointerEvents;
  return element.contains(topmost);
}
