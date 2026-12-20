import type { Rule } from 'eslint';
import { type FunctionOrVariable, namedFunctionOf } from './named-function.ts';

const doesStartWithCapital = (name: string) => /^[A-Z]/.test(name);

interface Component {
  name: string;
  node: FunctionOrVariable;
}

export const oneComponentPerFile: Rule.RuleModule = {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      secondComponent:
        "A .tsx file holds one component. Move {{name}} into its own file: a private one goes in the item's folder (ADR-0018).",
    },
  },
  create(context) {
    const candidates = new Map<object, Component>();
    const components = new Set<Component>();
    function register(node: FunctionOrVariable) {
      const named = namedFunctionOf(node);
      if (named && doesStartWithCapital(named.name)) {
        candidates.set(named.fn, { name: named.name, node });
      }
    }
    function markEnclosingComponents(node: Rule.Node) {
      for (const ancestor of context.sourceCode.getAncestors(node)) {
        const candidate = candidates.get(ancestor);
        if (candidate) {
          components.add(candidate);
        }
      }
    }
    const startOf = ({ node }: Component) => context.sourceCode.getRange(node)[0];

    return {
      FunctionDeclaration: register,
      VariableDeclarator: register,
      JSXElement: markEnclosingComponents,
      JSXFragment: markEnclosingComponents,
      'Program:exit'() {
        const inSourceOrder = [...components].toSorted((a, b) => startOf(a) - startOf(b));
        for (const { name, node } of inSourceOrder.slice(1)) {
          context.report({ node, messageId: 'secondComponent', data: { name } });
        }
      },
    };
  },
};
