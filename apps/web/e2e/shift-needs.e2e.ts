import { expect, test, type Page } from '@playwright/test';
import { plan } from '@rota-ready/shared';
import {
  expectFullyShown,
  openJourneyPage,
  openSection,
  screenshotCloseUp,
  screenshotStep,
  pickTime,
  expectTime,
} from './journey-page';
import {
  addDepartment,
  addRole,
  addRoleToDepartment,
  createVenue,
  logIn,
  putVenueOnPlan,
  signUpOwner,
  type Owner,
} from './seed';
import { openSettings } from './open-settings';

const venueName = 'The Rose & Crown';

test.describe.serial('Shift Needs on the usual week', () => {
  let page: Page;
  let owner: Owner;
  let venueId: string;
  let department = 'Bar';

  function day(name: string) {
    return page.getByRole('tabpanel', { name: department }).getByRole('listitem', { name, exact: true });
  }

  function shiftNeedsOf(dayName: string) {
    return day(dayName).getByRole('region', { name: 'Shift Needs' }).getByRole('listitem');
  }

  function dialog() {
    return page.getByRole('dialog');
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    owner = await signUpOwner(baseURL);
    const venue = await createVenue(owner, { name: venueName, timeZone: 'Europe/London' });
    venueId = venue.id;
    await addDepartment(owner, venue.id, { name: 'Kitchen', currentDepartmentName: 'Bar' });
    await addRole(owner, { venueId: venue.id, name: 'Bar staff' });
    await addRole(owner, { venueId: venue.id, name: 'Glass collector' });
    await addRoleToDepartment(owner, { venueId: venue.id, name: 'Chef', departmentName: 'Kitchen' });
    page = await openJourneyPage(browser);
    await logIn(page, owner, venueName);
    await openSettings(page);
  });

  test.afterEach(async ({ browserName }, testInfo) => {
    await screenshotStep(page, { browserName, testInfo });
  });

  test.afterAll(async () => {
    await page.close();
    await owner.api.dispose();
  });

  test('shows no Shift Needs in A usual week on Free', async () => {
    await page.getByRole('tab', { name: 'Settings' }).click();
    await expect(day('Friday')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Shift Needs' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Add a Shift Need on / })).toHaveCount(0);
  });

  test("leaves Shift Needs out of a day's edit dialog on Free", async () => {
    await page.getByRole('button', { name: "Edit Friday's Opening Hours", exact: true }).click();
    await expect(dialog().getByRole('heading', { name: "Friday's Opening Hours", exact: true })).toBeVisible();
    await expect(dialog().getByRole('group', { name: 'Shift Needs' })).toHaveCount(0);
    await expect(dialog()).toContainText('Gives the days you tick these opening periods, in place of their own.');
    await dialog().getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog()).toHaveCount(0);
  });

  test('shows an add button and no Shift Needs under each day of the usual week on Preview', async () => {
    await putVenueOnPlan(venueId, plan.preview);
    await page.reload();
    await expect(
      page.getByRole('tabpanel', { name: department }).getByRole('button', { name: /^Add a Shift Need on / }),
    ).toHaveCount(7);
    await expect(shiftNeedsOf('Friday')).toHaveCount(0);
  });

  test("offers only the Bar's Roles for a Bar Shift Need, counting anyone who covers the Role", async () => {
    await page.getByRole('button', { name: 'Add a Shift Need on Friday' }).click();
    await expect(dialog().getByLabel('Role').getByRole('option')).toHaveText(['Bar staff', 'Glass collector']);
    await expect(dialog().getByLabel('Role')).toHaveAccessibleDescription(
      'Anyone who can work this Role counts, including people who cover it.',
    );
  });

  test('closes with ✕ on a computer, adding nothing', async () => {
    await dialog().getByRole('button', { name: 'Close', exact: true }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(shiftNeedsOf('Friday')).toHaveCount(0);
  });

  test('asks for a start time and a whole number of people', async () => {
    await page.getByRole('button', { name: 'Add a Shift Need on Friday' }).click();
    await dialog().getByLabel('How many people').fill('0');
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toContainText('This field is required.');
    await expect(dialog()).toContainText('Enter a whole number of people from 1 to 20.');
  });

  test('adds a Bar staff Shift Need from 18:00 until close for 2 people', async ({ browserName }, testInfo) => {
    await pickTime(dialog(), 'Start', '18:00');
    await dialog().getByRole('checkbox', { name: 'Until close' }).click();
    await expect(dialog().getByLabel('End hour')).toHaveCount(0);
    await dialog().getByLabel('How many people').fill('2');
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(shiftNeedsOf('Friday')).toHaveText(['Bar staff18:00–close×2']);
    await screenshotCloseUp(day('Friday'), { name: 'friday', browserName, testInfo });
  });

  test('adds a Glass collector from 20:00 to 01:00 the next day, listed after the earlier start', async () => {
    await page.getByRole('button', { name: 'Add a Shift Need on Friday' }).click();
    await dialog().getByLabel('Role').selectOption('Glass collector');
    await pickTime(dialog(), 'Start', '20:00');
    await pickTime(dialog(), 'End', '01:00');
    await expect(dialog()).toContainText('next day');
    await expect(dialog()).toContainText('Shift length: 5h');
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(shiftNeedsOf('Friday')).toHaveText(['Bar staff18:00–close×2', 'Glass collector20:00–01:00×1']);
  });

  test('changes the Bar staff Shift Need to 3 people from its card', async () => {
    await page.getByRole('button', { name: 'Edit Shift Need: Bar staff, 18:00–close, 2 people' }).click();
    await expect(dialog().getByRole('checkbox', { name: 'Until close' })).toBeChecked();
    await dialog().getByLabel('How many people').fill('3');
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(shiftNeedsOf('Friday').first()).toHaveText('Bar staff18:00–close×3');
  });

  test('removes the Glass collector Shift Need', async ({ browserName }, testInfo) => {
    await page.getByRole('button', { name: 'Edit Shift Need: Glass collector, 20:00–01:00, 1 person' }).click();
    await screenshotCloseUp(dialog(), { name: 'edit-shift-need', browserName, testInfo });
    await dialog().getByRole('button', { name: 'Remove' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(shiftNeedsOf('Friday')).toHaveText(['Bar staff18:00–close×3']);
  });

  test('adds a Glass collector from opening until close, listed before the later start', async () => {
    await page.getByRole('button', { name: 'Add a Shift Need on Friday' }).click();
    await dialog().getByLabel('Role').selectOption('Glass collector');
    await dialog().getByRole('checkbox', { name: 'From opening' }).click();
    await expect(dialog().getByLabel('Start')).toHaveCount(0);
    await dialog().getByRole('checkbox', { name: 'Until close' }).click();
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(shiftNeedsOf('Friday')).toHaveText(['Glass collectoropen–close×1', 'Bar staff18:00–close×3']);
  });

  test('changes the Glass collector to end at 18:00, keeping From opening', async () => {
    await page.getByRole('button', { name: 'Edit Shift Need: Glass collector, open–close, 1 person' }).click();
    await expect(dialog().getByRole('checkbox', { name: 'From opening' })).toBeChecked();
    await dialog().getByRole('checkbox', { name: 'Until close' }).click();
    await pickTime(dialog(), 'End', '18:00');
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(shiftNeedsOf('Friday').first()).toHaveText('Glass collectoropen–18:00×1');
  });

  test('keeps the Shift Needs after a reload', async () => {
    await page.reload();
    await expect(shiftNeedsOf('Friday')).toHaveText(['Glass collectoropen–18:00×1', 'Bar staff18:00–close×3']);
  });

  test("lists Friday's Shift Needs in Friday's edit dialog as one line each, the From opening one first", async ({
    browserName,
  }, testInfo) => {
    await page.getByRole('button', { name: "Edit Friday's Opening Hours and Shift Needs" }).click();
    await expect(dialog().getByRole('button', { name: /^Shift Need \d/ })).toHaveText([
      'Glass collectoropen–18:00×1',
      'Bar staff18:00–close×3',
    ]);
    await expect(
      dialog().getByRole('button', { name: 'Shift Need 1: Glass collector, open–18:00, 1 person' }),
    ).toHaveAttribute('aria-expanded', 'false');
    await expect(dialog().getByRole('group', { name: /^Shift Need \d/ })).toHaveCount(0);
    await screenshotCloseUp(dialog().getByRole('group', { name: 'Shift Needs' }), {
      name: 'collapsed',
      browserName,
      testInfo,
    });
  });

  test("opens each of Friday's Shift Needs to show its fields", async () => {
    await dialog().getByRole('button', { name: 'Shift Need 1: Glass collector, open–18:00, 1 person' }).click();
    await dialog().getByRole('button', { name: 'Shift Need 2: Bar staff, 18:00–close, 3 people' }).click();
    const glassCollector = dialog().getByRole('group', { name: 'Shift Need 1' });
    await expectFullyShown(glassCollector.getByLabel('Role'));
    await expectFullyShown(dialog().getByRole('button', { name: 'Remove Shift Need 2' }));
    await expect(glassCollector.getByLabel('Role').locator('option:checked')).toHaveText('Glass collector');
    await expect(glassCollector.getByRole('checkbox', { name: 'From opening' })).toBeChecked();
    await expect(glassCollector.getByLabel('Start hour')).toHaveCount(0);
    await expectTime(glassCollector, 'End', '18:00');
    const bar = dialog().getByRole('group', { name: 'Shift Need 2' });
    await expect(bar.getByLabel('Role').locator('option:checked')).toHaveText('Bar staff');
    await expect(bar.getByRole('checkbox', { name: 'Until close' })).toBeChecked();
    await expect(bar.getByLabel('How many people')).toHaveValue('3');
    await expect(bar.getByLabel('Role')).toHaveAccessibleDescription(
      'Anyone who can work this Role counts, including people who cover it.',
    );
  });

  test('closes a Shift Need back to its line, which follows its changes', async () => {
    await dialog().getByRole('group', { name: 'Shift Need 2' }).getByLabel('How many people').fill('4');
    await dialog().getByRole('button', { name: 'Shift Need 2: Bar staff, 18:00–close, 4 people' }).click();
    await expect(dialog().getByRole('group', { name: 'Shift Need 2' })).toHaveCount(0);
    await dialog().getByRole('button', { name: 'Shift Need 2: Bar staff, 18:00–close, 4 people' }).click();
    await dialog().getByRole('group', { name: 'Shift Need 2' }).getByLabel('How many people').fill('3');
    await dialog().getByRole('button', { name: 'Shift Need 2: Bar staff, 18:00–close, 3 people' }).click();
    await dialog().getByRole('button', { name: 'Shift Need 1: Glass collector, open–18:00, 1 person' }).click();
    await expect(dialog().getByRole('group', { name: /^Shift Need \d/ })).toHaveCount(0);
  });

  test('opens a Shift Need added in the dialog', async () => {
    await dialog().getByRole('button', { name: 'Add Shift Need' }).click();
    await expect(dialog().getByRole('button', { name: 'Shift Need 3: Bar staff, …–…, 1 person' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    await expect(dialog().getByRole('group', { name: 'Shift Need 3' }).getByLabel('Start hour')).toBeVisible();
  });

  test('opens a closed Shift Need to ask for its start time on Save', async ({ browserName }, testInfo) => {
    await dialog().getByRole('button', { name: 'Shift Need 3: Bar staff, …–…, 1 person' }).click();
    await expect(dialog().getByRole('group', { name: 'Shift Need 3' })).toHaveCount(0);
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog().getByRole('group', { name: 'Shift Need 3' })).toContainText('This field is required.');
    await expect(dialog().getByRole('group', { name: /^Shift Need \d/ })).toHaveCount(1);
    await screenshotCloseUp(dialog().getByRole('group', { name: 'Shift Needs' }), {
      name: 'error-opened',
      browserName,
      testInfo,
    });
  });

  test('adds a Glass collector from 19:00 to 23:00 and copies Friday, From opening included, to Saturday', async ({
    browserName,
  }, testInfo) => {
    const glassCollector = dialog().getByRole('group', { name: 'Shift Need 3' });
    await glassCollector.getByLabel('Role').selectOption('Glass collector');
    await pickTime(glassCollector, 'Start', '19:00');
    await pickTime(glassCollector, 'End', '23:00');
    await expect(
      dialog().getByRole('button', { name: 'Shift Need 3: Glass collector, 19:00–23:00, 1 person' }),
    ).toBeVisible();
    await dialog().getByRole('checkbox', { name: 'Saturday' }).click();
    await screenshotCloseUp(dialog(), { name: 'day-dialog', browserName, testInfo });
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(shiftNeedsOf('Friday')).toHaveText([
      'Glass collectoropen–18:00×1',
      'Bar staff18:00–close×3',
      'Glass collector19:00–23:00×1',
    ]);
    await expect(shiftNeedsOf('Saturday')).toHaveText([
      'Glass collectoropen–18:00×1',
      'Bar staff18:00–close×3',
      'Glass collector19:00–23:00×1',
    ]);
    await screenshotCloseUp(day('Saturday'), { name: 'saturday', browserName, testInfo });
  });

  test("removes Saturday's Glass collector in Saturday's edit dialog, leaving Friday's", async () => {
    await page.getByRole('button', { name: "Edit Saturday's Opening Hours and Shift Needs" }).click();
    await openSection(
      dialog().getByRole('button', { name: 'Shift Need 3: Glass collector, 19:00–23:00, 1 person' }),
      dialog(),
    );
    await dialog().getByRole('button', { name: 'Remove Shift Need 3' }).click();
    await dialog().getByRole('button', { name: 'Save' }).click();
    await expect(dialog()).toHaveCount(0);
    await expect(shiftNeedsOf('Saturday')).toHaveText(['Glass collectoropen–18:00×1', 'Bar staff18:00–close×3']);
    await expect(shiftNeedsOf('Friday')).toHaveText([
      'Glass collectoropen–18:00×1',
      'Bar staff18:00–close×3',
      'Glass collector19:00–23:00×1',
    ]);
  });

  test("keeps the Bar's Shift Needs off the Kitchen's tab, which offers only the Kitchen's Roles", async () => {
    department = 'Kitchen';
    await page.getByRole('tab', { name: department }).click();
    await expect(shiftNeedsOf('Friday')).toHaveCount(0);
    await page.getByRole('button', { name: 'Add a Shift Need on Friday' }).click();
    await expect(dialog().getByLabel('Role').getByRole('option')).toHaveText(['Chef']);
    await dialog().getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog()).toHaveCount(0);
  });
});
