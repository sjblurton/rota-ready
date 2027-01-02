import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint, Linter } from 'eslint';
import { beforeEach, describe, expect, it } from 'vitest';
import { rotaReady } from '../rota-ready.ts';
import { jsxA11y } from './jsx-a11y.ts';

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

interface ReportedRulesArguments {
  code: string;
  overrides?: Linter.Config[];
}

function reportedRules({ code, overrides = [] }: ReportedRulesArguments) {
  const messages = new Linter().verify(
    code,
    [
      { files: ['**/*.tsx'], languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } } },
      ...jsxA11y,
      ...overrides,
    ],
    'apps/web/snippet.tsx',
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

  describe('when Button is not mapped to a button', () => {
    it('reports nothing, so the mapping is what finds it', () => {
      const overrides = [{ files: ['**/*.tsx'], settings: { 'jsx-a11y-x': { components: { Button: 'Button' } } } }];
      expect(reportedRules({ code, overrides })).toEqual([]);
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
