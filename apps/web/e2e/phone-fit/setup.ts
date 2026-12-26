import { addDays, plan } from '@rota-ready/shared';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, screenshotStep } from '../journey-page';
import {
  addDepartment,
  addRole,
  addShift,
  addSpecialDay,
  addStaffMember,
  addUnavailableDate,
  addUnavailableEveryWeek,
  askForCoverAsStaffMember,
  staffLinkOf,
  addClosedSpecialDay,
  createVenue,
  logIn,
  publishWeek,
  putVenueOnPlan,
  setOpeningHours,
  setStaffMemberHours,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from '../seed';
import { expectFitsThePhone } from './check';

const venueName = 'The Old Coach House';
const timeZone = 'Europe/London';
export const longName = 'Bartholomew Featherstonehaugh-Montgomery';
export const firstName = 'Alexandrina Wolstenholme';
const departmentNames = [
  'Kitchen',
  'Front of house and the long bar',
  'Pastry and bakery production',
  'Events and outside catering',
  'Cleaning and maintenance crew',
];
const phoneSizes = [
  { width: 360, height: 740 },
  { width: 390, height: 844 },
];

export type Seeded = Awaited<ReturnType<typeof seedVenue>>;

async function seedVenue(owner: Owner, page: Page) {
  const venue = await createVenue(owner, { name: venueName, timeZone });
  const venueId = venue.id;
  await putVenueOnPlan(venueId, plan.preview);
  const chef = await addRole(owner, { venueId, name: 'Chef de partie and grill' });
  await addRole(owner, { venueId, name: 'Waiter' });
  const [kitchen = '', second = '', ...others] = departmentNames;
  await addDepartment(owner, venueId, { name: second, currentDepartmentName: kitchen });
  for (const name of others) {
    await addDepartment(owner, venueId, { name });
  }
  const person = async (name: string, email: string) =>
    addStaffMember(owner, venueId, { name, roleId: chef.id, email, phone: '07700 900123' });
  const first = await person(firstName, 'alexandrina.wolstenholme@a-very-long-domain-name.example.com');
  const bartholomew = await person(longName, 'bartholomew@example.com');
  await setStaffMemberHours(owner, {
    venueId,
    staffMemberId: first.id,
    hours: { targetHours: 37.5, maximumHours: 40 },
  });
  await setOpeningHours(owner, venueId, {
    weekdays: [1, 2, 3, 4, 5, 6],
    periods: [{ opensAt: '11:00', closesAt: '23:00' }],
  });
  await logIn(page, owner, venueName);
  const thisWeek = await thisWeekShownTo(page, venueId);
  const draftWeek = addDays(thisWeek, 14);
  const publishedWeek = addDays(thisWeek, 7);
  await addUnavailableDate(owner, {
    venueId,
    staffMemberId: first.id,
    dates: { firstDate: addDays(draftWeek, 2), lastDate: addDays(draftWeek, 3), note: 'A long holiday by the sea' },
  });
  await addUnavailableEveryWeek(owner, {
    venueId,
    staffMemberId: first.id,
    entry: { days: 'monday_to_friday', time: 'between', startsAt: '09:00', endsAt: '12:00' },
  });
  await addClosedSpecialDay(owner, { venueId, date: addDays(draftWeek, 6) });
  for (const offset of [0, 1, 2, 3, 4]) {
    await addShift(owner, venue, {
      staffMemberId: first.id,
      date: addDays(draftWeek, offset),
      startTime: '09:00',
      endTime: '22:00',
      notes: 'Take the delivery from the brewery',
    });
  }
  await addSpecialDay(owner, {
    venueId,
    date: addDays(publishedWeek, 1),
    note: 'The harvest supper and quiz night for the whole village',
    periods: [{ opensAt: '12:00', closesAt: '23:00' }],
  });
  const publishedShift = await addShift(owner, venue, {
    staffMemberId: bartholomew.id,
    date: addDays(publishedWeek, 1),
    startTime: '12:00',
    endTime: '18:00',
  });
  const askedShift = await addShift(owner, venue, {
    staffMemberId: bartholomew.id,
    date: addDays(publishedWeek, 2),
    startTime: '12:00',
    endTime: '18:00',
  });
  await publishWeek(owner, { venueId, weekStart: publishedWeek });
  await askForCoverAsStaffMember(owner, {
    staffLink: await staffLinkOf(owner, { venueId, staffMemberId: bartholomew.id }),
    shiftId: askedShift.id,
    reason: 'My car is in the garage and there is no bus that early',
  });
  return { venue, venueId, draftWeek, publishedWeek, staffMember: first, publishedShift };
}

export type PhoneScreen = { name: string; open: (page: Page, seeded: Seeded, owner: Owner) => Promise<void> };

type Visit = { page: Page; seeded: Seeded; owner: Owner; baseURL: string | undefined };

export type PhoneVisitor = { who: string; signIn: (visit: Visit) => Promise<void>; screens: PhoneScreen[] };

export function asTheOwner(screens: PhoneScreen[]): PhoneVisitor {
  return { who: 'the Owner', signIn: ({ page, owner }) => logIn(page, owner, venueName), screens };
}

export function describeOnPhones(...visitors: PhoneVisitor[]) {
  let owner: Owner;
  let seeded: Seeded;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    seeded = await seedVenue(owner, await openPageIn(context));
    await context.close();
  });

  test.afterAll(async () => {
    await owner.api.dispose();
  });

  for (const size of phoneSizes) {
    for (const { who, signIn, screens } of visitors) {
      test.describe(`for ${who} on a ${size.width} px phone`, () => {
        let context: BrowserContext;
        let page: Page;

        test.beforeAll(async ({ browser, baseURL }) => {
          context = await browser.newContext({
            viewport: size,
            hasTouch: true,
            isMobile: true,
            reducedMotion: 'reduce',
          });
          page = await openPageIn(context);
          await signIn({ page, seeded, owner, baseURL });
        });

        test.afterAll(async () => {
          await context.close();
        });

        for (const screen of screens) {
          test(`${screen.name} fits for ${who}`, async ({ browserName }, testInfo) => {
            await screen.open(page, seeded, owner);
            await screenshotStep(page, { browserName, testInfo, name: String(size.width), viewportOnly: true });
            await expectFitsThePhone(page);
          });
        }
      });
    }
  }
}

export async function openRota(page: Page, seeded: Seeded, weekStart = seeded.draftWeek) {
  await page.goto(`/venues/${seeded.venueId}/rota/${weekStart}`);
  await expect(page.getByRole('table', { name: 'Rota' })).toBeVisible();
}

export async function openStaffTab(page: Page, seeded: Seeded) {
  await page.goto(`/venues/${seeded.venueId}/staff`);
  await expect(page.getByRole('list', { name: 'Staff' })).toBeVisible();
}
