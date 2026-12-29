import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint, Linter } from 'eslint';
import { beforeEach, describe, expect, it } from 'vitest';
import { rotaReady } from '../rota-ready.ts';

const repositoryRoot = fileURLToPath(new URL('../../../..', import.meta.url));

async function reportsIn({ file, code }: { file: string; code: string }) {
  const eslint = new ESLint({
    cwd: repositoryRoot,
    overrideConfigFile: true,
    baseConfig: rotaReady({ root: repositoryRoot }),
  });
  const config = await eslint.calculateConfigForFile(path.join(repositoryRoot, file));
  const rule = config?.rules?.['no-restricted-properties'];
  return new Linter().verify(code, { rules: rule ? { 'no-restricted-properties': rule } : {} });
}

describe.each(['apps/web/e2e/phone-rota/screen-sizes.e2e.ts', 'apps/web/e2e/key-screens.screens.ts'])(
  'when %s resizes the window itself',
  (file) => {
    let reports: unknown[];

    beforeEach(async () => {
      reports = await reportsIn({ file, code: 'export const resize = (other) => other.setViewportSize({});' });
    });

    it('reports it', () => {
      expect(reports).toHaveLength(1);
    });
  },
);

describe('when the shared resize helper resizes the window', () => {
  it('reports nothing', async () => {
    const code = 'export const resize = (page) => page.setViewportSize({});';
    expect(await reportsIn({ file: 'apps/web/e2e/resize-window.ts', code })).toEqual([]);
  });
});

async function weekLinkRuleFor(file: string) {
  const eslint = new ESLint({
    cwd: repositoryRoot,
    overrideConfigFile: true,
    baseConfig: rotaReady({ root: repositoryRoot }),
  });
  const config = await eslint.calculateConfigForFile(path.join(repositoryRoot, file));
  return config?.rules?.['code-style/no-week-link-click'];
}

describe.each(['apps/web/e2e/compare.e2e.ts', 'apps/web/e2e/help/copy-last-week.screens.ts'])(
  'when %s is linted',
  (file) => {
    let rule: unknown;

    beforeEach(async () => {
      rule = await weekLinkRuleFor(file);
    });

    it('checks for a Week link clicked directly', () => {
      expect(rule).toEqual([2]);
    });
  },
);
