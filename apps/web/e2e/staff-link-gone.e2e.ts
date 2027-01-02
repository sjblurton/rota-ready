import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { addDays, staffLinkPageSchema } from '@rota-ready/shared';
import { openJourneyPage, phoneOptions, screenshotStep, waitForAnimations } from './journey-page';
import { startGif } from './record-gif';
import {
  addRole,
  addShift,
  addStaffMember,
  askForCoverAsStaffMember,
  createVenue,
  deleteShift,
  firstDepartmentPath,
  logIn,
  publishWeek,
  signUpOwner,
  staffLinkOf,
  thisWeekShownTo,
  type Owner,
} from './seed';

const venueName = 'The Red Lion';
const timeZone = 'Europe/London';

let owner: Owner;
let venue: Awaited<ReturnType<typeof createVenue>>;
let roleId: string;
let firstWeek: string;
let weeksUsed = 0;
let page: Page;

type Box = Awaited<ReturnType<Locator['boundingBox']>>;

test.beforeAll(async ({ browser, baseURL }) => {
  owner = await signUpOwner(baseURL);
  venue = await createVenue(owner, { name: venueName, timeZone });
  roleId = (await addRole(owner, { venueId: venue.id, name: 'Floor' })).id;
  const ownersPage = await openJourneyPage(browser);
  await logIn(ownersPage, owner, venueName);
  firstWeek = addDays(await thisWeekShownTo(ownersPage, venue.id), 14);
  await ownersPage.close();
});

test.afterEach(async ({ browserName }, testInfo) => {
  await screenshotStep(page, { browserName, testInfo });
});

test.afterAll(async () => {
  await owner.api.dispose();
});

test.describe.serial('when a Shift is removed while the Ask for cover box is open', () => {
  let gif: Awaited<ReturnType<typeof startGif>>;
  let reasonBox: Box;

  test.beforeAll(async ({ browser }) => {
    const sam = await publishedShiftFor('Sam Jones');
    await openStaffPage(browser, sam.link);
    await page.getByRole('button', { name: /^Ask for cover for your Shift/ }).click();
    await page.getByLabel('Reason (optional)').fill('Dentist');
    await removeAndSend(sam);
    gif = await startGif(page.getByRole('dialog'), { name: 'removed-shift' });
    reasonBox = await page.getByLabel('Reason (optional)').boundingBox();
  });

  test.afterAll(async () => {
    await gif.stop();
    await page.close();
  });

  test('Ask for cover says the Shift has been removed', async () => {
    await gif.press(page.getByRole('dialog').getByRole('button', { name: 'Ask for cover' }));
    await expect(page.getByRole('dialog').getByRole('alert')).toHaveText(
      "This Shift has been removed, so you don't need to ask for cover.",
    );
  });

  test('keeps the reason that was typed', async () => {
    await expect(page.getByLabel('Reason (optional)')).toHaveValue('Dentist');
  });

  test('leaves the Reason box where it was', async () => {
    expect(await page.getByLabel('Reason (optional)').boundingBox()).toEqual(reasonBox);
  });

  test('stops the request being sent again', async () => {
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Ask for cover' })).toBeDisabled();
  });

  test('Back shows the Shift under Removed Shifts', async () => {
    await gif.press(page.getByRole('dialog').getByRole('button', { name: 'Back' }));
    await expect(page.getByRole('list', { name: 'Removed Shifts' }).getByRole('listitem')).toHaveCount(1);
  });
});

