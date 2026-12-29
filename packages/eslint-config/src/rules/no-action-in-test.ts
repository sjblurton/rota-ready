import type { Rule, Scope } from 'eslint';

type Node = ReturnType<Rule.RuleContext['sourceCode']['getAncestors']>[number];
type CallNode = Extract<Node, { type: 'CallExpression' }>;

const PAGE_ACTIONS = new Set([
  'abort',
  'addCookies',
  'addInitScript',
  'addStyleTag',
  'blur',
  'bringToFront',
  'check',
  'clear',
  'clearCookies',
  'clearPermissions',
  'click',
  'close',
  'continue',
  'dblclick',
  'dispatchEvent',
  'dragTo',
  'emulateMedia',
  'fallback',
  'fill',
  'focus',
  'fulfill',
  'goBack',
  'goForward',
  'goto',
  'grantPermissions',
  'hover',
  'insertText',
  'newContext',
  'newPage',
  'press',
  'pressSequentially',
  'reload',
  'route',
  'routeFromHAR',
  'scrollTo',
  'selectOption',
  'selectText',
  'setChecked',
  'setContent',
  'setExtraHTTPHeaders',
  'setGeolocation',
  'setInputFiles',
  'setOffline',
  'setViewportSize',
  'tap',
  'type',
  'uncheck',
  'unroute',
  'unrouteAll',
]);

const ACTIONS_ONLY_ON = [
  {
    receivers: new Set(['clock']),
    methods: new Set(['fastForward', 'install', 'pauseAt', 'resume', 'runFor', 'setFixedTime', 'setSystemTime']),
  },
  { receivers: new Set(['keyboard', 'mouse', 'touchscreen']), methods: new Set(['down', 'move', 'up', 'wheel']) },
  { receivers: new Set(['api', 'request', 'staffMember']), methods: new Set(['delete', 'patch', 'post', 'put']) },
  { receivers: new Set(['cdp', 'session', 'touch']), methods: new Set(['send']) },
];

export const SHARED_ACTION_HELPERS = new Set([
  'addClosedSpecialDay',
  'addDepartment',
  'addRole',
  'addRoleToDepartment',
  'addRotaRow',
  'addShift',
  'addShiftNeed',
  'addSpecialDay',
  'addStaffMember',
  'addUnavailableDate',
  'addUnavailableEveryWeek',
  'ageResetLinkByTwoHours',
  'answerGovUkWith',
  'archiveRole',
  'asTheOwner',
  'askForCoverAsStaffMember',
  'changeShift',
  'clickWeekLinkWithoutWaiting',
  'createUnconfirmedUser',
  'createVenue',
  'deleteShift',
  'describeOnPhones',
  'dragFinger',
  'expectHelpOverview',
  'expectHelpScreenshot',
  'fastForwardOnceApiIsIdle',
  'giveManagerAccess',
  'goBackOnline',
  'goToWeek',
  'logIn',
  'markSeenAsStaffMember',
  'mostToastsShownWhileTimePasses',
  'moveRole',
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
  'publishWeek',
  'releaseHeldStub',
  'putVenueOnPlan',
  'removeManagerAccess',
  'removeManagerAccessTo',
  'removeManagerFromVenue',
  'resizeWindow',
  'setCloseDownTime',
  'setDepartmentHours',
  'setOpeningHours',
  'setStaffMemberHours',
  'setStaffMemberRoles',
  'setUpPhoneRota',
  'signInOwner',
  'signOutEverywhere',
  'signUpManager',
  'signUpOwner',
  'signedInDevice',
  'startJourneyCoverage',
  'supabaseOwnResetLink',
  'swipeAcross',
  'takeBackCoverAsStaffMember',
  'thisWeekShownTo',
]);

const WRITING_METHODS = new Set(['DELETE', 'PATCH', 'POST', 'PUT']);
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

function nameOf(node: CallNode['callee']) {
  if (node.type === 'Identifier') {
    return node.name;
  }
  return node.type === 'MemberExpression' && node.property.type === 'Identifier' ? node.property.name : undefined;
}

function isReadingProtocolCall([first]: CallNode['arguments']) {
  return first?.type === 'Literal' && typeof first.value === 'string' && /\.get[A-Z]/.test(first.value);
}

function isWritingFetch({ callee, arguments: parameters }: CallNode) {
  const options = parameters[1];
  if (callee.type !== 'Identifier' || callee.name !== 'fetch' || options?.type !== 'ObjectExpression') {
    return false;
  }
  return options.properties.some(
    (property) =>
      property.type === 'Property' &&
      property.key.type === 'Identifier' &&
      property.key.name === 'method' &&
      property.value.type === 'Literal' &&
      WRITING_METHODS.has(String(property.value.value)),
  );
}

function isPageAction({ callee, arguments: parameters }: CallNode) {
  if (callee.type !== 'MemberExpression' || callee.property.type !== 'Identifier') {
    return false;
  }
  const method = callee.property.name;
  if (method === 'send' && isReadingProtocolCall(parameters)) {
    return false;
  }
  const receiver = callee.object.type === 'Super' ? undefined : nameOf(callee.object);
  return (
    PAGE_ACTIONS.has(method) ||
    ACTIONS_ONLY_ON.some(({ receivers, methods }) => methods.has(method) && receivers.has(receiver ?? ''))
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
            isPageAction(node) ||
            isWritingFetch(node) ||
            (node.callee.type === 'Identifier' && SHARED_ACTION_HELPERS.has(node.callee.name))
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
