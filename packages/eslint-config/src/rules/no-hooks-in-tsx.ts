import type { Rule } from 'eslint';
import { type FunctionOrVariable, namedFunctionOf } from './named-function.ts';

const isHookName = (name: string) => /^use[A-Z0-9]/.test(name);

export const noHooksInTsx: Rule.RuleModule = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      hookInTsx:
        "A .tsx file defines no hooks. Move {{name}} into a .ts file: a private one goes in the item's folder (ADR-0018).",
    },
  },
  create(context) {
    function check(node: FunctionOrVariable) {
      const named = namedFunctionOf(node);
      if (named && isHookName(named.name)) {
        context.report({ node, messageId: 'hookInTsx', data: { name: named.name } });
      }
    }
    return { FunctionDeclaration: check, VariableDeclarator: check };
  },
};
