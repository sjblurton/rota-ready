import { fileURLToPath } from 'node:url';
import { ESLint, type Linter } from 'eslint';
import { beforeEach, describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../../../..', import.meta.url));
const CODE_WITH_TRY = `export async function save(write: () => Promise<void>) {
  try {
    await write();
  } catch {
    return false;
  }
  return true;
}
`;

describe('the code-style/no-try-in-services lint rule', () => {
  let messages: Linter.LintMessage[];

  async function lint(filePath: string) {
    const results = await new ESLint({ cwd: repoRoot }).lintText(CODE_WITH_TRY, { filePath });
    return results.flatMap(({ messages: fileMessages }) => fileMessages);
  }

  describe('when a service file has a try statement', () => {
    beforeEach(async () => {
      messages = await lint('apps/api/src/features/roles/add-role/add-role-service.ts');
    });

    it('reports it as an error that names the lock, check, write order', () => {
      expect(messages).toEqual([
        expect.objectContaining({
          ruleId: 'code-style/no-try-in-services',
          severity: 2,
          line: 2,
          message:
            "Services don't catch: lock, check, then write, and let outside calls report their own failure (ADR-0010).",
        }),
      ]);
    });
  });

  describe.each([
    ['a controller', 'apps/api/src/features/rota/ask-controller.ts'],
    ['a lib file', 'apps/api/src/lib/auth.ts'],
  ])('when %s has a try statement', (_kind, filePath) => {
    beforeEach(async () => {
      messages = await lint(filePath);
    });

    it('reports nothing', () => {
      expect(messages).toEqual([]);
    });
  });
});
