import { expect, test, type Locator, type Page } from '@playwright/test';
import { openJourneyPage, phoneOptions, screenshotCloseUp } from './journey-page';

const phoneSteps = [
  'Tap the Next Week arrow (›) until you reach a Week with no Shifts yet.',
  "Tap Copy Last Week to fill it with last Week's Shifts, moved forward seven days.",
  'Check the Shifts it added, and tap one to change it.',
];
const computerSteps = [
  'Click Next Week until you reach a Week with no Shifts yet.',
  "Click Copy Last Week to fill it with last Week's Shifts, moved forward seven days.",
  'Check the Shifts it added, and click one to change it.',
];
const buildAWeekPhoneSteps = [
  "If you have Departments, pick the right one from the list under the dates. Then tap the + on the day, under the Staff Member's name.",
  'Pick the Role for the Shift.',
  'Tap a recent time, or pick the Start and End times.',
  'Tap Add Shift.',
  'The Shift shows on the Rota. Tap it to change or delete it.',
  'Tap a day at the top of the Rota to see who works that day and who could.',
];
const buildAWeekComputerSteps = [
  "If you have Departments, pick the right tab first. Then click the + on the day, in the Staff Member's row.",
  'Pick the Role for the Shift.',
  'Click a recent time, or pick the Start and End times.',
  'Click Add Shift.',
  'The Shift shows on the Rota. Click it to change or delete it.',
  "Click a day's heading to see who works that day and who could.",
];
const publishPhoneSteps = [
  'If you have Departments, pick the one to publish from the list under the dates. Tap Publish once its Week has Shifts and looks right.',
  "Tap Publish again to confirm. On Free, Rota Ready won't message anyone.",
  'Tap Message the group to tell your staff group on WhatsApp that the Rota is out.',
  'Send a Staff Link to anyone new, or who asks for theirs, with WhatsApp or Copy link. Without a mobile number, tap Choose in WhatsApp and pick their chat. Then tap Done.',
  'To find a link again, tap their name on the Rota or the Staff tab, then Staff Link.',
];
const publishComputerSteps = [
  'If you have Departments, pick the tab of the one to publish. Click Publish once its Week has Shifts and looks right.',
  "Click Publish again to confirm. On Free, Rota Ready won't message anyone.",
  'Click Message the group to tell your staff group on WhatsApp that the Rota is out.',
  'Send a Staff Link to anyone new, or who asks for theirs, with WhatsApp or Copy link. Without a mobile number, use Choose in WhatsApp and pick their chat. Then click Done.',
  "To find a link again, click their name on the Rota, then Staff Link. It's also on their row on the Staff tab.",
];
const seenPhoneSteps = [
  'Open a Published Week on the Rota.',
  'Look at the mark on each Shift: a tick means Seen and a crossed-out speech bubble means Not seen. Tap the Shift to read it in words.',
  'A purple Shift with a hand Needs cover. Tap it to read the reason, if they gave one.',
  "On a Shift that has started, the crossed-out speech bubble means No reply: it isn't marked Seen.",
];
const seenComputerSteps = [
  'Open a Published Week on the Rota.',
  'Read the badge under each Shift: Not seen or Seen.',
  'Click a Needs cover badge to read the reason, if they gave one.',
  "No reply means the Shift has started and it isn't marked Seen.",
];
const seenPhoneTips = [
  "Not seen means they haven't tapped Seen all yet. On Free, Rota Ready doesn't remind them, so message anyone still Not seen.",
  'Change or add a Shift and it shows a pencil until you tap Send Updates, which puts it on their Staff Link. On Free, tell them yourself.',
  'If you have Departments, pick each one from the list under the dates to check its Shifts and answers.',
];
const changePhoneSteps = [
  'Tap a Shift on a Published Week.',
  'Change its day, times or Staff Member, then tap Save changes.',
  'The Shift shows a pencil (Changed) and a crossed-out speech bubble (Not seen). Staff still see the old Shift.',
  'Tap Send Updates.',
  "Tap Send Updates again to confirm. On Free, Rota Ready won't message anyone.",
  'Tap Message the group to say the Rota has changed, and send a Staff Link with WhatsApp or Copy link to anyone who needs it.',
];
const changeComputerSteps = [
  'Click a Shift on a Published Week.',
  'Change its day, times or Staff Member, then click Save changes.',
  'The Shift shows Changed and Not seen on your Rota. Staff still see the old Shift.',
  'Click Send Updates.',
  "Click Send Updates again to confirm. On Free, Rota Ready won't message anyone.",
  'Click Message the group to say the Rota has changed, and send a Staff Link with WhatsApp or Copy link to anyone who needs it.',
];
const changePhoneTips = [
  "Add or delete Shifts before you tap Send Updates too. Staff Links keep showing the old Rota until you do, so send once you've made all your changes.",
  'Changed your mind? Before you send, tap More, then Discard changes to put the Week back to what Staff Links show.',
  'If you have Departments, tap Send Updates for each one in the list under the dates.',
];
const draftPhoneSteps = [
  "Open a Week still marked Draft that hasn't started. A Published one can't be drafted.",
  "Tap Draft with AI. If the Week already has Shifts, it's under More.",
  'Tap Draft. When it finishes, tap Back (←) to see the Rota.',
  'A dashed outline marks a Shift Drafted by AI. Check each one.',
  'Tap a Shift to change or delete it.',
  'Tap Publish when the Week looks right.',
];
const draftPhoneTips = [
  'Before you draft, add your Shift Needs in Settings, or Publish a Week for the AI to learn from.',
  'When it ends, open any Shift listed as short to see who could take it, then add it yourself.',
  'If you have Departments, each has its own Rota, so draft and Publish each one.',
  "Before you draft, set each Staff Member's Target Hours, Maximum Hours, Note and Unavailable days on the Staff tab, as the AI reads them.",
  'Use the Instructions box for what\'s different this Week, such as "Friday will be about a third busier".',
  'Tap Stop to keep the Shifts already added, then Retry to carry on.',
  'Would you rather build the Week yourself? Tap More, Draft with AI, then Clear Shifts drafted by AI. Shifts you have edited stay.',
];
const draftComputerSteps = [
  "Open a Week still marked Draft that hasn't started. A Published one can't be drafted.",
  'Click Draft with AI.',
  'Click Draft, and watch the Shifts appear.',
  'Check each Shift marked Drafted by AI.',
  'Click a Shift to change or delete it.',
  'Click Publish when the Week looks right.',
];
const installSteps = [
  'Open the Staff Link your manager sent you, and tap Install my Shifts.',
  "Android: go back to the tab with your Shifts. Tap Install if a box asks, or open your browser's menu (⋮ or ☰).",
  'Android: in that menu, tap Add to Home screen or Install, then confirm.',
  'iPhone: in Safari, go back to the tab with your Shifts. Tap ••• then Share, or the Share button if you see it.',
  'iPhone: tap Add to Home Screen, leave Open as Web App on, then tap Add.',
  "Tap the new icon on your phone's Home Screen to see your Shifts, without logging in.",
];
const venuePhoneSteps = [
  'On the Settings tab, tap Roles, then Add a Role for each job people do, such as Bar or Floor.',
  'If different people run different parts of your Venue, such as the kitchen and the bar, tap Departments, then Add a Department for each. Each Department has its own Opening Hours.',
  'Tap Opening Hours, then tap a day to set it.',
  "For a date you're closed or open different hours, such as Christmas Day, tap Special Days, then Add a Special Day. Tick Repeat every year if it comes round every year. You can also open the day on the Rota and tap Make it a Special Day.",
  "Tap Bank Holidays, choose your part of the UK, then tap one to close or change your hours that day every year, even when its date moves, as Easter Monday's does. You can also open its day on the Rota and tap Make it a Special Day.",
];
const venueComputerSteps = [
  'On the Settings tab, go to Roles and add the Roles people work, such as Bar or Floor.',
  'If different people run different parts of your Venue, such as the kitchen and the bar, click Add a Department for each. Each Department has its own Opening Hours.',
  'Click Edit on a day to set its Opening Hours.',
  "For a date you're closed or open different hours, such as Christmas Day, click Add Special Day. Tick Repeat every year if it comes round every year. You can also open the day on the Rota and click Make it a Special Day.",
  "Under Bank Holidays, choose your part of the UK, then click Make it a Special Day next to one to close or change your hours that day every year, even when its date moves, as Easter Monday's does. You can also open its day on the Rota and click Make it a Special Day.",
];
const staffPhoneSteps = [
  'On the Staff tab, tap Add a staff member, fill in the Name, add an Email if they have one, tick every Role they can work, the usual one first or picked under Usual Role, then tap Add.',
  'Tap a Staff Member, then Roles. Tick every Role they can work, choose their usual Role and tap Save.',
  'Tap Hours to set their Target Hours and Maximum Hours.',
  'Tap Note to write down anything you want to remember about them.',
  "Tap Unavailable, then On dates and Add dates to add dates they can't work.",
];
const staffComputerSteps = [
  'On the Staff tab, fill in the Name and Role, add an Email if they have one, then click Add staff member.',
  "Click a Staff Member's Roles, tick every Role they can work and choose their usual Role.",
  'Click their Hours to set their Target Hours and Maximum Hours.',
  'Open their Note to write down anything you want to remember about them.',
  "Open their Unavailable section to add dates they can't work.",
];

