import path from 'node:path';
import type { Rule } from 'eslint';
import { repositoryLayout as repositoryLayout } from './repo-layout.ts';

const SRC_ALIAS = '#src/';

interface ImportSource {
  type: string;
  value?: unknown;
}

type ResolveLocalImportArguments = { importer: string; source: string };

export function noRoutesInModules(root: string): Rule.RuleModule {
  const { apiRoutes, apiSrc } = repositoryLayout(root);
  const resolveLocalImport = ({ importer, source }: ResolveLocalImportArguments) => {
    if (source.startsWith(SRC_ALIAS)) {
      return path.join(apiSrc, source.slice(SRC_ALIAS.length));
    }
    if (source.startsWith('./') || source.startsWith('../')) {
      return path.resolve(path.dirname(importer), source);
    }
    return null;
  };
  return {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        moduleImportsRoute:
          "A module cannot import '{{source}}': modules hold code routes share, so they never import routes/ (ADR-0021).",
      },
    },
    create(context) {
      function check(sourceNode: ImportSource | null | undefined) {
        if (sourceNode?.type !== 'Literal' || typeof sourceNode.value !== 'string') {
          return;
        }
        const source = sourceNode.value;
        const resolved = resolveLocalImport({ importer: context.filename, source });
        if (resolved?.startsWith(apiRoutes + path.sep)) {
          context.report({ node: sourceNode, messageId: 'moduleImportsRoute', data: { source } });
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
