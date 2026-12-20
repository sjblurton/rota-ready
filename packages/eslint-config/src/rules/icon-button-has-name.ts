import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils';
import type { Rule } from 'eslint';

const iconPackage = 'lucide-react';
const buttonElements = new Set(['button', 'Button']);
const namingAttributes = new Set(['aria-label', 'aria-labelledby']);

function isJsxElement(node: object): node is TSESTree.JSXElement {
  return 'type' in node && node.type === AST_NODE_TYPES.JSXElement;
}

function rootNameOf(name: TSESTree.JSXTagNameExpression) {
  let root = name;
  while (root.type === AST_NODE_TYPES.JSXMemberExpression) {
    root = root.object;
  }
  return root.type === AST_NODE_TYPES.JSXIdentifier ? root.name : '';
}

function mayHaveName({ attributes }: TSESTree.JSXOpeningElement) {
  return attributes.some((attribute) => {
    if (attribute.type === AST_NODE_TYPES.JSXSpreadAttribute) {
      return true;
    }
    const { name } = attribute.name;
    return typeof name === 'string' && namingAttributes.has(name);
  });
}

function isBlank(node: TSESTree.Node) {
  if (node.type === AST_NODE_TYPES.JSXText || node.type === AST_NODE_TYPES.Literal) {
    return node.value === null || String(node.value).trim() === '';
  }
  return node.type === AST_NODE_TYPES.JSXEmptyExpression;
}

function wrappedBy(node: TSESTree.Node): TSESTree.Node[] | null {
  if (node.type === AST_NODE_TYPES.JSXFragment) {
    return node.children;
  }
  if (node.type === AST_NODE_TYPES.JSXExpressionContainer) {
    return [node.expression];
  }
  if (node.type === AST_NODE_TYPES.ConditionalExpression) {
    return [node.consequent, node.alternate];
  }
  if (node.type === AST_NODE_TYPES.LogicalExpression && node.operator === '&&') {
    return [node.right];
  }
  return isBlank(node) ? [] : null;
}

function shownIn({ children }: TSESTree.JSXElement) {
  const shown: TSESTree.Node[] = [];
  const toLookAt: TSESTree.Node[] = [...children];
  for (let node = toLookAt.pop(); node; node = toLookAt.pop()) {
    const wrapped = wrappedBy(node);
    if (wrapped) {
      toLookAt.push(...wrapped);
    } else {
      shown.push(node);
    }
  }
  return shown;
}

export const iconButtonHasName: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      noName:
        'A screen reader announces a button with only an icon as just "button". Say what it does with an aria-label through t().',
    },
  },
  create(context) {
    const icons = new Set<string>();

    return {
      ImportDeclaration(node) {
        if (node.source.value === iconPackage) {
          for (const { local } of node.specifiers) {
            icons.add(local.name);
          }
        }
      },
      JSXElement(node: object) {
        if (!isJsxElement(node)) {
          return;
        }
        const { openingElement } = node;
        const isButton = buttonElements.has(rootNameOf(openingElement.name));
        if (!isButton || mayHaveName(openingElement)) {
          return;
        }
        const shown = shownIn(node);
        const hasOnlyIcons = shown.every(
          (child) => isJsxElement(child) && icons.has(rootNameOf(child.openingElement.name)),
        );
        if (hasOnlyIcons && shown.length > 0) {
          context.report({ loc: openingElement.loc, messageId: 'noName' });
        }
      },
    };
  },
};
