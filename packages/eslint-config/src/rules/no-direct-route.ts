import type { Rule } from 'eslint';

const ROUTE_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'all', 'head', 'options']);

interface Options {
  allowedPaths?: string[];
}

export const noDirectRoute: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [
      {
        type: 'object',
        properties: { allowedPaths: { type: 'array', items: { type: 'string' } } },
        additionalProperties: false,
      },
    ],
    messages: {
      directRoute:
        'Every API route comes from a contract, so the docs list it: declare a contract and mount it with endpoint() (ADR-0020).',
    },
  },
  create(context) {
    const { allowedPaths = [] } = (context.options[0] ?? {}) as Options;
    return {
      CallExpression(node) {
        const { callee, arguments: args } = node;
        if (callee.type !== 'MemberExpression' || callee.computed || callee.property.type !== 'Identifier') {
          return;
        }
        if (!ROUTE_METHODS.has(callee.property.name) || args.length < 2) {
          return;
        }
        const [path] = args;
        if (path?.type === 'Literal' && typeof path.value === 'string' && allowedPaths.includes(path.value)) {
          return;
        }
        context.report({ node, messageId: 'directRoute' });
      },
    };
  },
};
