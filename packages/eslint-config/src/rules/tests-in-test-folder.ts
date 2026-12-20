import path from 'node:path';
import type { Rule } from 'eslint';
import { foldersBetween, repositoryLayout as repositoryLayout, TEST_FOLDER } from './repo-layout.ts';

export function testsInTestFolder(root: string): Rule.RuleModule {
  const { apiRoutes } = repositoryLayout(root);
  return {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        testOutsideTestFolder:
          'An API test lives in a __test__/ folder beside the code it covers. Move this test to {{destination}} (ADR-0024).',
      },
    },
    create(context) {
      return {
        Program(node) {
          const folders = foldersBetween({ root: apiRoutes, file: context.filename });
          const isTestFile = context.filename.endsWith('.test.ts');
          const isInTestFolder = folders.some((folder) => path.basename(folder) === TEST_FOLDER);
          if (!isTestFile || isInTestFolder) {
            return;
          }
          const folder = path.dirname(context.filename);
          const codeFolder = path.basename(folder).endsWith('-utils') ? path.dirname(folder) : folder;
          const destination = path.join(
            path.relative(apiRoutes, codeFolder),
            TEST_FOLDER,
            path.basename(context.filename),
          );
          context.report({ node, messageId: 'testOutsideTestFolder', data: { destination: `routes/${destination}` } });
        },
      };
    },
  };
}
