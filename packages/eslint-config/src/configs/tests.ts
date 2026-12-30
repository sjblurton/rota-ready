import { defineConfig } from 'eslint/config';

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
const testRunnerSetupOnRealTime = ['apps/api/__test__/global-setup.ts'];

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
    files: ['**/*.test.{ts,tsx}'],
    rules: { '@typescript-eslint/no-unsafe-assignment': 'off' },
  },
]);
