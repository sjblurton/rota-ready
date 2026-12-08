import { fileURLToPath } from 'node:url';
import { ESLint, type Linter } from 'eslint';
import { beforeEach, describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../../../..', import.meta.url));
const PRIVATE_CHILD = '#src/features/rota/rota-service/week-plan.js';
const CODE_IMPORTING_A_PRIVATE_CHILD = `import { planWeek } from '${PRIVATE_CHILD}';

export const plans = [planWeek];
`;

describe('the code-style/private-children lint rule in the API', () => {
  let messages: Linter.LintMessage[];

  async function lint(filePath: string) {
    const results = await new ESLint({ cwd: repoRoot }).lintText(CODE_IMPORTING_A_PRIVATE_CHILD, { filePath });
    return results.flatMap(({ messages: fileMessages }) => fileMessages);
  }

  describe.each([
    ['another file in the feature', 'apps/api/src/features/rota/rota-router.ts'],
    ['another feature', 'apps/api/src/features/shifts/shift-service.ts'],
    ['a test outside the folder', 'apps/api/test/seed.ts'],
  ])('when %s imports a private child through #src/', (_importer, filePath) => {
    beforeEach(async () => {
      messages = await lint(filePath);
    });

    it('reports it as an error that names the owner', () => {
      expect(messages).toEqual([
        expect.objectContaining({
          ruleId: 'code-style/private-children',
          severity: 2,
          line: 1,
          message: `'${PRIVATE_CHILD}' is private to rota-service. Only rota-service and the files in rota-service/ can import it (ADR-0017).`,
        }),
      ]);
    });
  });

  describe.each([
    ['the owner', 'apps/api/src/features/rota/rota-service.ts'],
    ['a sibling in the folder', 'apps/api/src/features/rota/rota-service/publish-plan.ts'],
  ])('when %s imports it', (_importer, filePath) => {
    beforeEach(async () => {
      messages = await lint(filePath);
    });

    it('reports nothing', () => {
      expect(messages).toEqual([]);
    });
  });
});
