import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils';
import type { Rule } from 'eslint';

const bracketedTextSize =
  /(?:^|[\s:!])(?:text-\[(?:length:)?|\[font-size:)(?:-?\.?\d|(?:calc|clamp|min|max)\(|(?<=length:)var\()[^\s\]]*\]/;

function isLiteral(node: object): node is TSESTree.Literal {
  return 'type' in node && node.type === AST_NODE_TYPES.Literal;
}

function isTemplateElement(node: object): node is TSESTree.TemplateElement {
  return 'type' in node && node.type === AST_NODE_TYPES.TemplateElement;
}

export const noBracketedTextSize: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      bracketedSize:
        "'{{found}}' sets a text size in brackets. Use the nearest named size: text-xs (12 px), text-sm (14), text-base (16), text-lg (18), text-xl (20), text-2xl (24) or larger (docs/building-ui.md, Text size).",
    },
  },
  create(context) {
    function check({ loc }: TSESTree.Node, text: string) {
      const found = bracketedTextSize.exec(text)?.[0].replace(/^[\s:!]/, '');
      if (found) {
        context.report({ loc, messageId: 'bracketedSize', data: { found } });
      }
    }
    return {
      Literal(node: object) {
        if (isLiteral(node) && typeof node.value === 'string') {
          check(node, node.value);
        }
      },
      TemplateElement(node: object) {
        if (isTemplateElement(node)) {
          check(node, node.value.raw);
        }
      },
    };
  },
};
