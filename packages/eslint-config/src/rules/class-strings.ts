import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils';
import type { Rule } from 'eslint';

function isLiteral(node: object): node is TSESTree.Literal {
  return 'type' in node && node.type === AST_NODE_TYPES.Literal;
}

function isTemplateElement(node: object): node is TSESTree.TemplateElement {
  return 'type' in node && node.type === AST_NODE_TYPES.TemplateElement;
}

export function classStringListeners(check: (node: TSESTree.Node, text: string) => void): Rule.RuleListener {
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
}
