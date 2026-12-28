import { RuleTester } from 'eslint';
import tseslint from 'typescript-eslint';
import { noWeekLinkClick } from './no-week-link-click.ts';

const weekLinkClick = { messageId: 'weekLinkClick' };
const inAHook = (body: string) => `test.beforeAll(async () => {\n  ${body}\n});\n`;
const nextWeek = "page.getByRole('link', { name: 'Next Week' })";

new RuleTester({
  languageOptions: { parser: tseslint.parser },
}).run('no-week-link-click', noWeekLinkClick, {
  valid: [
    { name: 'the shared helper', code: inAHook("await goToWeek(page, { link: 'Next Week', weekStart });") },
    {
      name: 'the helper that does not wait',
      code: inAHook("await clickWeekLinkWithoutWaiting(page, { link: 'Next Week' });"),
    },
    { name: 'a check on a Week link', code: inAHook(`await expect(${nextWeek}).toBeFocused();`) },
    { name: 'the box of a Week link', code: inAHook(`await ${nextWeek}.boundingBox();`) },
    { name: 'another link', code: inAHook("await page.getByRole('link', { name: 'Help' }).click();") },
    {
      name: 'the heading link back to this Week',
      code: inAHook("await page.getByRole('link', { name: /Go to this Week$/ }).click();"),
    },
    { name: 'a button called Today', code: inAHook("await page.getByRole('button', { name: /Today/ }).click();") },
    { name: 'a key that does not follow a link', code: inAHook(`await ${nextWeek}.press('Tab');`) },
    {
      name: 'a helper that returns a call to itself',
      code: 'function row(n) {\n  return row(n - 1).first();\n}\nrow(2).click();',
    },
    {
      name: 'two helpers that call each other',
      code: 'const odd = () => even();\nconst even = () => odd();\nodd().click();',
    },
    { name: 'a locator that names itself', code: 'const row = row.first();\nrow.click();' },
    { name: 'a link name that names itself', code: "const name = name;\npage.getByRole('link', { name }).click();" },
    { name: 'a method every object has', code: inAHook("body.toString('utf8');") },
    { name: 'another event', code: inAHook(`await ${nextWeek}.dispatchEvent('focus');`) },
  ],
  invalid: [
    ...[
      `await ${nextWeek}.click();`,
      "await page.getByRole('link', { name: 'Previous Week' }).tap();",
      "await page.getByRole('link', { name: 'Today' }).dblclick();",
      `await ${nextWeek}.press('Enter');`,
      `await ${nextWeek}.dispatchEvent('click');`,
      "await page.getByRole('link', { name: /Next Week/ }).click();",
      "await page.getByRole('banner').getByRole('link', { name: 'Next Week' }).first().click();",
    ].map((body) => ({ code: inAHook(body), errors: [weekLinkClick] })),
    {
      name: 'a link kept in a variable',
      code: inAHook(`const next = ${nextWeek};\n  await next.click();`),
      errors: [weekLinkClick],
    },
    {
      name: "a link from the file's own function",
      code: `function next() {\n  return ${nextWeek};\n}\n${inAHook('await next().click();')}`,
      errors: [weekLinkClick],
    },
    {
      name: 'a link from a short arrow function',
      code: `const next = () => ${nextWeek};\n${inAHook('await next().click();')}`,
      errors: [weekLinkClick],
    },
    {
      name: 'a name chosen between the two arrows',
      code: inAHook(
        "const link = ahead ? 'Next Week' : 'Previous Week';\n  await page.getByRole('link', { name: link }).click();",
      ),
      errors: [weekLinkClick],
    },
  ],
});