test.describe.serial('Copy last week on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto('/help/copy-last-week');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(3);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the phone steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(phoneSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a phone', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('copy-last-week-phone-overview'),
      expect.stringContaining('copy-last-week-phone-step-1'),
      expect.stringContaining('copy-last-week-phone-step-2'),
      expect.stringContaining('copy-last-week-phone-step-3'),
    ]);
  });
});

test.describe.serial('Copy last week on a computer', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    await page.goto('/help/copy-last-week');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(3);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the computer steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(computerSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a computer', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('copy-last-week-overview'),
      expect.stringContaining('copy-last-week-step-1'),
      expect.stringContaining('copy-last-week-step-2'),
      expect.stringContaining('copy-last-week-step-3'),
    ]);
  });
});

test.describe.serial('Set up your Venue on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto('/help/set-up-your-venue');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(5);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the phone steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(venuePhoneSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a phone', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('set-up-your-venue-phone-overview'),
      expect.stringContaining('set-up-your-venue-phone-step-1'),
      expect.stringContaining('set-up-your-venue-phone-step-2'),
      expect.stringContaining('set-up-your-venue-phone-step-3'),
      expect.stringContaining('set-up-your-venue-phone-step-4'),
      expect.stringContaining('set-up-your-venue-phone-step-5'),
    ]);
  });
});

