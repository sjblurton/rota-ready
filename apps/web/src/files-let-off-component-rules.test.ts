import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { beforeEach, describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url));
const eslintConfig = new URL('../../../eslint.config.js', import.meta.url).href;

describe('the files let off a component rule', () => {
  let filesLetOff: string[];
  let filesStillBreakingTheRule: string[];

  describe.each([
    ['code-style/one-component-per-file', 'filesLetOffOneComponentPerFile'],
    ['code-style/no-hooks-in-tsx', 'filesLetOffNoHooksInTsx'],
  ])('when each file let off %s is linted with it on', (rule, listName) => {
    beforeEach(async () => {
      const config = await import(eslintConfig);
      filesLetOff = config[listName];
      const eslint = new ESLint({
        cwd: repoRoot,
        overrideConfig: { files: filesLetOff, rules: { [rule]: 'error' } },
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
