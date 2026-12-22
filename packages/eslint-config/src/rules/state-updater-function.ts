import type { Rule, Scope } from 'eslint';

type Initial = Extract<Scope.Definition, { type: 'Variable' }>['node']['init'];

function variableNamed(name: string, from: Scope.Scope) {
  let scope: Scope.Scope | null = from;
  while (scope && !scope.set.has(name)) {
    scope = scope.upper;
  }
  return scope?.set.get(name);
}

function isUseState(node: Initial) {
  if (node?.type !== 'CallExpression') {
    return false;
  }
  const { callee } = node;
  const hook = callee.type === 'MemberExpression' ? callee.property : callee;
  return hook.type === 'Identifier' && hook.name === 'useState';
}

function useStateOfSetter(setter: Scope.Variable) {
  const [definition] = setter.defs;
  if (definition?.type !== 'Variable') {
    return null;
  }
  const { id, init } = definition.node;
  const isSecond = id.type === 'ArrayPattern' && id.elements[1] === definition.name;
  return isSecond && isUseState(init) ? definition.node : null;
}

const functionTypes = new Set(['ArrowFunctionExpression', 'FunctionExpression']);

export const stateUpdaterFunction: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      readsOwnState:
        '{{state}} is the value from the last render, so two quick calls can set the same value. Pass {{setter}} a function of the previous value instead.',
    },
  },
  create(context) {
    const { sourceCode } = context;

    return {
      CallExpression(node) {
        const { callee } = node;
        const [value] = node.arguments;
        if (callee.type !== 'Identifier' || !value?.range || functionTypes.has(value.type)) {
          return;
        }
        const setter = variableNamed(callee.name, sourceCode.getScope(node));
        const declarator = setter && useStateOfSetter(setter);
        if (!declarator) {
          return;
        }
        const [start, end] = value.range;
        const state = sourceCode
          .getDeclaredVariables(declarator)
          .filter((variable) => variable !== setter)
          .find(({ references }) =>
            references.some(({ identifier: { range } }) => range && range[0] >= start && range[1] <= end),
          );
        if (state) {
          context.report({ node, messageId: 'readsOwnState', data: { state: state.name, setter: callee.name } });
        }
      },
    };
  },
};