test.describe.serial('Set up your Venue on a computer', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    await page.goto('/help/set-up-your-venue');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(5);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the computer steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(venueComputerSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a computer', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('set-up-your-venue-overview'),
      expect.stringContaining('set-up-your-venue-step-1'),
      expect.stringContaining('set-up-your-venue-step-2'),
      expect.stringContaining('set-up-your-venue-step-3'),
      expect.stringContaining('set-up-your-venue-step-4'),
      expect.stringContaining('set-up-your-venue-step-5'),
    ]);
  });
});

test.describe.serial('Add your staff on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto('/help/add-your-staff');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(5);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the phone steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(staffPhoneSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a phone', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('add-your-staff-phone-overview'),
      expect.stringContaining('add-your-staff-phone-step-1'),
      expect.stringContaining('add-your-staff-phone-step-2'),
      expect.stringContaining('add-your-staff-phone-step-3'),
      expect.stringContaining('add-your-staff-phone-step-4'),
      expect.stringContaining('add-your-staff-phone-step-5'),
    ]);
  });
});

test.describe.serial('Add your staff on a computer', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    await page.goto('/help/add-your-staff');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(5);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the computer steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(staffComputerSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a computer', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('add-your-staff-overview'),
      expect.stringContaining('add-your-staff-step-1'),
      expect.stringContaining('add-your-staff-step-2'),
      expect.stringContaining('add-your-staff-step-3'),
      expect.stringContaining('add-your-staff-step-4'),
      expect.stringContaining('add-your-staff-step-5'),
    ]);
  });
});

