import type { Rule } from 'eslint';
import {
  endpointPlacement,
  layerOfFile,
  layerOfUtilitiesFolder,
  repositoryLayout as repositoryLayout,
  resolveApiImport,
} from './repo-layout.ts';

interface ImportSource {
  type: string;
  value?: unknown;
}

interface TypeKinds {
  importKind?: string;
  exportKind?: string;
  specifiers?: { importKind?: string; exportKind?: string }[];
}

function isTypeOnly(node: object) {
  const { importKind, exportKind, specifiers = [] } = node as TypeKinds;
  if (importKind === 'type' || exportKind === 'type') {
    return true;
  }
  return (
    specifiers.length > 0 &&
    specifiers.every((specifier) => specifier.importKind === 'type' || specifier.exportKind === 'type')
  );
}

export function noOtherLayerUtilities(root: string): Rule.RuleModule {
  const { apiRoutes, apiSrc } = repositoryLayout(root);
  return {
    meta: {
      type: 'problem',
      schema: [],
      messages: {
        otherLayerUtils:
          "A {{importerLayer}} cannot import '{{source}}': {{folder}}/ belongs to the {{ownerLayer}} layer. Import only a type from it, or move the code to {{importerLayer}}-utils/ (ADR-0024).",
      },
    },
    create(context) {
      const importerLayer = layerOfFile({ apiRoutes, file: context.filename });
      function check({
        source: sourceNode,
        isTypeImport,
      }: {
        source: ImportSource | null | undefined;
        isTypeImport: boolean;
      }) {
        if (!importerLayer || isTypeImport || sourceNode?.type !== 'Literal' || typeof sourceNode.value !== 'string') {
          return;
        }
        const source = sourceNode.value;
        const target = resolveApiImport({ apiSrc, importer: context.filename, source });
        const placement = target ? endpointPlacement({ apiRoutes, file: target }) : null;
        const ownerLayer = placement ? layerOfUtilitiesFolder(placement.inside) : null;
        if (ownerLayer && ownerLayer !== importerLayer) {
          context.report({
            node: sourceNode,
            messageId: 'otherLayerUtils',
            data: { source, importerLayer, ownerLayer, folder: `${ownerLayer}-utils` },
          });
        }
      }
      return {
        ImportDeclaration: (node) => check({ source: node.source, isTypeImport: isTypeOnly(node) }),
        ExportNamedDeclaration: (node) => check({ source: node.source, isTypeImport: isTypeOnly(node) }),
        ExportAllDeclaration: (node) => check({ source: node.source, isTypeImport: isTypeOnly(node) }),
        ImportExpression: (node) => check({ source: node.source, isTypeImport: false }),
      };
    },
  };
}
