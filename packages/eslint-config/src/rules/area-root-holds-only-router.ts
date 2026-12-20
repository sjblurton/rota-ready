import path from 'node:path';
import type { Rule } from 'eslint';
import { foldersBetween, repositoryLayout as repositoryLayout } from './repo-layout.ts';

const AREA_FOLDER_ONLY = 1;

export function areaRootHoldsOnlyRouter(root: string): Rule.RuleModule {
  const { apiRoutes } = repositoryLayout(root);
  return {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        notTheRouter:
          "An area's root under routes/ holds only its router, its endpoint folders and __test__/. Move this file to modules/<idea>/ or __test__/ (ADR-0021).",
      },
    },
    create(context) {
      return {
        Program(node) {
          const isAtAreaRoot = foldersBetween({ root: apiRoutes, file: context.filename }).length === AREA_FOLDER_ONLY;
          const isRouter = path.basename(context.filename).endsWith('-router.ts');
          if (isAtAreaRoot && !isRouter) {
            context.report({ node, messageId: 'notTheRouter' });
          }
        },
      };
    },
  };
}
