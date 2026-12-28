import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openPageIn, phoneOptions, screenshotStep } from './journey-page';
import { addRole, addStaffMember, createVenue, signUpOwner, staffLinkOf } from './seed';

const ANDROID_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';

test.describe.serial('A Staff Member opens help from their Staff Link without signing in', () => {
  let context: BrowserContext;
  let page: Page;
  let help: Page;

  test.beforeAll(async ({ browser, baseURL }) => {
    const owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: 'The Red Lion', timeZone: 'Europe/London' });
    const role = await addRole(owner, { venueId: venue.id, name: 'Floor' });
    const sam = await addStaffMember(owner, venue.id, { name: 'Sam Jones', roleId: role.id });
    const staffLink = await staffLinkOf(owner, { venueId: venue.id, staffMemberId: sam.id });
    await owner.api.dispose();
    context = await browser.newContext({ ...phoneOptions(browser), userAgent: ANDROID_USER_AGENT });
    page = await openPageIn(context);
    await page.goto(staffLink);
  });

  test.afterAll(async () => {
    await context.close();
  });

  test('the install guide opens the help page in a new tab', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Install my Shifts' }).click();
    const link = page.getByRole('dialog').getByRole('link', { name: /^How does this work\?/ });
    await screenshotStep(page, { browserName, testInfo, name: 'guide-with-help', viewportOnly: true });
    [help] = await Promise.all([context.waitForEvent('page'), link.click()]);
    await expect(help.getByRole('heading', { level: 1 })).toHaveText('Staff: put your Shifts on your phone');
  });

  test('the help page shows six steps, a picture of each and the whole screen', async ({ browserName }, testInfo) => {
    const main = help.getByRole('main');
    await expect(main.getByRole('list').first().getByRole('listitem')).toHaveCount(6);
    await expect(main.getByRole('img')).toHaveCount(7);
    const pictures = await main.getByRole('img').all();
    for (const picture of pictures) {
      await picture.scrollIntoViewIfNeeded();
      await expect(picture).not.toHaveJSProperty('naturalWidth', 0);
    }
    await screenshotStep(help, { browserName, testInfo, name: 'staff-install-help' });
  });
});
