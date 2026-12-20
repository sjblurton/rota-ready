import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils';
import type { Rule } from 'eslint';

const nativeDateTypes = new Set(['date', 'time', 'datetime-local']);
const inputElements = new Set(['input', 'Input']);

function isJsxAttribute(node: object): node is TSESTree.JSXAttribute {
  return 'type' in node && node.type === AST_NODE_TYPES.JSXAttribute;
}

function literalOf(value: TSESTree.JSXAttribute['value']) {
  return value?.type === AST_NODE_TYPES.JSXExpressionContainer ? value.expression : value;
}

function elementNameOf(attribute: TSESTree.JSXAttribute) {
  const element = attribute.parent;
  return element.name.type === AST_NODE_TYPES.JSXIdentifier ? element.name.name : null;
}

export const noNativeDateInput: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      nativeDateInput:
        "A native date or time input shows the browser's own format, not the shared format helpers. Pick a date with the date picker (components/date-picker/date-picker.tsx), and a time with a NativeSelect of times.",
    },
  },
  create(context) {
    return {
      'JSXOpeningElement > JSXAttribute'(node: object) {
        if (!isJsxAttribute(node)) {
          return;
        }
        const value = literalOf(node.value);
        const isNativeDateType = value?.type === AST_NODE_TYPES.Literal && nativeDateTypes.has(String(value.value));
        const isInput = inputElements.has(elementNameOf(node) ?? '');
        if (isInput && isNativeDateType && node.name.name === 'type') {
          context.report({ node, messageId: 'nativeDateInput' });
        }
      },
    };
  },
};
