import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { expectHelpOverview, expectHelpScreenshot, openSeededVenue } from '../help-screen';
import { phoneOptions } from '../journey-page';

const TASK = 'put-your-shifts-on-your-phone';
const STAFF_MEMBER = 'Dan Price';
const ANDROID_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
const IPHONE_USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

async function staffLinkFromTheStaffTab(browser: Browser) {
  const { page } = await openSeededVenue(browser);
  await page.getByRole('tab', { name: 'Staff' }).click();
  await page.getByRole('button', { name: `Staff Link for ${STAFF_MEMBER}` }).click();
  const link = page.getByRole('dialog').getByLabel('Link', { exact: true });
  await expect(link).toHaveValue(/\/s\//);
  const staffLink = await link.inputValue();
  await page.close();
  return staffLink;
}

test.describe.serial('Staff: put your Shifts on your phone', () => {
  let staffLink: string;
  let page: Page;
  const contexts: BrowserContext[] = [];

  async function openStaffLinkOn(browser: Browser, userAgent: string) {
    const context = await browser.newContext({ ...phoneOptions(browser), userAgent, deviceScaleFactor: 2 });
    contexts.push(context);
    const phone = await context.newPage();
    await phone.clock.setFixedTime(new Date(process.env.FIXED_NOW ?? ''));
    await phone.goto(staffLink);
    await expect(phone.getByRole('button', { name: 'Install my Shifts' })).toBeVisible();
    return phone;
  }

  function installButton() {
    return page.getByRole('button', { name: 'Install my Shifts' });
  }

  function guideStep(index: number) {
    return page.getByRole('dialog', { name: 'Install my Shifts' }).getByRole('listitem').nth(index);
  }

  async function expectGuideStep(stepNumber: number, index: number) {
    await expect(guideStep(index)).toBeVisible();
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber,
      targets: [guideStep(index)],
      padding: { x: 390, y: 24 },
    });
  }

  test.beforeAll(async ({ browser }) => {
    staffLink = await staffLinkFromTheStaffTab(browser);
    page = await openStaffLinkOn(browser, ANDROID_USER_AGENT);
  });

  test.afterAll(async () => {
    await Promise.all(contexts.map((context) => context.close()));
  });

  test('the Staff Link with Install my Shifts ringed', async () => {
    const steps = [{ stepNumber: 1, target: installButton() }];
    await expectHelpOverview(page, { task: TASK, steps, fullPage: false });
  });

  test('1. tap Install my Shifts on your Staff Link', async () => {
    await expectHelpScreenshot(page, {
      task: TASK,
      stepNumber: 1,
      targets: [installButton()],
      padding: { x: 390, y: 130 },
    });
  });

  test('6. tap the new icon', async () => {
    const icon = page.getByRole('region', { name: 'Your Shifts, one tap away' }).locator('img');
    await expectHelpScreenshot(page, { task: TASK, stepNumber: 6, targets: [icon], padding: { x: 390, y: 28 } });
  });

  test("2. on Android, open the browser's menu", async () => {
    await installButton().click();
    await expectGuideStep(2, 0);
  });

  test('3. on Android, add it to the Home screen', async () => {
    await expectGuideStep(3, 1);
  });

  test('4. on an iPhone, tap Share', async ({ browser }) => {
    page = await openStaffLinkOn(browser, IPHONE_USER_AGENT);
    await installButton().click();
    await expectGuideStep(4, 0);
  });

  test('5. on an iPhone, tap Add to Home Screen', async () => {
    await expectGuideStep(5, 1);
  });
});
