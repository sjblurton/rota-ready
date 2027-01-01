import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils';
import type { Rule } from 'eslint';

const brickPath =
  /^@\/components\/(?:accordion|card|dialog|input|item|native-select|side-sheet|sheet(?=-)|textarea)(?:-[a-z]+)?\//;

function isImport(node: object): node is TSESTree.ImportDeclaration {
  return 'type' in node && node.type === AST_NODE_TYPES.ImportDeclaration;
}

function isOpeningElement(node: object): node is TSESTree.JSXOpeningElement {
  return 'type' in node && node.type === AST_NODE_TYPES.JSXOpeningElement;
}

function isClassName(attribute: TSESTree.JSXOpeningElement['attributes'][number]) {
  return attribute.type === AST_NODE_TYPES.JSXAttribute && attribute.name.name === 'className';
}

export const noBrickClassName: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      brickClassName: '{{brick}} decides its own look. Use one of its named props, or add one to the brick (ADR-0028).',
    },
  },
  create(context) {
    const bricks = new Set<string>();
    return {
      ImportDeclaration(node: object) {
        if (isImport(node) && brickPath.test(node.source.value)) {
          for (const specifier of node.specifiers) {
            bricks.add(specifier.local.name);
          }
        }
      },
      JSXOpeningElement(node: object) {
        if (!isOpeningElement(node) || node.name.type !== AST_NODE_TYPES.JSXIdentifier) {
          return;
        }
        const brick = node.name.name;
        if (bricks.has(brick) && node.attributes.some((attribute) => isClassName(attribute))) {
          context.report({ node, messageId: 'brickClassName', data: { brick } });
        }
      },
    };
  },
};
