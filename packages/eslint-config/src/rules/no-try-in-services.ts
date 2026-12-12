import type { Rule } from 'eslint';

export const noTryInServices: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      tryInService:
        "Services don't catch: lock, check, then write, and let outside calls report their own failure (ADR-0010).",
    },
  },
  create(context) {
    return {
      TryStatement(node) {
        context.report({ node, messageId: 'tryInService' });
      },
    };
  },
};
