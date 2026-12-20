import path from 'node:path';
import type { Rule } from 'eslint';
import {
  endpointMainFileKinds,
  endpointPlacement,
  repositoryLayout as repositoryLayout,
  TEST_FOLDER,
  utilitiesFolderNames,
} from './repo-layout.ts';

const allowedSubfolders = new Set([TEST_FOLDER, ...utilitiesFolderNames]);

export function endpointFolderHoldsOnlyLayers(root: string): Rule.RuleModule {
  const { apiRoutes } = repositoryLayout(root);
  return {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        notALayerFile:
          "An endpoint folder's top level holds only {{endpoint}}-contract.ts, {{endpoint}}-controller.ts, {{endpoint}}-service.ts and {{endpoint}}-data.ts. Move this file into service-utils/, controller-utils/ or data-utils/, named for the layer that uses it (ADR-0024).",
        unknownSubfolder:
          'An endpoint folder has only __test__/, service-utils/, controller-utils/ and data-utils/ inside it. Move this file into one of them (ADR-0024).',
      },
    },
    create(context) {
      return {
        Program(node) {
          const placement = endpointPlacement({ apiRoutes, file: context.filename });
          const isTest = context.filename.endsWith('.test.ts');
          if (!placement || isTest) {
            return;
          }
          const [subfolder] = placement.inside;
          if (subfolder) {
            if (!allowedSubfolders.has(subfolder)) {
              context.report({ node, messageId: 'unknownSubfolder' });
            }
            return;
          }
          const mainFiles = endpointMainFileKinds.map((kind) => `${placement.endpoint}-${kind}.ts`);
          if (!mainFiles.includes(path.basename(context.filename))) {
            context.report({ node, messageId: 'notALayerFile', data: { endpoint: placement.endpoint } });
          }
        },
      };
    },
  };
}
