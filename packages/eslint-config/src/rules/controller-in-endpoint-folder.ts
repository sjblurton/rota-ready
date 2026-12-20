import type { Rule } from 'eslint';
import { foldersBetween, repositoryLayout as repositoryLayout } from './repo-layout.ts';

const FEATURE_AND_ENDPOINT_FOLDERS = 2;

export function controllerInEndpointFolder(root: string): Rule.RuleModule {
  const { apiRoutes } = repositoryLayout(root);
  return {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        outsideEndpointFolder:
          'A controller belongs in its endpoint folder, routes/<area>/<endpoint>/<endpoint>-controller.ts (ADR-0019).',
      },
    },
    create(context) {
      return {
        Program(node) {
          const isInEndpointFolder =
            foldersBetween({ root: apiRoutes, file: context.filename }).length === FEATURE_AND_ENDPOINT_FOLDERS;
          if (!isInEndpointFolder) {
            context.report({ node, messageId: 'outsideEndpointFolder' });
          }
        },
      };
    },
  };
}
