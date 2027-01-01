import { addDays } from '@rota-ready/shared';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, openSection, screenshotCloseUp, screenshotStep } from './journey-page';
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

const venueName = 'The Bay Horse';
const timeZone = 'Europe/London';

let page: Page;
let owner: Owner;
let venueId: string;
let week: string;
let keyTop: number;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venueId = (await createVenue(owner, { name: venueName, timeZone })).id;
  const role = await addRole(owner, { venueId, name: 'Bar' });
  const grace = await addStaffMember(owner, venueId, { name: 'Grace Lee', roleId: role.id });
  page = await openJourneyPage(browser);
  await logIn(page, owner, venueName);
  week = addDays(await thisWeekShownTo(page, venueId), 14);
  await addShift(
    owner,
    { id: venueId, timeZone },
    { staffMemberId: grace.id, date: week, startTime: '11:00', endTime: '19:00' },
  );
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await page.close();
  await owner.api.dispose();
});

test.describe.serial("when the Owner looks up a Shift's label on a computer", () => {
  test.beforeAll(async () => {
    await page.goto(`/venues/${venueId}/rota/${week}`);
  });

  test('the closed Key shows no labels', async () => {
    await expect(page.getByRole('button', { name: 'Key', exact: true })).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('list', { name: 'Labels on Shifts' })).toBeHidden();
    keyTop = await topOnThePage(page.getByRole('button', { name: 'Key', exact: true }));
  });

  test('opening the Key explains every label a Shift can have', async ({ browserName }, testInfo) => {
    await openSection(page.getByRole('button', { name: 'Key', exact: true }), page.getByRole('main'));
    const labels = page.getByRole('list', { name: 'Labels on Shifts' });
    await expect(labels.getByRole('listitem')).toHaveText([
      "Not seenThey haven't tapped Seen all yet",
      "SeenThey've looked at the Shift",
      "Needs coverThey've asked for cover. On the Rota, click it to read the reason, if they gave one",
      "No replyThe Shift has started and it isn't marked Seen",
      'ChangedIts day, times or Staff Member changed. Staff see the old Shift until you click Send Updates',
      "NewA Shift you added to a published Week. Staff don't see it until you click Send Updates",
      'RemovedStaff still see the Shift until you click Send Updates',
      'RestLess than 11 hours off between working days, or no 24-hour break in the Week. You can still save and Publish',
      "UnavailableThey're Unavailable then. A warning, not a block",
      "Max hoursThey're over their Maximum Hours this Week. A warning, not a block",
      'Drafted by AIDraft with AI added it. Staff never see this label',
      'Venue closedThe Venue is closed that day',
      'No close timeAn Until Close Shift on a day with no closing time',
      "Not following closeAn Until Close Shift that couldn't move with the closing time",
    ]);
    await screenshotCloseUp(page.getByRole('main'), { name: 'key', browserName, testInfo });
  });

  test('the Key button stays where it was pressed', async () => {
    expect(await topOnThePage(page.getByRole('button', { name: 'Key', exact: true }))).toBe(keyTop);
  });
});

function topOnThePage(element: Locator) {
  return element.evaluate((each) => each.getBoundingClientRect().top + window.scrollY);
}
