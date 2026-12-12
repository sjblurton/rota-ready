import path from 'node:path';
import type { Rule } from 'eslint';
import { foldersBetween, isMainFileOf, type RepoLayout, repoLayout, webPlacement } from './repo-layout.ts';

interface ImportSource {
  type: string;
  value?: unknown;
  loc?: Rule.Node['loc'];
}

interface EndpointFolder {
  feature: string;
  endpoint: string;
}

function resolveImport(layout: RepoLayout, importer: string, source: string) {
  if (source.startsWith('./') || source.startsWith('../')) return path.resolve(path.dirname(importer), source);
  if (source.startsWith('@/')) return path.join(layout.webSrc, source.slice(2));
  if (source.startsWith('#src/')) return path.join(layout.apiSrc, source.slice(5));
  return null;
}

function endpointFolderHolding(layout: RepoLayout, file: string): EndpointFolder | null {
  if (!file.startsWith(layout.apiFeatures + path.sep)) return null;
  const [feature, endpoint] = foldersBetween(layout.apiFeatures, file);
  return feature && endpoint ? { feature, endpoint } : null;
}

function isRouterOf(file: string, feature: string) {
  return path.dirname(file) === feature && file.endsWith('-router.ts');
}

function mayImportEndpoint(layout: RepoLayout, importer: string, { feature, endpoint }: EndpointFolder) {
  return (
    importer.startsWith(endpoint + path.sep) ||
    isRouterOf(importer, feature) ||
    importer.startsWith(layout.apiDevSeed + path.sep)
  );
}

function closedItemFolder(layout: RepoLayout, target: string) {
  const folders = webPlacement(layout, target)?.itemFolders ?? [];
  const innermost = folders.at(-1);
  if (!innermost) return null;
  return isMainFileOf(target, innermost) ? (folders.at(-2) ?? null) : innermost;
}

export function privateChildren(root: string): Rule.RuleModule {
  const layout = repoLayout(root);
  return {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        privateToEndpoint:
          "'{{source}}' is private to the {{endpoint}} endpoint. Only the files in {{endpoint}}/, the {{feature}} router and dev-seed/ can import it (ADR-0019).",
        privateToItem: "'{{source}}' is private to {{owner}}. Only the files in {{owner}}/ can import it (ADR-0018).",
      },
    },
    create(context) {
      function check(sourceNode: ImportSource | null | undefined) {
        if (sourceNode?.type !== 'Literal' || typeof sourceNode.value !== 'string') return;
        const source = sourceNode.value;
        const target = resolveImport(layout, context.filename, source);
        if (!target) return;
        if (target.startsWith(layout.webSrc + path.sep)) {
          const closedItem = closedItemFolder(layout, target);
          if (closedItem && !context.filename.startsWith(closedItem + path.sep)) {
            context.report({
              node: sourceNode,
              messageId: 'privateToItem',
              data: { source, owner: path.basename(closedItem) },
            });
          }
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
