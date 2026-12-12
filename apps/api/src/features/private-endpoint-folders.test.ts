import { fileURLToPath } from 'node:url';
import { ESLint, type Linter } from 'eslint';
import { beforeEach, describe, expect, it } from 'vitest';

const repoRoot = fileURLToPath(new URL('../../../..', import.meta.url));
const rota = 'apps/api/src/features/rota';
const ENDPOINT_FILE = '#src/features/rota/publish-rota/publish-rota-service.js';

function importing(source: string) {
  return `import { publish } from '${source}';

export const publishers = [publish];
`;
}

describe('the code-style/private-children lint rule in the API', () => {
  let messages: Linter.LintMessage[];

  async function lint(code: string, filePath: string) {
    const results = await new ESLint({ cwd: repoRoot }).lintText(code, { filePath });
    return results.flatMap(({ messages: fileMessages }) => fileMessages);
  }

  describe.each([
    ['another endpoint of the feature', `${rota}/add-shift/add-shift-service.ts`],
    ['a shared file at the feature root', `${rota}/rota-week.ts`],
    ['a test at the feature root', `${rota}/rota-week-rules.test.ts`],
    ["another feature's router", 'apps/api/src/features/staff-links/staff-link-router.ts'],
    ["another feature's endpoint", 'apps/api/src/features/staff-links/respond-to-shift/respond-to-shift-service.ts'],
    ['a test helper', 'apps/api/__test__/seed.ts'],
  ])("when %s imports a file in an endpoint's folder", (_importer, filePath) => {
    beforeEach(async () => {
      messages = await lint(importing(ENDPOINT_FILE), filePath);
    });

    it('reports it as an error that names the endpoint and who may import it', () => {
      expect(messages).toEqual([
        expect.objectContaining({
          ruleId: 'code-style/private-children',
          severity: 2,
          line: 1,
          message: `'${ENDPOINT_FILE}' is private to the publish-rota endpoint. Only the files in publish-rota/, the rota router and dev-seed/ can import it (ADR-0019).`,
        }),
      ]);
    });
  });

  describe.each([
    ['a file in the same endpoint folder', `${rota}/publish-rota/publish-rota-controller.ts`],
    ["the endpoint's own test", `${rota}/publish-rota/publish-rota.emails.test.ts`],
    ["the feature's router", `${rota}/rota-router.ts`],
    ['the dev seed', 'apps/api/src/dev-seed/seeder.ts'],
    ['a dev seed test', 'apps/api/src/dev-seed/dev-seed.weeks.test.ts'],
  ])("when %s imports a file in an endpoint's folder", (_importer, filePath) => {
    beforeEach(async () => {
      messages = await lint(importing(ENDPOINT_FILE), filePath);
    });

    it('reports nothing', () => {
      expect(messages).toEqual([]);
    });
  });

  describe.each([
    ['re-exports', `export { publish } from '${ENDPOINT_FILE}';\n`],
    ['dynamically imports', `export const publish = () => import('${ENDPOINT_FILE}');\n`],
  ])("when another endpoint %s a file in an endpoint's folder", (_way, code) => {
    beforeEach(async () => {
      messages = await lint(code, `${rota}/add-shift/add-shift-service.ts`);
    });

    it('reports it as an error', () => {
      expect(messages).toEqual([expect.objectContaining({ ruleId: 'code-style/private-children', severity: 2 })]);
    });
  });

  describe('when a file in the endpoint folder imports its sibling through ./', () => {
    beforeEach(async () => {
      messages = await lint(importing('./publish-rota-service.js'), `${rota}/publish-rota/publish-rota-controller.ts`);
    });

    it('reports nothing', () => {
      expect(messages).toEqual([]);
    });
  });

  describe("when another feature's endpoint imports a shared file at a feature root", () => {
    beforeEach(async () => {
      messages = await lint(
        importing('#src/features/rota/rota-data.js'),
        'apps/api/src/features/staff-links/respond-to-shift/respond-to-shift-service.ts',
      );
    });

    it('reports nothing', () => {
      expect(messages).toEqual([]);
    });
  });
});
