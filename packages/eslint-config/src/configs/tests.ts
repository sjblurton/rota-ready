import { defineConfig } from 'eslint/config';
import { builtinRules } from 'eslint/use-at-your-own-risk';

const newDateOfNow = "NewExpression[callee.name='Date'][arguments.length=0]";
const dateNow = "CallExpression[callee.object.name='Date'][callee.property.name='now']";
const insideSignExpiredToken = "FunctionDeclaration[id.name='signExpiredToken'] *";
const insidePauseClockWhereItIs = "FunctionDeclaration[id.name='pauseClockWhereItIs'] *";
const noRealClockInTests = [
  `${newDateOfNow}:not(${insideSignExpiredToken})`,
  `${dateNow}:not(TemplateLiteral > ${dateNow}):not(${insideSignExpiredToken}):not(${insidePauseClockWhereItIs})`,
].map((selector) => ({
  selector,
  message:
    "Tests don't read the real clock. In API tests use the app's clock (DEFAULT_NOW, or app.setClock(...) in beforeEach); in React and shared tests pass the instant in. To wait with a deadline use performance.now(); for a unique value interpolate Date.now() straight into a string.",
}));
const neighbour = '/(preceding|following)-sibling/';
const noNeighbourLookup = [`Literal[value=${neighbour}]`, `TemplateElement[value.raw=${neighbour}]`].map(
  (selector) => ({
    selector,
    message:
      'Find an element by what it is (role, name, text or data-slot), not by the element beside it, which changes when something new is put between them.',
  }),
);
const describes = (callee: string) => `CallExpression:matches(${callee})${whenTitle}`;
const whenTitle = ':matches([arguments.0.value=/^when\\b/i], [arguments.0.quasis.0.value.raw=/^when\\b/i])';
const vitestWhen = describes(
  [
    "[callee.name='describe']",
    "[callee.object.name='describe']",
    "[callee.object.object.name='describe']",
    "[callee.tag.object.name='describe']",
    "[callee.callee.object.name='describe']",
    "[callee.callee.object.object.name='describe']",
  ].join(', '),
);
const playwrightWhen = describes(
  [
    "[callee.object.name='test'][callee.property.name='describe']",
    "[callee.object.object.name='test'][callee.object.property.name='describe']",
    "[callee.object.object.object.name='test'][callee.object.object.property.name='describe']",
  ].join(', '),
);
const noThirdWhen = {
  selector: `${vitestWhen} ${vitestWhen} ${vitestWhen}`,
  message:
    'No `when` inside two others: make this one a sibling and repeat the setup (.claude/skills/scenario-tests/SKILL.md).',
};
const noWhenInPlaywrightWhen = {
  selector: `${playwrightWhen} ${playwrightWhen}`,
  message:
    'Move this `when` out of the one around it: each `when` gets ready on its own data (.claude/skills/scenario-tests/playwright.md, Scenarios).',
};
const testRunnerSetupOnRealTime = ['apps/api/__test__/global-setup.ts'];

const coreRestrictedSyntax = builtinRules.get('no-restricted-syntax');
if (!coreRestrictedSyntax) {
  throw new Error('ESLint no longer exports no-restricted-syntax');
}
export const restrictedSyntaxCopy = { rules: { 'no-restricted-syntax': coreRestrictedSyntax } };
const nestedWhenPlugins = { 'nested-when': restrictedSyntaxCopy };

export const tests = defineConfig([
  {
    files: ['**/*.test.{ts,tsx}', 'apps/*/__test__/**/*.ts', 'apps/*/e2e/**/*.ts'],
    ignores: testRunnerSetupOnRealTime,
    rules: { 'no-restricted-syntax': ['error', ...noRealClockInTests] },
  },
  {
    files: ['apps/web/e2e/**/*.ts'],
    rules: { 'no-restricted-syntax': ['error', ...noRealClockInTests, ...noNeighbourLookup] },
  },
  {
    files: ['**/*.test.{ts,tsx,mjs}'],
    plugins: nestedWhenPlugins,
    rules: { 'nested-when/no-restricted-syntax': ['error', noThirdWhen] },
  },
  {
    files: ['apps/web/e2e/**/*.ts'],
    plugins: nestedWhenPlugins,
    rules: { 'nested-when/no-restricted-syntax': ['error', noWhenInPlaywrightWhen] },
  },
  {
    files: ['apps/web/e2e/**/*.test.ts'],
    plugins: nestedWhenPlugins,
    rules: { 'nested-when/no-restricted-syntax': ['error', noThirdWhen] },
  },
  {
    files: ['**/*.test.{ts,tsx}'],
    rules: { '@typescript-eslint/no-unsafe-assignment': 'off' },
  },
]);