test.describe.serial('Build a week on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto('/help/build-a-week');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(6);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the phone steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(buildAWeekPhoneSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a phone', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('build-a-week-phone-overview'),
      expect.stringContaining('build-a-week-phone-step-1'),
      expect.stringContaining('build-a-week-phone-step-2'),
      expect.stringContaining('build-a-week-phone-step-3'),
      expect.stringContaining('build-a-week-phone-step-4'),
      expect.stringContaining('build-a-week-phone-step-5'),
      expect.stringContaining('build-a-week-phone-step-6'),
    ]);
  });
});

test.describe.serial('Build a week on a computer', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    await page.goto('/help/build-a-week');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(6);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the computer steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(buildAWeekComputerSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a computer', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('build-a-week-overview'),
      expect.stringContaining('build-a-week-step-1'),
      expect.stringContaining('build-a-week-step-2'),
      expect.stringContaining('build-a-week-step-3'),
      expect.stringContaining('build-a-week-step-4'),
      expect.stringContaining('build-a-week-step-5'),
      expect.stringContaining('build-a-week-step-6'),
    ]);
  });
});

test.describe.serial('Publish and send Staff Links on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto('/help/publish-and-send-staff-links');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(5);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the phone steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(publishPhoneSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a phone', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('publish-and-send-staff-links-phone-overview'),
      expect.stringContaining('publish-and-send-staff-links-phone-step-1'),
      expect.stringContaining('publish-and-send-staff-links-phone-step-2'),
      expect.stringContaining('publish-and-send-staff-links-phone-step-3'),
      expect.stringContaining('publish-and-send-staff-links-phone-step-4'),
      expect.stringContaining('publish-and-send-staff-links-phone-step-5'),
    ]);
  });
});

test.describe.serial('Publish and send Staff Links on a computer', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    await page.goto('/help/publish-and-send-staff-links');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(5);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the computer steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(publishComputerSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a computer', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('publish-and-send-staff-links-overview'),
      expect.stringContaining('publish-and-send-staff-links-step-1'),
      expect.stringContaining('publish-and-send-staff-links-step-2'),
      expect.stringContaining('publish-and-send-staff-links-step-3'),
      expect.stringContaining('publish-and-send-staff-links-step-4'),
      expect.stringContaining('publish-and-send-staff-links-step-5'),
    ]);
  });
});

test.describe.serial("See who's seen their Shifts on a phone", () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto('/help/see-whos-confirmed');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(4);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the phone steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(seenPhoneSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a phone', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('see-whos-confirmed-phone-overview'),
      expect.stringContaining('see-whos-confirmed-phone-step-1'),
      expect.stringContaining('see-whos-confirmed-phone-step-2'),
      expect.stringContaining('see-whos-confirmed-phone-step-3'),
      expect.stringContaining('see-whos-confirmed-phone-step-4'),
    ]);
  });

  test('shows the phone tips', async () => {
    await expect(page.getByRole('main').locator('ul > li')).toHaveText(seenPhoneTips);
  });
});

test.describe.serial("See who's seen their Shifts on a computer", () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    await page.goto('/help/see-whos-confirmed');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(4);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the computer steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(seenComputerSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a computer', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('see-whos-confirmed-overview'),
      expect.stringContaining('see-whos-confirmed-step-1'),
      expect.stringContaining('see-whos-confirmed-step-2'),
      expect.stringContaining('see-whos-confirmed-step-3'),
      expect.stringContaining('see-whos-confirmed-step-4'),
    ]);
  });
});

