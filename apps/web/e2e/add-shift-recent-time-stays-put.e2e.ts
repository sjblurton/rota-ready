import { addDays, formatLocalDate } from '@rota-ready/shared';
import { expect, test, type Page } from '@playwright/test';
import { openJourneyPage, screenshotStep } from './journey-page';
import { startGif } from './record-gif';
import { resizeWindow } from './resize-window';
import {
  addRole,
  addShift,
  addStaffMember,
  addUnavailableEveryWeek,
  createVenue,
  logIn,
  signUpOwner,
  thisWeekShownTo,
  type Owner,
} from './seed';
import { shiftWarnings } from './shift-warnings';

const venueName = 'The Plough';
const staffName = 'Jo Bloggs';

test.describe.serial('when the Owner presses a recent time that brings a warning', () => {
  let page: Page;
  let owner: Owner;
  let day: string;
  let placeBeforeThePress: unknown;
  let gif: Awaited<ReturnType<typeof startGif>>;

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    const chef = await addRole(owner, { venueId: venue.id, name: 'Chef' });
    const jo = await addStaffMember(owner, venue.id, { name: staffName, roleId: chef.id });
    await addUnavailableEveryWeek(owner, {
      venueId: venue.id,
      staffMemberId: jo.id,
      entry: { days: 'every_day', time: 'after', startsAt: '17:00' },
    });
    page = await openJourneyPage(browser);
    await resizeWindow(page, { width: 1280, height: 800 });
    await logIn(page, owner, venueName);
    const week = addDays(await thisWeekShownTo(page, venue.id), 14);
    day = addDays(week, 3);
    await addShift(owner, venue, { staffMemberId: jo.id, date: week, startTime: '11:00', endTime: '19:00' });
    await page.goto(`/venues/${venue.id}/rota/${week}`);
    await page
      .getByRole('button', { name: new RegExp(`^Add Shift for ${staffName}, ${formatLocalDate(day)}`) })
      .click();
    await page
      .getByRole('dialog', { name: 'Add a Shift' })
      .getByRole('button', { name: '11:00 to 19:00', exact: true })
      .click({ trial: true });
    placeBeforeThePress = await page
      .getByRole('dialog', { name: 'Add a Shift' })
      .getByRole('button', { name: '11:00 to 19:00', exact: true })
      .boundingBox();
    gif = await startGif(page.getByRole('dialog', { name: 'Add a Shift' }), { name: 'add-shift-recent-time' });
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo, viewportOnly: true });
  });

  test.afterAll(async () => {
    await gif.stop();
    await page.close();
    await owner.api.dispose();
  });

  test('the warning appears', async () => {
    await gif.press(
      page.getByRole('dialog', { name: 'Add a Shift' }).getByRole('button', { name: '11:00 to 19:00', exact: true }),
    );
    await expect(shiftWarnings(page.getByRole('dialog', { name: 'Add a Shift' }))).toBeVisible();
  });

  test('the pressed time stays where it was', async () => {
    expect(
      await page
        .getByRole('dialog', { name: 'Add a Shift' })
        .getByRole('button', { name: '11:00 to 19:00', exact: true })
        .boundingBox(),
    ).toEqual(placeBeforeThePress);
  });
});
