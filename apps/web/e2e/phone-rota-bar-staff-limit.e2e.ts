import { addDays, plan, planAllows } from '@rota-ready/shared';
import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { openPageIn } from './journey-page';
import {
  addRole,
  addRotaRow,
  addShift,
  addStaffMember,
  createVenue,
  logIn,
  publishWeek,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Bell';
const timeZone = 'Europe/London';
const roleName = 'Chef';
const phone360 = { width: 360, height: 740 };
const barPadding = 16;
const staffLimit = planAllows[plan.free].staffMemberLimit;

interface VenueOnPhone {
  owner: Owner;
  venueId: string;
  staffMemberIds: string[];
  context: BrowserContext;
  page: Page;
  thisWeek: string;
}

let full: VenueOnPhone;
let draftWeek: string;
let publishedWeek: string;
let emptyWeek: string;

test.beforeAll(async ({ browser, baseURL }) => {
  full = await openVenueWithStaff({ browser, baseURL, staffCount: staffLimit });
  draftWeek = addDays(full.thisWeek, 7);
  publishedWeek = addDays(full.thisWeek, 14);
  emptyWeek = addDays(full.thisWeek, 21);
  await addShiftForEveryone(full, draftWeek);
  await addShiftForEveryone(full, publishedWeek);
  await publishWeek(full.owner, { venueId: full.venueId, weekStart: publishedWeek });
  for (const staffMemberId of full.staffMemberIds) {
    await addRotaRow(full.owner, full.venueId, { departmentName: 'Main', weekStart: emptyWeek, staffMemberId });
  }
});

test.afterAll(async () => {
  await full.context.close();
  await full.owner.api.dispose();
});

test.describe.serial('when a Draft Week is opened with no room for another Staff Member', () => {
  let bar: Locator;

  test.beforeAll(async () => {
    await full.page.goto(`/venues/${full.venueId}/rota/${draftWeek}`);
    bar = full.page.getByRole('region', { name: 'Rota actions' });
  });

  test('Publish fills the bar', async () => {
    const publish = bar.getByRole('button', { name: 'Publish' });
    await expect.poll(async () => (await publish.boundingBox())?.width).toBe(phone360.width - barPadding * 2);
  });

  test('the bar has no More', async () => {
    await expect(bar.getByRole('button', { name: 'More' })).toHaveCount(0);
  });
});

test.describe.serial('when a Published Week has nothing to send and no room for another Staff Member', () => {
  test.beforeAll(async () => {
    await full.page.goto(`/venues/${full.venueId}/rota/${publishedWeek}`);
  });

  test('the Rota shows', async () => {
    await expect(full.page.getByRole('table', { name: 'Rota' })).toBeVisible();
  });

  test('no bar shows', async () => {
    const bar = full.page.getByRole('region', { name: 'Rota actions', includeHidden: true });
    await expect(bar).toBeAttached();
    await expect(bar).toBeHidden();
  });

  test('the bar has no button to keep room for', async () => {
    const bar = full.page.getByRole('region', { name: 'Rota actions', includeHidden: true });
    await expect(bar).toBeAttached();
    await expect(bar.getByRole('button', { includeHidden: true })).toHaveCount(0);
  });
});

test.describe.serial('when Copy Last Week is all More has', () => {
  let more: Locator;

  test.beforeAll(async () => {
    await full.page.goto(`/venues/${full.venueId}/rota/${emptyWeek}`);
    more = full.page.getByRole('region', { name: 'Rota actions', includeHidden: true }).getByRole('button', {
      name: 'More',
    });
    await more.click();
  });

  test('using it takes More away', async () => {
    await full.page.getByRole('dialog', { name: 'More' }).getByRole('button', { name: 'Copy Last Week' }).click();
    await expect(more).toHaveCount(0);
  });

  test('focus moves to the Rota', async () => {
    await expect(full.page.getByRole('table', { name: 'Rota' })).toBeFocused();
  });
});

test.describe.serial('when the last Staff Member the plan allows is added from More', () => {
  let oneShort: VenueOnPhone;
  let more: Locator;

  test.beforeAll(async ({ browser, baseURL }) => {
    oneShort = await openVenueWithStaff({ browser, baseURL, staffCount: staffLimit - 1 });
    const week = addDays(oneShort.thisWeek, 7);
    await addShiftForEveryone(oneShort, week);
    await publishWeek(oneShort.owner, { venueId: oneShort.venueId, weekStart: week });
    await oneShort.page.goto(`/venues/${oneShort.venueId}/rota/${week}`);
    more = oneShort.page.getByRole('region', { name: 'Rota actions', includeHidden: true }).getByRole('button', {
      name: 'More',
    });
    await more.click();
    await oneShort.page
      .getByRole('dialog', { name: 'More' })
      .getByRole('button', { name: 'Add someone to the Rota' })
      .click();
    await oneShort.page.getByRole('button', { name: 'Add a new Staff Member' }).click();
  });

  test.afterAll(async () => {
    await oneShort.context.close();
    await oneShort.owner.api.dispose();
  });

  test('saving them closes every dialog', async () => {
    const newStaffMember = oneShort.page.getByRole('dialog', { name: 'Add a new Staff Member' });
    await newStaffMember.getByLabel('Name').fill('Zed Last');
    await newStaffMember.getByLabel('Email').fill(`zed-${crypto.randomUUID()}@example.com`);
    await newStaffMember.getByRole('combobox', { name: 'Role', exact: true }).click();
    await oneShort.page.getByRole('option', { name: roleName, exact: true }).click();
    await newStaffMember.getByRole('button', { name: 'Add staff member' }).click();
    await expect(oneShort.page.getByRole('dialog')).toHaveCount(0);
  });

  test('More goes', async () => {
    await expect(more).toHaveCount(0);
  });

  test('focus moves to the Rota', async () => {
    await expect(oneShort.page.getByRole('table', { name: 'Rota' })).toBeFocused();
  });
});

type OpenVenueWithStaffArguments = { browser: Browser; baseURL: string | undefined; staffCount: number };

async function openVenueWithStaff({
  browser,
  baseURL,
  staffCount,
}: OpenVenueWithStaffArguments): Promise<VenueOnPhone> {
  const owner = await signUpOwner(baseURL);
  const venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  const chef = await addRole(owner, { venueId, name: roleName });
  const staffMemberIds = [];
  for (let number = 1; number <= staffCount; number++) {
    const staffMember = await addStaffMember(owner, venueId, {
      name: `Staff ${number}`,
      roleId: chef.id,
      email: `staff-${number}@example.com`,
    });
    staffMemberIds.push(staffMember.id);
  }
  const context = await browser.newContext({
    viewport: phone360,
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  });
  const page = await openPageIn(context);
  await logIn(page, owner, venueName);
  const thisWeek = await thisWeekShownTo(page, venueId);
  return { owner, venueId, staffMemberIds, context, page, thisWeek };
}

async function addShiftForEveryone({ owner, venueId, staffMemberIds }: VenueOnPhone, week: string) {
  for (const staffMemberId of staffMemberIds) {
    await addShift(
      owner,
      { id: venueId, timeZone },
      { staffMemberId, date: addDays(week, 2), startTime: '09:00', endTime: '13:00' },
    );
  }
}
