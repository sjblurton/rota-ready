import path from 'node:path';
import type { Rule } from 'eslint';
import {
  foldersBetween,
  isMainFileOf,
  type RepositoryLayout as RepositoryLayout,
  repositoryLayout as repositoryLayout,
  webPlacement,
} from './repo-layout.ts';

interface ImportSource {
  type: string;
  value?: unknown;
  loc?: Rule.Node['loc'];
}

interface EndpointFolder {
  feature: string;
  endpoint: string;
}

type ResolveImportArguments = { layout: RepositoryLayout; importer: string; source: string };

function resolveImport({ layout, importer, source }: ResolveImportArguments) {
  if (source.startsWith('./') || source.startsWith('../')) {
    return path.resolve(path.dirname(importer), source);
  }
  if (source.startsWith('@/')) {
    return path.join(layout.webSrc, source.slice(2));
  }
  if (source.startsWith('#src/')) {
    return path.join(layout.apiSrc, source.slice(5));
  }
  return null;
}

function endpointFolderHolding(layout: RepositoryLayout, file: string): EndpointFolder | null {
  if (!file.startsWith(layout.apiRoutes + path.sep)) {
    return null;
  }
  const [feature, endpoint] = foldersBetween({ root: layout.apiRoutes, file });
  return feature && endpoint ? { feature, endpoint } : null;
}

type IsRouterOfArguments = { file: string; feature: string };

function isRouterOf({ file, feature }: IsRouterOfArguments) {
  return path.dirname(file) === feature && file.endsWith('-router.ts');
}

function mayImportEndpoint(layout: RepositoryLayout, importer: string, { feature, endpoint }: EndpointFolder) {
  return (
    importer.startsWith(endpoint + path.sep) ||
    isRouterOf({ file: importer, feature }) ||
    importer.startsWith(layout.apiDevSeed + path.sep) ||
    importer.startsWith(layout.apiReadyMadeVenue + path.sep)
  );
}

function closedItemFolder(layout: RepositoryLayout, target: string) {
  const folders = webPlacement(layout, target)?.itemFolders ?? [];
  const innermost = folders.at(-1);
  if (!innermost) {
    return null;
  }
  return isMainFileOf({ file: target, folder: innermost }) ? (folders.at(-2) ?? null) : innermost;
}

export function privateChildren(root: string): Rule.RuleModule {
  const layout = repositoryLayout(root);
  return {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        privateToEndpoint:
          "'{{source}}' is private to the {{endpoint}} endpoint. Only the files in {{endpoint}}/, the {{feature}} router, dev-seed/ and ready-made-venue/ can import it (ADR-0019).",
        privateToItem: "'{{source}}' is private to {{owner}}. Only the files in {{owner}}/ can import it (ADR-0018).",
      },
    },
    create(context) {
      function check(sourceNode: ImportSource | null | undefined) {
        if (sourceNode?.type !== 'Literal' || typeof sourceNode.value !== 'string') {
          return;
        }
        const source = sourceNode.value;
        const target = resolveImport({ layout, importer: context.filename, source });
        if (!target) {
          return;
        }
        const isWebTarget = target.startsWith(layout.webSrc + path.sep);
        const closedItem = isWebTarget ? closedItemFolder(layout, target) : null;
        if (closedItem && !context.filename.startsWith(closedItem + path.sep)) {
          context.report({
            node: sourceNode,
            messageId: 'privateToItem',
            data: { source, owner: path.basename(closedItem) },
          });
        }
        if (isWebTarget) {
          return;
        }
        const endpointFolder = endpointFolderHolding(layout, target);
        if (endpointFolder && !mayImportEndpoint(layout, context.filename, endpointFolder)) {
          context.report({
            node: sourceNode,
            messageId: 'privateToEndpoint',
            data: {
              source,
              endpoint: path.basename(endpointFolder.endpoint),
              feature: path.basename(endpointFolder.feature),
            },
          });
        }
      }
      return {
        ImportDeclaration: (node) => check(node.source),
        ExportNamedDeclaration: (node) => check(node.source),
        ExportAllDeclaration: (node) => check(node.source),
        ImportExpression: (node) => check(node.source),
      };
    },
  };
}
