import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Linter, RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { beforeEach, describe, expect, it } from 'vitest';
import { noActionInTest, SHARED_ACTION_HELPERS } from './no-action-in-test.ts';

const inATest = (body: string) => `test('shows it', async ({ page }) => {\n  ${body}\n});\n`;
const action = { messageId: 'action' };

new RuleTester({ languageOptions: { parser: tseslint.parser } }).run('no-action-in-test', noActionInTest, {
  valid: [
    { name: 'a test that only checks', code: inATest('await expect(page.getByRole("table")).toBeVisible();') },
    {
      name: 'a test that takes a screenshot and reads values',
      code: inATest('await screenshotCloseUp(page, {});\n  await page.evaluate(() => 1);\n  await row.boundingBox();'),
    },
    {
      name: 'actions in the hooks of a when block',
      code: "test.describe('when the Shift is open', () => {\n  test.beforeAll(async () => {\n    await page.goto('/');\n    await shift.click();\n  });\n  test.afterAll(async () => {\n    await page.unroute('**/shifts');\n  });\n});\n",
    },
    {
      name: "a file's own helper that only finds things",
      code: `function row() {\n  return page.getByRole('row');\n}\n${inATest('await expect(row()).toBeVisible();')}`,
    },
    {
      name: "a file's own helper that shares a shared helper's name and only checks",
      code: `async function openWeek() {\n  await expect(grid).toBeVisible();\n}\n${inATest('await openWeek();')}`,
    },
  ],
  invalid: [
    ...[
      'await shift.click();',
      'await name.fill("Sam");',
      'await page.keyboard.press("Escape");',
      'await page.mouse.down();',
      'await day.selectOption("2026-01-07");',
      'await page.goto("/");',
      'await page.reload();',
      'await page.route("**/shifts", abort);',
      'await page.unroute("**/shifts");',
      'await pickTime(dialog, "Start", "09:00");',
    ].map((body) => ({ name: body, code: inATest(body), errors: [action] })),
    {
      name: 'an action inside a callback in the test',
      code: inATest('await Promise.all([page.waitForResponse(url), save.click()]);'),
      errors: [action],
    },
    {
      name: 'an action in test.only',
      code: inATest('await shift.click();').replace('test(', 'test.only('),
      errors: [action],
    },
    {
      name: "a file's own helper that acts",
      code: `async function openStaff() {\n  await page.goto('/staff');\n}\n${inATest('await openStaff();')}`,
      errors: [{ ...action, line: 5 }],
    },
    {
      name: "a file's own helper that acts through another one, declared later",
      code: `${inATest('await addSam();')}const addSam = async () => fillForm();\nasync function fillForm() {\n  await name.fill('Sam');\n}\n`,
      errors: [{ ...action, line: 2 }],
    },
  ],
});

const journeys = fileURLToPath(new URL('../../../../apps/web/e2e', import.meta.url));
const helperModules = readdirSync(journeys, { recursive: true, encoding: 'utf8' }).filter(
  (file) => file.endsWith('.ts') && !/\.(e2e|screens|shots|test)\.ts$/.test(file),
);

function actingExportsOf(file: string) {
  const source = readFileSync(`${journeys}/${file}`, 'utf8');
  const exported = [...source.matchAll(/^export (?:async )?function (\w+)/gm)].map(([, name = '']) => name);
  return exported.filter((name) => {
    const messages = new Linter().verify(`${source}\ntest('t', async () => {\n  await ${name}();\n});\n`, {
      languageOptions: { parser: tseslint.parser },
      plugins: { local: { rules: { 'no-action-in-test': noActionInTest } } },
      rules: { 'local/no-action-in-test': 'error' },
    });
    return messages.some((message) => message.ruleId);
  });
}

describe("when the journeys' shared helpers are read", () => {
  let unlisted: string[];

  beforeEach(() => {
    unlisted = helperModules.flatMap(actingExportsOf).filter((name) => !SHARED_ACTION_HELPERS.has(name));
  });

  it('lists every exported one that acts', () => {
    expect(unlisted).toEqual([]);
  });
});
