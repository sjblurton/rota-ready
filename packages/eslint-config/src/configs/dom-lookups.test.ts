import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint, Linter } from 'eslint';
import { beforeEach, describe, expect, it } from 'vitest';
import { rotaReady } from '../rota-ready.ts';

const repositoryRoot = fileURLToPath(new URL('../../../..', import.meta.url));
const webFile = 'apps/web/src/lib/use-focus-on-mount/use-focus-on-mount.ts';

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

describe.each([
  'getElementById',
  'getElementsByClassName',
  'getElementsByTagName',
  'getElementsByName',
  'querySelector',
  'querySelectorAll',
])('when web code calls document.%s', (lookup) => {
  let reports: unknown[];

  beforeEach(async () => {
    reports = await reportsIn({ file: webFile, code: `export const found = document.${lookup}('a');` });
  });

  it('reports it', () => {
    expect(reports).toHaveLength(1);
  });
});

describe('when web code uses another part of document', () => {
  it('reports nothing', async () => {
    const code = 'export const used = [document.activeElement, document.visibilityState, document.title];';
    expect(await reportsIn({ file: webFile, code })).toEqual([]);
  });
});

describe('when web code looks inside one element', () => {
  it('reports nothing', async () => {
    const code = "export const find = (area) => area.querySelector('a');";
    expect(await reportsIn({ file: webFile, code })).toEqual([]);
  });
});

describe.each(['apps/web/src/main.tsx', 'apps/web/src/lib/phone-layout/phone-layout.ts'])(
  'when %s looks something up on the page',
  (file) => {
    it('reports nothing', async () => {
      const code = "export const found = document.getElementById('root');";
      expect(await reportsIn({ file, code })).toEqual([]);
    });
  },
);
