import type { Rule } from 'eslint';

type Node = ReturnType<Rule.RuleContext['sourceCode']['getAncestors']>[number];

function namesOf(node: Node): string[] {
  if (node.type === 'Identifier') {
    return [node.name];
  }
  return node.type === 'MemberExpression' ? [...namesOf(node.object), ...namesOf(node.property)] : [];
}

function openingOf(title: Node | undefined) {
  if (title?.type === 'TemplateLiteral') {
    return title.quasis[0]?.value.cooked;
  }
  return title?.type === 'Literal' ? title.value : undefined;
}

function isWhen(node: Node) {
  if (node.type !== 'CallExpression') {
    return false;
  }
  const [object, method] = namesOf(node.callee);
  const opening = openingOf(node.arguments[0]);
  return object === 'test' && method === 'describe' && typeof opening === 'string' && /^when\b/i.test(opening);
}

export const noWhenInWhen: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      whenInWhen:
        'Move this `when` out of the one around it: each `when` gets ready on its own data (.claude/skills/scenario-tests/playwright.md, Scenarios).',
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        if (isWhen(node) && context.sourceCode.getAncestors(node).some(isWhen)) {
          context.report({ node, messageId: 'whenInWhen' });
        }
      },
    };
  },
};
