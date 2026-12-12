import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { beforeEach, describe, expect, it } from 'vitest';
import { rotaReady } from '../rota-ready.ts';
import { filesLetOffNoHooksInTsx, filesLetOffOneComponentPerFile } from './files-let-off.ts';

const repoRoot = fileURLToPath(new URL('../../../..', import.meta.url));

describe.each([
  ['code-style/one-component-per-file', filesLetOffOneComponentPerFile, 28],
  ['code-style/no-hooks-in-tsx', filesLetOffNoHooksInTsx, 12],
])('the files let off %s', (rule, filesLetOff, filesLetOffWhenTheListsMoved) => {
  it('are no more than when the lists moved into this package, so the list never gets longer', () => {
    expect(filesLetOff.length).toBeLessThanOrEqual(filesLetOffWhenTheListsMoved);
  });

  describe('when each one is linted with the rule on', () => {
    let filesStillBreakingTheRule: string[];

    beforeEach(async () => {
      const eslint = new ESLint({
        cwd: repoRoot,
        overrideConfigFile: true,
        baseConfig: rotaReady({ root: repoRoot }),
        overrideConfig: [
          { ...tseslint.configs.disableTypeChecked, files: filesLetOff },
          { files: filesLetOff, rules: { [rule]: 'error' } },
        ],
        ruleFilter: ({ ruleId }) => ruleId === rule,
      });
      const results = await eslint.lintFiles(filesLetOff);
      filesStillBreakingTheRule = results
        .filter(({ messages }) => messages.some(({ ruleId }) => ruleId === rule))
        .map(({ filePath }) => filePath.slice(repoRoot.length))
        .toSorted();
    }, 60_000);

    it('finds each one still breaking it, so a file leaves the list once it is fixed', () => {
      expect(filesStillBreakingTheRule).toEqual(filesLetOff.toSorted());
    });
  });
});
