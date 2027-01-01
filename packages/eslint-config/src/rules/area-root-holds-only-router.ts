import fs from 'node:fs';
import path from 'node:path';
import type { Rule } from 'eslint';
import { foldersBetween, repositoryLayout, TEST_FOLDER } from './repo-layout.ts';

const AREA_FOLDER_ONLY = 1;

function isEndpointFolder(folder: string) {
  return fs.existsSync(path.join(folder, `${path.basename(folder)}-contract.ts`));
}

export function areaRootHoldsOnlyRouter(root: string): Rule.RuleModule {
  const { apiRoutes } = repositoryLayout(root);
  return {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        atTopOfRoutes:
          'routes/ holds only area folders. Move this file into routes/<area>/<endpoint>/, or modules/<idea>/ if routes share it, or routes/<area>/__test__/ if it is a test (ADR-0021).',
        notTheRouter:
          "An area's root under routes/ holds only its router, its endpoint folders and __test__/. Move this file to modules/<idea>/ or __test__/ (ADR-0021).",
        notAnEndpointFolder:
          '{{folder}}/ is not an endpoint folder, because it holds no {{folder}}-contract.ts. An area holds only its router, its endpoint folders and __test__/. Move this file into the endpoint folder that uses it, or modules/<idea>/ if routes share it, or __test__/ if it is a test. For a new endpoint, add {{folder}}-contract.ts (ADR-0019, ADR-0021).',
      },
    },
    create(context) {
      return {
        Program(node) {
          if (!context.filename.startsWith(apiRoutes + path.sep)) {
            return;
          }
          const folders = foldersBetween({ root: apiRoutes, file: context.filename });
          const [, folderInArea] = folders;
          if (folders.length === 0) {
            context.report({ node, messageId: 'atTopOfRoutes' });
            return;
          }
          const isRouter = path.basename(context.filename).endsWith('-router.ts');
          if (!isRouter && folders.length === AREA_FOLDER_ONLY) {
            context.report({ node, messageId: 'notTheRouter' });
            return;
          }
          if (!folderInArea) {
            return;
          }
          const name = path.basename(folderInArea);
          if (name === TEST_FOLDER || isEndpointFolder(folderInArea)) {
            return;
          }
          context.report({ node, messageId: 'notAnEndpointFolder', data: { folder: name } });
        },
      };
    },
  };
}
