import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint, Linter } from 'eslint';
import jsxA11yX from 'eslint-plugin-jsx-a11y-x';
import { beforeEach, describe, expect, it } from 'vitest';
import { rotaReady } from '../rota-ready.ts';
import { jsxA11yRules, jsxA11ySettings, shadcnElements } from './jsx-a11y.ts';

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

function reportedRules({ code, settings = jsxA11ySettings }: { code: string; settings?: Linter.Config['settings'] }) {
  const messages = new Linter().verify(
    code,
    [
      {
        files: ['**/*.tsx'],
        plugins: { 'jsx-a11y-x': jsxA11yX },
        languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
        rules: jsxA11yRules,
        settings,
      },
    ],
    'snippet.tsx',
  );
  return messages.map((message) => message.ruleId);
}

describe('when ESLint reads the config for a web component', () => {
  let rules: Record<string, unknown[]>;

  beforeEach(async () => {
    rules = await rulesFor(webComponent);
  });

  it('makes the alt text rule an error', () => {
    expect(rules['jsx-a11y-x/alt-text']?.[0]).toBe(2);
  });

  it('turns on the label rule the preset leaves off, as an error', () => {
    expect(rules['jsx-a11y-x/control-has-associated-label']?.[0]).toBe(2);
  });

  it('keeps the options the preset gives the label rule', () => {
    expect(rules['jsx-a11y-x/control-has-associated-label']?.[1]).toMatchObject({
      ignoreElements: expect.arrayContaining(['input', 'textarea']),
    });
  });

  it('keeps the options the preset gives interactive-supports-focus', () => {
    expect(rules['jsx-a11y-x/interactive-supports-focus']?.[1]).toHaveProperty('tabbable');
  });

  it('keeps the options the preset gives no-noninteractive-element-interactions', () => {
    expect(rules['jsx-a11y-x/no-noninteractive-element-interactions']?.[1]).toHaveProperty('img');
  });
});

describe('when ESLint reads the config for a shadcn file', () => {
  it('has no accessibility rules', async () => {
    expect((await rulesFor(shadcnButton))['jsx-a11y-x/alt-text']).toBeUndefined();
  });
});

describe('when ESLint reads the config for the API', () => {
  it('has no accessibility rules', async () => {
    expect((await rulesFor('apps/api/src/index.ts'))['jsx-a11y-x/alt-text']).toBeUndefined();
  });
});

describe('when an image has no alt text', () => {
  it('reports it', () => {
    expect(reportedRules({ code: 'const a = <img src="a.png" />;' })).toContain('jsx-a11y-x/alt-text');
  });
});

describe('when a plain div has a click handler', () => {
  it('reports it', () => {
    expect(reportedRules({ code: 'const a = <div onClick={go}>Go</div>;' })).toContain(
      'jsx-a11y-x/click-events-have-key-events',
    );
  });
});

describe('when our Button has no text', () => {
  const code = 'const a = <Button onClick={go} />;';

  it('reports it', () => {
    expect(reportedRules({ code })).toContain('jsx-a11y-x/control-has-associated-label');
  });

  describe('when Button is left out of the mapping', () => {
    it('reports nothing, so the mapping is what finds it', () => {
      const withoutButton = Object.fromEntries(Object.entries(shadcnElements).filter(([name]) => name !== 'Button'));
      const settings = { 'jsx-a11y-x': { components: withoutButton } };
      expect(reportedRules({ code, settings })).toEqual([]);
    });
  });
});

describe('when our Label is empty', () => {
  it('reports it', () => {
    expect(reportedRules({ code: 'const a = <Label />;' })).toContain('jsx-a11y-x/label-has-associated-control');
  });
});

describe('when our Button has text', () => {
  it('reports nothing', () => {
    expect(reportedRules({ code: 'const a = <Button>Save</Button>;' })).toEqual([]);
  });
});

describe('when an Input in a Field is named by a FieldLabel with htmlFor', () => {
  const code =
    'const a = <Field><FieldLabel htmlFor={`${id}-url`}>Link</FieldLabel><Input id={`${id}-url`} readOnly /></Field>;';

  it('reports nothing', () => {
    expect(reportedRules({ code })).toEqual([]);
  });
});
