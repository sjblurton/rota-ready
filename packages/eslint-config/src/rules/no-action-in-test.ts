import type { Rule, Scope } from 'eslint';

type Node = ReturnType<Rule.RuleContext['sourceCode']['getAncestors']>[number];
type CallNode = Extract<Node, { type: 'CallExpression' }>;

const PAGE_ACTIONS = new Set([
  'check',
  'clear',
  'click',
  'dblclick',
  'fill',
  'goBack',
  'goForward',
  'goto',
  'insertText',
  'newPage',
  'press',
  'pressSequentially',
  'reload',
  'route',
  'routeFromHAR',
  'selectOption',
  'setChecked',
  'setInputFiles',
  'tap',
  'type',
  'uncheck',
  'unroute',
  'unrouteAll',
]);
const DEVICE_ACTIONS = new Set(['down', 'up']);
const DEVICES = new Set(['keyboard', 'mouse']);

export const SHARED_ACTION_HELPERS = new Set([
  'asTheOwner',
  'describeOnPhones',
  'dragFinger',
  'goBackOnline',
  'logIn',
  'onAPhone',
  'openHelpTask',
  'openJourneyPage',
  'openLine',
  'openPageIn',
  'openPath',
  'openRota',
  'openSection',
  'openSeededVenue',
  'openSettings',
  'openStaffTab',
  'openWeek',
  'pickDate',
  'pickTime',
  'resizeWindow',
  'setUpPhoneRota',
  'swipeAcross',
  'thisWeekShownTo',
]);

const TEST_VARIANTS = new Set(['fail', 'fixme', 'only', 'skip', 'slow']);

const FUNCTION_TYPES = new Set(['ArrowFunctionExpression', 'FunctionDeclaration', 'FunctionExpression']);

function isFunction({ type }: { type: string }) {
  return FUNCTION_TYPES.has(type);
}

function isTestBody(node: Node, parent: Node | undefined) {
  if (parent?.type !== 'CallExpression' || parent.arguments.length < 2 || parent.arguments.at(-1) !== node) {
    return false;
  }
  const { callee } = parent;
  if (callee.type === 'Identifier') {
    return callee.name === 'test';
  }
  return (
    callee.type === 'MemberExpression' &&
    callee.object.type === 'Identifier' &&
    callee.object.name === 'test' &&
    callee.property.type === 'Identifier' &&
    TEST_VARIANTS.has(callee.property.name)
  );
}

function isPageAction({ callee }: CallNode) {
  if (callee.type !== 'MemberExpression' || callee.property.type !== 'Identifier') {
    return false;
  }
  if (PAGE_ACTIONS.has(callee.property.name)) {
    return true;
  }
  return (
    DEVICE_ACTIONS.has(callee.property.name) &&
    callee.object.type === 'MemberExpression' &&
    callee.object.property.type === 'Identifier' &&
    DEVICES.has(callee.object.property.name)
  );
}

function functionNamed(name: string, scope: Scope.Scope | null): Node | undefined {
  for (let current = scope; current; current = current.upper) {
    const definition = current.set.get(name)?.defs[0];
    if (!definition) {
      continue;
    }
    if (definition.type === 'FunctionName') {
      return definition.node;
    }
    if (definition.type === 'Variable') {
      const { init } = definition.node;
      return init && isFunction(init) ? init : undefined;
    }
    return undefined;
  }
  return undefined;
}

export const noActionInTest: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      action:
        "A test only checks. Move this into the beforeAll or beforeEach of a test.describe('when …') (.claude/skills/scenario-tests/SKILL.md). In a file listed in eslint-suppressions.json, one new action reports every old one too.",
    },
  },
  create(context) {
    const calls: { node: CallNode; ancestors: Node[]; helper: Node | undefined }[] = [];
    const acting = new Set<Node>();

    return {
      CallExpression(node) {
        const { callee } = node;
        const helper =
          callee.type === 'Identifier' ? functionNamed(callee.name, context.sourceCode.getScope(node)) : undefined;
        calls.push({ node, ancestors: context.sourceCode.getAncestors(node), helper });
      },
      'Program:exit'() {
        function acts({ node, helper }: (typeof calls)[number]) {
          if (helper) {
            return acting.has(helper);
          }
          return (
            isPageAction(node) || (node.callee.type === 'Identifier' && SHARED_ACTION_HELPERS.has(node.callee.name))
          );
        }

        function markEnclosingFunctions(call: (typeof calls)[number]) {
          if (!acts(call)) {
            return;
          }
          const enclosing = call.ancestors.filter(isFunction);
          for (const ancestor of enclosing) {
            acting.add(ancestor);
          }
        }

        let found = -1;
        while (found !== acting.size) {
          found = acting.size;
          for (const call of calls) {
            markEnclosingFunctions(call);
          }
        }

        for (const call of calls) {
          const isInTest = call.ancestors.some((node, index) => isTestBody(node, call.ancestors[index - 1]));
          if (isInTest && acts(call)) {
            context.report({ node: call.node, messageId: 'action' });
          }
        }
      },
    };
  },
};
