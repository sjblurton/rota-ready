import type { Rule } from 'eslint';

const ROUTE_METHODS = new Set(['get', 'post', 'put', 'patch', 'delete', 'all', 'head', 'options']);

function allowedRoutesOf(option: unknown): string[] {
  if (typeof option !== 'object' || option === null || !('allowedRoutes' in option)) {
    return [];
  }
  const { allowedRoutes } = option;
  return Array.isArray(allowedRoutes)
    ? allowedRoutes.filter((route): route is string => typeof route === 'string')
    : [];
}

export const noDirectRoute: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [
      {
        type: 'object',
        properties: { allowedRoutes: { type: 'array', items: { type: 'string' } } },
        additionalProperties: false,
      },
    ],
    messages: {
      directRoute:
        'Every API route comes from a contract, so the docs list it: declare a contract and mount it with endpoint() (ADR-0020).',
    },
  },
  create(context) {
    const allowedRoutes = allowedRoutesOf(context.options[0]);
    return {
      CallExpression(node) {
        const { callee, arguments: callArguments } = node;
        if (
          callee.type !== 'MemberExpression' ||
          (callee.property.type !== 'Identifier' && callee.property.type !== 'Literal')
        ) {
          return;
        }
        let name = '';
        if (callee.property.type === 'Identifier' && !callee.computed) {
          name = callee.property.name;
        }
        if (callee.property.type === 'Literal') {
          name = String(callee.property.value);
        }
        if (name === 'route' && callArguments.length === 1) {
          context.report({ node, messageId: 'directRoute' });
          return;
        }
        if (!ROUTE_METHODS.has(name) || callArguments.length < 2) {
          return;
        }
        const [path] = callArguments;
        if (
          path?.type === 'Literal' &&
          typeof path.value === 'string' &&
          allowedRoutes.includes(`${name} ${path.value}`)
        ) {
          return;
        }
        context.report({ node, messageId: 'directRoute' });
      },
    };
  },
};
