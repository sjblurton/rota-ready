import { AST_NODE_TYPES, type TSESTree } from '@typescript-eslint/utils';
import type { Rule } from 'eslint';

function operandsIn(test: TSESTree.Node): number {
  return test.type === AST_NODE_TYPES.LogicalExpression ? operandsIn(test.left) + operandsIn(test.right) : 1;
}

function isCn(node: TSESTree.CallExpression) {
  return node.callee.type === AST_NODE_TYPES.Identifier && node.callee.name === 'cn';
}

function classKeyConditions({ properties }: TSESTree.ObjectExpression) {
  return properties.flatMap((property) =>
    property.type === AST_NODE_TYPES.Property && property.value.type !== AST_NODE_TYPES.Literal
      ? [operandsIn(property.value)]
      : [],
  );
}

function partsOf(node: TSESTree.Node): (TSESTree.Node | null)[] {
  if (node.type === AST_NODE_TYPES.ConditionalExpression) {
    return [node.consequent, node.alternate];
  }
  if (node.type === AST_NODE_TYPES.LogicalExpression) {
    return [node.right];
  }
  if (node.type === AST_NODE_TYPES.CallExpression && isCn(node)) {
    return node.arguments;
  }
  if (node.type === AST_NODE_TYPES.CallExpression) {
    return node.callee.type === AST_NODE_TYPES.MemberExpression ? [node.callee.object] : [];
  }
  if (node.type === AST_NODE_TYPES.ObjectExpression) {
    return node.properties.filter((property) => property.type === AST_NODE_TYPES.SpreadElement);
  }
  if (node.type === AST_NODE_TYPES.ArrayExpression) {
    return node.elements;
  }
  if (node.type === AST_NODE_TYPES.TemplateLiteral) {
    return node.expressions;
  }
  if (node.type === AST_NODE_TYPES.BinaryExpression) {
    return [node.left, node.right];
  }
  if (node.type === AST_NODE_TYPES.MemberExpression) {
    return [node.object, node.property];
  }
  if (node.type === AST_NODE_TYPES.SpreadElement) {
    return [node.argument];
  }
  return 'expression' in node && typeof node.expression === 'object' ? [node.expression] : [];
}

function ownConditions(node: TSESTree.Node) {
  if (node.type === AST_NODE_TYPES.ConditionalExpression) {
    return operandsIn(node.test);
  }
  if (node.type === AST_NODE_TYPES.LogicalExpression) {
    return operandsIn(node.left);
  }
  if (node.type === AST_NODE_TYPES.ObjectExpression) {
    return classKeyConditions(node).reduce((sum, count) => sum + count, 0);
  }
  return 0;
}

function conditionsIn(node: TSESTree.Node, counted: WeakSet<TSESTree.Node>): number {
  if (node.type === AST_NODE_TYPES.CallExpression && isCn(node)) {
    counted.add(node);
  }
  return partsOf(node).reduce((sum, part) => sum + (part ? conditionsIn(part, counted) : 0), ownConditions(node));
}

function isAttribute(node: object): node is TSESTree.JSXAttribute {
  return 'type' in node && node.type === AST_NODE_TYPES.JSXAttribute;
}

function isCall(node: object): node is TSESTree.CallExpression {
  return 'type' in node && node.type === AST_NODE_TYPES.CallExpression;
}

export const oneClassCondition: Rule.RuleModule = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      secondCondition:
        'This picks class names with {{count}} conditions, and one is the most. Name the states in one object, or give each fact a cva variant (docs/building-ui/looks.md, Looks by state).',
    },
  },
  create(context) {
    const counted = new WeakSet<TSESTree.Node>();
    function check(value: TSESTree.Node) {
      const count = conditionsIn(value, counted);
      if (count > 1) {
        context.report({ node: value, messageId: 'secondCondition', data: { count: String(count) } });
      }
    }
    return {
      JSXAttribute(node: object) {
        if (isAttribute(node) && node.name.name === 'className' && node.value) {
          check(node.value);
        }
      },
      CallExpression(node: object) {
        if (isCall(node) && isCn(node) && !counted.has(node)) {
          check(node);
        }
      },
    };
  },
};
