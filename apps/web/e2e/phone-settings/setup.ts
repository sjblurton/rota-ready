import { addDays, weekStartOfDate } from '@rota-ready/shared';
import { expect, type Browser, type Page } from '@playwright/test';
import { openPageIn } from '../journey-page';
import {
  addClosedSpecialDay,
  addDepartment,
  addRole,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  setDepartmentHours,
  signUpOwner,
  staffMemberNamed,
  thisWeekShownTo,
  type Owner,
} from '../seed';

export const venueName = 'The Bell';
export const timeZone = 'Europe/London';
export const phone390 = { width: 390, height: 844 };

export type Settings = Awaited<ReturnType<typeof setUpSettings>>;

type Seed = (owner: Owner, venueId: string) => Promise<unknown>;

export async function setUpSettings(browser: Browser, baseURL: string | undefined, seedMore?: Seed) {
  const owner = await signUpOwner(baseURL);
  const venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  await addDepartment(owner, venueId, { name: 'Bar', currentDepartmentName: 'Kitchen' });
  const chef = await addRole(owner, { venueId, name: 'Chef' });
  await addStaffMember(owner, venueId, { name: 'Sam', roleId: chef.id });
  await seedMore?.(owner, venueId);
  const context = await browser.newContext({
    viewport: phone390,
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  });
  const page = await openPageIn(context);
  await logIn(page, owner, venueName);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(page.getByRole('list', { name: 'Settings' })).toBeVisible();
  return { owner, venueId, context, page };
}

export async function addHoursAndDates(owner: Owner, venueId: string) {
  await setDepartmentHours(owner, {
    venueId,
    departmentName: 'Kitchen',
    hours: { weekdays: [2, 3, 4, 5, 6, 7], periods: [{ opensAt: '09:00', closesAt: '17:00' }], closeDownMinutes: 30 },
  });
  await setDepartmentHours(owner, {
    venueId,
    departmentName: 'Bar',
    hours: {
      weekdays: [1, 2, 3, 4, 5, 6, 7],
      periods: [{ opensAt: '12:00', closesAt: '23:00' }],
      closeDownMinutes: 30,
    },
  });
  const publishedWeek = weekStartOfDate('2090-06-05');
  const sam = await staffMemberNamed(owner, { venueId, name: 'Sam' });
  await addShift(
    owner,
    { id: venueId, timeZone },
    {
      staffMemberId: sam.id,
      date: addDays(publishedWeek, 1),
      startTime: '12:00',
      endTime: '20:00',
      departmentName: 'Kitchen',
    },
  );
  await publishWeek(owner, { venueId, weekStart: publishedWeek, departmentName: 'Kitchen' });
  for (let month = 1; month <= 8; month += 1) {
    await addClosedSpecialDay(owner, { venueId, date: addDays(publishedWeek, month * 30) });
  }
}

export async function closeSettings({ context, owner }: Settings) {
  await context.close();
  await owner.api.dispose();
}

export async function openSettingsTab(page: Page, venueId: string) {
  await thisWeekShownTo(page, venueId);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await expect(page.getByRole('list', { name: 'Settings' })).toBeVisible();
}

export async function openRole(page: Page, name: string) {
  await page
    .getByRole('list', { name: 'Settings' })
    .getByRole('button', { name: /^Roles/ })
    .click();
  await page.getByRole('dialog', { name: 'Roles', exact: true }).getByRole('button', { name }).click();
  await expect(page.getByRole('dialog', { name, exact: true })).toBeVisible();
}

export function nextFrame(page: Page) {
  return page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
}

export async function pressBack(page: Page) {
  await expect
    .poll(() =>
      page
        .locator('[role$="dialog"]')
        .evaluateAll((dialogs) => dialogs.map((shown) => getComputedStyle(shown).pointerEvents).join(' ')),
    )
    .toMatch(/^(none )*auto$/);
  await nextFrame(page);
  await nextFrame(page);
  await page.goBack();
}

export function writesToRoles(page: Page) {
  const sent: string[] = [];
  page.on('request', (request) => {
    sent.push(`${request.method()} ${new URL(request.url()).pathname}`);
  });
  return () => sent.filter((write) => !write.startsWith('GET ') && write.includes('/roles'));
}