test.describe.serial('Change a published Week on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto('/help/change-a-published-week');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(6);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the phone steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(changePhoneSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a phone', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('change-a-published-week-phone-overview'),
      expect.stringContaining('change-a-published-week-phone-step-1'),
      expect.stringContaining('change-a-published-week-phone-step-2'),
      expect.stringContaining('change-a-published-week-phone-step-3'),
      expect.stringContaining('change-a-published-week-phone-step-4'),
      expect.stringContaining('change-a-published-week-phone-step-5'),
      expect.stringContaining('change-a-published-week-phone-step-6'),
    ]);
  });

  test('shows the phone tips', async () => {
    await expect(page.getByRole('main').locator('ul > li')).toHaveText(changePhoneTips);
  });
});

test.describe.serial('Change a published Week on a computer', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    await page.goto('/help/change-a-published-week');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(6);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the computer steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(changeComputerSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a computer', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('change-a-published-week-overview'),
      expect.stringContaining('change-a-published-week-step-1'),
      expect.stringContaining('change-a-published-week-step-2'),
      expect.stringContaining('change-a-published-week-step-3'),
      expect.stringContaining('change-a-published-week-step-4'),
      expect.stringContaining('change-a-published-week-step-5'),
      expect.stringContaining('change-a-published-week-step-6'),
    ]);
  });
});

test.describe.serial('Draft a week with AI on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto('/help/draft-a-week-with-ai');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(6);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the phone steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(draftPhoneSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a phone', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('draft-a-week-with-ai-phone-overview'),
      expect.stringContaining('draft-a-week-with-ai-phone-step-1'),
      expect.stringContaining('draft-a-week-with-ai-phone-step-2'),
      expect.stringContaining('draft-a-week-with-ai-phone-step-3'),
      expect.stringContaining('draft-a-week-with-ai-phone-step-4'),
      expect.stringContaining('draft-a-week-with-ai-phone-step-5'),
      expect.stringContaining('draft-a-week-with-ai-phone-step-6'),
    ]);
  });

  test('shows the phone tips', async () => {
    await expect(page.getByRole('main').locator('ul > li')).toHaveText(draftPhoneTips);
  });
});

test.describe.serial('Draft a week with AI on a computer', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser);
    await page.goto('/help/draft-a-week-with-ai');
    await expect(page.getByRole('main').locator('ol > li')).toHaveCount(6);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows the computer steps', async ({ browserName }, testInfo) => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(draftComputerSteps);
    await screenshotCloseUp(page.getByRole('main'), { name: 'page', browserName, testInfo });
  });

  test('shows the pictures taken on a computer', async () => {
    expect(await loadedPictureNames(page.getByRole('main').getByRole('img'))).toEqual([
      expect.stringContaining('draft-a-week-with-ai-overview'),
      expect.stringContaining('draft-a-week-with-ai-step-1'),
      expect.stringContaining('draft-a-week-with-ai-step-2'),
      expect.stringContaining('draft-a-week-with-ai-step-3'),
      expect.stringContaining('draft-a-week-with-ai-step-4'),
      expect.stringContaining('draft-a-week-with-ai-step-5'),
      expect.stringContaining('draft-a-week-with-ai-step-6'),
    ]);
  });
});

test.describe.serial('the Staff help page, which has one version, on a phone', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
    await page.goto('/help/put-your-shifts-on-your-phone');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Staff: put your Shifts on your phone');
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('shows that one set', async () => {
    await expect(page.getByRole('main').locator('ol > li')).toHaveText(installSteps);
  });
});

async function loadedPictureNames(images: Locator) {
  const everyImage = await images.all();
  for (const image of everyImage) {
    await image.scrollIntoViewIfNeeded();
  }
  await expect
    .poll(() => images.evaluateAll((all) => all.every((image) => (image as HTMLImageElement).naturalWidth > 0)))
    .toBe(true);
  return images.evaluateAll((all) => all.map((image) => /[^/]+(?=\.png)/.exec((image as HTMLImageElement).src)?.[0]));
}