test.describe.serial('when a Shift is removed while the box is open on a computer', () => {
  let askButton: Box;

  test.beforeAll(async ({ browser }) => {
    const mia = await publishedShiftFor('Mia Novak');
    page = await openJourneyPage(browser);
    await page.goto(mia.link);
    await page.getByRole('button', { name: /^Ask for cover for your Shift/ }).click();
    await waitForAnimations(page.getByRole('dialog'));
    askButton = await page.getByRole('dialog').getByRole('button', { name: 'Ask for cover' }).boundingBox();
    await removeAndSend(mia);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('Ask for cover says the Shift has been removed', async () => {
    await page.getByRole('dialog').getByRole('button', { name: 'Ask for cover' }).click();
    await expect(page.getByRole('dialog').getByRole('alert')).toHaveText(
      "This Shift has been removed, so you don't need to ask for cover.",
    );
  });

  test('leaves the button where it was', async () => {
    expect(await page.getByRole('dialog').getByRole('button', { name: 'Ask for cover' }).boundingBox()).toEqual(
      askButton,
    );
  });

  test('Cancel puts keyboard focus on the greeting', async () => {
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('heading', { name: 'Hi Mia' })).toBeFocused();
  });
});

test.describe.serial('when the page no longer lists a removed Shift at all', () => {
  test.beforeAll(async ({ browser }) => {
    const ivy = await publishedShiftFor('Ivy Lane');
    page = await openJourneyPage(browser);
    await page.goto(ivy.link);
    await page.getByRole('button', { name: /^Ask for cover for your Shift/ }).click();
    await removeAndSend(ivy);
    await page.route(/\/api\/staff-links\/[^/]+$/, async (route) => {
      const response = await route.fetch();
      const answer = staffLinkPageSchema.parse(await response.json());
      await route.fulfill({ response, json: { ...answer, removedShifts: [] } });
    });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('Ask for cover says the Shift has been removed', async () => {
    await page.getByRole('dialog').getByRole('button', { name: 'Ask for cover' }).click();
    await expect(page.getByRole('dialog').getByRole('alert')).toHaveText(
      "This Shift has been removed, so you don't need to ask for cover.",
    );
  });

  test('Cancel puts keyboard focus on the greeting', async () => {
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).press('Enter');
    await expect(page.getByRole('heading', { name: 'Hi Ivy' })).toBeFocused();
  });
});

test.describe.serial('when a Shift is removed before I can work it is pressed', () => {
  test.beforeAll(async ({ browser }) => {
    const kit = await publishedShiftFor('Kit Morgan');
    await askForCoverAsStaffMember(owner, { staffLink: kit.link, shiftId: kit.shift.id, reason: '' });
    page = await openJourneyPage(browser);
    await page.goto(kit.link);
    await expect(page.getByRole('button', { name: /^I can work it/ })).toBeVisible();
    await removeAndSend(kit);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('I can work it says the Shift has been removed', async () => {
    await page.getByRole('button', { name: /^I can work it/ }).press('Enter');
    await expect(page.getByText("That Shift has been removed, so your answer wasn't saved.")).toBeVisible();
  });

  test('keyboard focus is on the greeting', async () => {
    await expect(page.getByRole('heading', { name: 'Hi Kit' })).toBeFocused();
  });

  test('shows the Shift under Removed Shifts', async () => {
    await expect(page.getByRole('list', { name: 'Removed Shifts' }).getByRole('listitem')).toHaveCount(1);
  });
});

test.describe.serial('when the link is replaced before I can work it is pressed', () => {
  test.beforeAll(async ({ browser }) => {
    const ana = await publishedShiftFor('Ana Silva');
    await askForCoverAsStaffMember(owner, { staffLink: ana.link, shiftId: ana.shift.id, reason: '' });
    await openStaffPage(browser, ana.link);
    await expect(page.getByRole('button', { name: /^I can work it/ })).toBeVisible();
    await replaceLink(ana.staffMemberId);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('I can work it says the link no longer works', async () => {
    await page.getByRole('button', { name: /^I can work it/ }).click();
    await expect(page.getByRole('heading', { name: "This link isn't valid" })).toBeVisible();
  });

  test('says to ask for the new one', async () => {
    await expect(page.getByText('Ask your manager for a new link.')).toBeVisible();
  });
});

test.describe.serial('when the link is replaced before Seen all is pressed', () => {
  test.beforeAll(async ({ browser }) => {
    const ben = await publishedShiftFor('Ben Carter');
    await openStaffPage(browser, ben.link);
    await expect(page.getByRole('button', { name: 'Seen all' })).toBeVisible();
    await replaceLink(ben.staffMemberId);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('Seen all says the link no longer works', async () => {
    await page.getByRole('button', { name: 'Seen all' }).click();
    await expect(page.getByRole('heading', { name: "This link isn't valid" })).toBeVisible();
  });
});

test.describe.serial('when Seen all finds no link and the page then fails to load', () => {
  test.beforeAll(async ({ browser }) => {
    const noa = await publishedShiftFor('Noa Berg');
    await openStaffPage(browser, noa.link);
    await expect(page.getByRole('button', { name: 'Seen all' })).toBeVisible();
    await replaceLink(noa.staffMemberId);
    await page.route(/\/api\/staff-links\/[^/]+$/, (route) => route.fulfill({ status: 500, json: {} }));
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('Seen all says something went wrong', async () => {
    await page.getByRole('button', { name: 'Seen all' }).click();
    await expect(page.getByText("We couldn't find what you were looking for.")).toBeVisible();
  });
});

test.describe.serial('when the link is replaced while its page is in the background', () => {
  test.beforeAll(async ({ browser }) => {
    const eve = await publishedShiftFor('Eve Ward');
    await openStaffPage(browser, eve.link);
    await expect(page.getByRole('heading', { name: 'Hi Eve' })).toBeVisible();
    await replaceLink(eve.staffMemberId);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('coming back to it says the link no longer works', async () => {
    await page.evaluate(() => dispatchEvent(new Event('visibilitychange')));
    await expect(page.getByRole('heading', { name: "This link isn't valid" })).toBeVisible();
  });
});

test.describe.serial('when a link never existed', () => {
  test.beforeAll(async ({ browser }) => {
    page = await openJourneyPage(browser, phoneOptions(browser));
  });

  test.afterAll(async () => {
    await page.close();
  });

  test("opening it says the link isn't valid", async () => {
    await page.goto('/s/no-such-link');
    await expect(page.getByRole('heading', { name: "This link isn't valid" })).toBeVisible();
  });

  test('says to ask for a new link', async () => {
    await expect(page.getByText('Ask your manager for a new link.')).toBeVisible();
  });
});

test.describe.serial('when a new link is made in another tab', () => {
  let staffMemberId: string;
  let newLink: string;

  test.beforeAll(async ({ browser }) => {
    staffMemberId = (await addStaffMember(owner, venue.id, { name: 'Dan Price', roleId })).id;
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page.getByRole('button', { name: 'Staff Link for Dan Price' }).click();
    await expect(page.getByRole('textbox', { name: 'Link' })).toHaveValue(/\/s\//);
    await page.keyboard.press('Escape');
    await replaceLink(staffMemberId);
    newLink = await staffLinkOf(owner, { venueId: venue.id, staffMemberId });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('Staff Link shows the link that works now', async () => {
    await page.getByRole('button', { name: 'Staff Link for Dan Price' }).click();
    await expect(page.getByRole('textbox', { name: 'Link' })).toHaveValue(newLink);
  });
});

test.describe.serial('when a new link is made while the Staff Link box is left open', () => {
  let newLink: string;

  test.beforeAll(async ({ browser }) => {
    const { id: staffMemberId } = await addStaffMember(owner, venue.id, { name: 'Jo Park', roleId });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    await page.getByRole('tab', { name: 'Staff' }).click();
    await page.getByRole('button', { name: 'Staff Link for Jo Park' }).click();
    await expect(page.getByRole('textbox', { name: 'Link' })).toHaveValue(/\/s\//);
    await replaceLink(staffMemberId);
    newLink = await staffLinkOf(owner, { venueId: venue.id, staffMemberId });
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('coming back to the tab shows the link that works now', async () => {
    await page.evaluate(() => dispatchEvent(new Event('visibilitychange')));
    await expect(page.getByRole('textbox', { name: 'Link' })).toHaveValue(newLink);
  });
});

for (const { width, options, fieldValues } of [
  { width: 'computer', options: () => ({}), fieldValues: [''] },
  { width: 'phone', options: phoneOptions, fieldValues: [] },
]) {
  test.describe.serial(`when the open box is still asking for the link on a ${width}`, () => {
    let copyBox: Box;
    let regenerateBox: Box;
    let address: string;

    test.beforeAll(async ({ browser }) => {
      const name = `Max ${width}`;
      const { id: staffMemberId } = await addStaffMember(owner, venue.id, { name, roleId });
      page = await openJourneyPage(browser, {
        ...options(browser),
        permissions: ['clipboard-read', 'clipboard-write'],
      });
      await openStaffLinkBox({ name, width });
      await page.evaluate(() => navigator.clipboard.writeText('nothing yet'));
      await page.getByRole('button', { name: 'Copy link' }).focus();
      await waitForAnimations(page.getByRole('dialog'));
      copyBox = await page.getByRole('button', { name: 'Copy link' }).boundingBox();
      regenerateBox = await page.getByRole('button', { name: 'Make a new link' }).boundingBox();
      address = await staffLinkOf(owner, { venueId: venue.id, staffMemberId });
      await page.route(/\/staff-link$/, () => undefined);
    });

    test.afterAll(async () => {
      await page.close();
    });

    test('coming back to the tab marks Copy link unavailable', async () => {
      await page.evaluate(() => dispatchEvent(new Event('visibilitychange')));
      await expect(page.getByRole('button', { name: 'Copy link' })).toHaveAttribute('aria-disabled', 'true');
    });

    test('Copy link stays where it was', async () => {
      expect(await page.getByRole('button', { name: 'Copy link' }).boundingBox()).toEqual(copyBox);
    });

    test('Make a new link stays where it was', async () => {
      expect(await page.getByRole('button', { name: 'Make a new link' }).boundingBox()).toEqual(regenerateBox);
    });

    test('the box says it is getting the link', async () => {
      await expect(page.getByRole('dialog')).toContainText(width === 'phone' ? 'Getting the current link…' : 'Link');
      await expect(
        width === 'phone' ? page.getByRole('dialog') : page.getByPlaceholder('Getting the current link…'),
      ).toBeVisible();
    });

    test('no field holds a value', async () => {
      const fields = await page.getByRole('textbox').all();
      expect(await Promise.all(fields.map((field) => field.inputValue()))).toEqual(fieldValues);
    });

    test('the address is nowhere on the page', async () => {
      expect(await page.content()).not.toContain(address.slice(address.lastIndexOf('/') + 1));
    });

    test('keyboard focus stays on Copy link', async () => {
      await expect(page.getByRole('button', { name: 'Copy link' })).toBeFocused();
    });

    test('Open holds no link', async () => {
      await expect(page.getByRole('link', { name: 'Open' })).not.toHaveAttribute('href');
    });

    test('pressing Copy link copies nothing', async () => {
      await page.getByRole('button', { name: 'Copy link' }).press('Enter');
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('nothing yet');
    });
  });
}

test.describe.serial('when the tab is left and come back to with the new link question open', () => {
  test.beforeAll(async ({ browser }) => {
    await addStaffMember(owner, venue.id, { name: 'Ren Ito', roleId });
    page = await openJourneyPage(browser);
    await openStaffLinkBox({ name: 'Ren Ito', width: 'computer' });
    await page.getByRole('button', { name: 'Make a new link' }).press('Enter');
    await expect(page.getByRole('alertdialog')).toBeVisible();
    await page.route(/\/staff-link$/, () => undefined);
    await page.evaluate(() => dispatchEvent(new Event('visibilitychange')));
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('Cancel puts keyboard focus back on Make a new link', async () => {
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).press('Enter');
    await expect(page.getByRole('button', { name: 'Make a new link' })).toBeFocused();
  });
});

test.describe.serial('when an old answer arrives after a new link was made', () => {
  let newLink: string;
  let letTheOldAnswerGo: () => void;

  test.beforeAll(async ({ browser }) => {
    const { id: staffMemberId } = await addStaffMember(owner, venue.id, { name: 'Bo Reyes', roleId });
    page = await openJourneyPage(browser, { permissions: ['clipboard-read', 'clipboard-write'] });
    await openStaffLinkBox({ name: 'Bo Reyes', width: 'computer' });
    const held = Promise.withResolvers<string>();
    letTheOldAnswerGo = () => held.resolve('go');
    let isAnswered = false;
    await page.route(/\/staff-link$/, async (route) => {
      const response = await route.fetch();
      isAnswered = true;
      await held.promise;
      await route.fulfill({ response });
    });
    await page.evaluate(() => dispatchEvent(new Event('visibilitychange')));
    await expect.poll(() => isAnswered).toBe(true);
    await page.getByRole('button', { name: 'Make a new link' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Make a new link' }).click();
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    newLink = await staffLinkOf(owner, { venueId: venue.id, staffMemberId });
    await expect(page.getByRole('textbox', { name: 'Link' })).toHaveValue(newLink);
  });

  test.afterAll(async () => {
    await page.close();
  });

  test('the box keeps the new link', async () => {
    const answered = page.waitForEvent('requestfinished', (request) => request.url().endsWith('/staff-link'));
    letTheOldAnswerGo();
    await answered;
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 100)));
    await expect(page.getByRole('textbox', { name: 'Link' })).toHaveValue(newLink);
  });

  test('Copy link copies the new link', async () => {
    await page.getByRole('button', { name: 'Copy link' }).click();
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(newLink);
  });
});

async function publishedShiftFor(name: string) {
  const weekStart = addDays(firstWeek, 7 * weeksUsed++);
  const { id: staffMemberId } = await addStaffMember(owner, venue.id, { name, roleId });
  const shift = await addShift(owner, venue, {
    staffMemberId,
    date: addDays(weekStart, 2),
    startTime: '12:00',
    endTime: '17:00',
  });
  await publishWeek(owner, { venueId: venue.id, weekStart });
  await sendUpdates(weekStart);
  const link = await staffLinkOf(owner, { venueId: venue.id, staffMemberId });
  return { staffMemberId, weekStart, shift, link };
}

async function sendUpdates(weekStart: string) {
  const path = await firstDepartmentPath(owner, venue.id);
  expect((await owner.api.post(`${path}/rotas/${weekStart}/send-updates`)).ok()).toBe(true);
}

type RemoveAndSendArguments = Awaited<ReturnType<typeof publishedShiftFor>>;

async function removeAndSend({ shift, weekStart }: RemoveAndSendArguments) {
  await deleteShift(owner, { venueId: venue.id, shift });
  await sendUpdates(weekStart);
}

async function replaceLink(staffMemberId: string) {
  const path = `/api/venues/${venue.id}/staff-members/${staffMemberId}/staff-link/regenerate`;
  expect((await owner.api.post(path)).ok()).toBe(true);
}

type OpenStaffLinkBoxArguments = { name: string; width: string };

async function openStaffLinkBox({ name, width }: OpenStaffLinkBoxArguments) {
  await logIn(page, owner, venueName);
  await page.goto(`/venues/${venue.id}/staff`);
  if (width === 'phone') {
    await page.getByRole('button', { name }).click();
  }
  await page.getByRole('button', { name: `Staff Link for ${name}` }).click();
  await expect(page.getByRole('button', { name: 'Copy link' })).toBeVisible();
}

async function openStaffPage(browser: Browser, link: string) {
  page = await openJourneyPage(browser, phoneOptions(browser));
  await page.goto(link);
}
