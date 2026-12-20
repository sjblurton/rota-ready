import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint, Linter } from 'eslint';
import jsxA11yX from 'eslint-plugin-jsx-a11y-x';
import { describe, expect, it } from 'vitest';
import { rotaReady } from '../rota-ready.ts';
import { shadcnElements } from './jsx-a11y.ts';

const repositoryRoot = fileURLToPath(new URL('../../../..', import.meta.url));
const webComponent = 'apps/web/src/features/special-days/components/note-dialog/note-dialog.tsx';
const shadcnButton = 'apps/web/src/shadcn/components/ui/button.tsx';

async function rulesFor(file: string) {
  const eslint = new ESLint({
    cwd: repositoryRoot,
    overrideConfigFile: true,
    baseConfig: rotaReady({ root: repositoryRoot }),
  });
  const config = await eslint.calculateConfigForFile(path.join(repositoryRoot, file));
  return config?.rules ?? {};
}

function reportedRules(code: string) {
  const linter = new Linter();
  const messages = linter.verify(
    code,
    [
      {
        files: ['**/*.tsx'],
        plugins: { 'jsx-a11y-x': jsxA11yX },
        languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
        rules: Object.fromEntries(Object.keys(jsxA11yX.configs.strict.rules).map((rule) => [rule, 'error'])),
        settings: { 'jsx-a11y-x': { components: shadcnElements } },
      },
    ],
    'snippet.tsx',
  );
  return messages.map((message) => message.ruleId);
}

describe('the accessibility rules', () => {
  it('are errors for a web component', async () => {
    expect((await rulesFor(webComponent))['jsx-a11y-x/alt-text']?.[0]).toBe(2);
  });

  it('are off for the shadcn components', async () => {
    expect((await rulesFor(shadcnButton))['jsx-a11y-x/alt-text']).toBeUndefined();
  });

  it('are off for the API', async () => {
    expect((await rulesFor('apps/api/src/index.ts'))['jsx-a11y-x/alt-text']).toBeUndefined();
  });

  it('report an image with no alt text', () => {
    expect(reportedRules('const a = <img src="a.png" />;')).toContain('jsx-a11y-x/alt-text');
  });

  it('report a click handler on a plain div', () => {
    expect(reportedRules('const a = <div onClick={go}>Go</div>;')).toContain('jsx-a11y-x/click-events-have-key-events');
  });

  it('report a Button with no text', () => {
    expect(reportedRules('const a = <Button onClick={go} />;')).toContain('jsx-a11y-x/control-has-associated-label');
  });

  it('report a mistake made with our Label', () => {
    expect(reportedRules('const a = <Label />;')).toContain('jsx-a11y-x/label-has-associated-control');
  });

  it('report nothing on a labelled Button', () => {
    expect(reportedRules('const a = <Button>Save</Button>;')).toEqual([]);
  });
});
