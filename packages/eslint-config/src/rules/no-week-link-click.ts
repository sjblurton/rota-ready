import type { Rule, Scope } from 'eslint';

type Node = ReturnType<Rule.RuleContext['sourceCode']['getAncestors']>[number];
type CallNode = Extract<Node, { type: 'CallExpression' }>;

const WEEK_LINK_NAMES = ['Next Week', 'Previous Week', 'Today'];
const CLICKS = new Set(['click', 'dblclick', 'tap']);
const FOLLOWING_ARGUMENTS = new Map<string, unknown>([
  ['dispatchEvent', 'click'],
  ['press', 'Enter'],
]);

function followsALink({ callee, arguments: parameters }: CallNode) {
  if (callee.type !== 'MemberExpression' || callee.property.type !== 'Identifier') {
    return false;
  }
  const method = callee.property.name;
  if (CLICKS.has(method)) {
    return true;
  }
  const [first] = parameters;
  return first?.type === 'Literal' && FOLLOWING_ARGUMENTS.get(method) === first.value;
}

function variableNamed(name: string, scope: Scope.Scope | null) {
  for (let current = scope; current; current = current.upper) {
    const variable = current.set.get(name);
    if (variable) {
      return variable;
    }
  }
  return undefined;
}

function returnedBy(node: Node) {
  if (node.type === 'ArrowFunctionExpression' && node.body.type !== 'BlockStatement') {
    return node.body;
  }
  if (
    node.type !== 'ArrowFunctionExpression' &&
    node.type !== 'FunctionDeclaration' &&
    node.type !== 'FunctionExpression'
  ) {
    return undefined;
  }
  const body = node.body.type === 'BlockStatement' ? node.body.body : [];
  return body.find((statement) => statement.type === 'ReturnStatement')?.argument ?? undefined;
}

export const noWeekLinkClick: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      weekLinkClick:
        'Change Week with goToWeek (e2e/seed.ts): the old Week stays on screen after the address changes. To act while the next Week loads, use clickWeekLinkWithoutWaiting.',
    },
  },
  create(context) {
    function valueOf(name: string, at: Node) {
      const definition = variableNamed(name, context.sourceCode.getScope(at))?.defs[0];
      if (definition?.type === 'FunctionName') {
        return definition.node;
      }
      return definition?.type === 'Variable' ? (definition.node.init ?? undefined) : undefined;
    }

    function isWeekName(node: Node, seen: Set<Node>): boolean {
      if (seen.has(node)) {
        return false;
      }
      seen.add(node);
      if (node.type === 'Literal') {
        const text = node.value instanceof RegExp ? node.value.source : node.value;
        return WEEK_LINK_NAMES.some((name) => text === name);
      }
      if (node.type === 'ConditionalExpression') {
        return isWeekName(node.consequent, seen) || isWeekName(node.alternate, seen);
      }
      const value = node.type === 'Identifier' ? valueOf(node.name, node) : undefined;
      return value !== undefined && isWeekName(value, seen);
    }

    function asksForAWeekLink({ arguments: parameters }: CallNode, seen: Set<Node>) {
      const [role, options] = parameters;
      if (role?.type !== 'Literal' || role.value !== 'link' || options?.type !== 'ObjectExpression') {
        return false;
      }
      return options.properties.some(
        (property) =>
          property.type === 'Property' &&
          property.key.type === 'Identifier' &&
          property.key.name === 'name' &&
          isWeekName(property.value, seen),
      );
    }

    function isWeekLink(node: Node, seen: Set<Node>): boolean {
      if (seen.has(node)) {
        return false;
      }
      seen.add(node);
      if (node.type === 'Identifier') {
        const value = valueOf(node.name, node);
        return value !== undefined && isWeekLink(value, seen);
      }
      if (node.type !== 'CallExpression') {
        return false;
      }
      const { callee } = node;
      if (callee.type === 'Identifier') {
        const helper = valueOf(callee.name, node);
        const returned = helper && returnedBy(helper);
        return returned !== undefined && isWeekLink(returned, seen);
      }
      if (callee.type !== 'MemberExpression' || callee.object.type === 'Super') {
        return false;
      }
      const isGetByRole = callee.property.type === 'Identifier' && callee.property.name === 'getByRole';
      return (isGetByRole && asksForAWeekLink(node, seen)) || isWeekLink(callee.object, seen);
    }

    return {
      CallExpression(node) {
        const { callee } = node;
        if (callee.type !== 'MemberExpression' || callee.object.type === 'Super') {
          return;
        }
        if (followsALink(node) && isWeekLink(callee.object, new Set())) {
          context.report({ node, messageId: 'weekLinkClick' });
        }
      },
    };
  },
};
