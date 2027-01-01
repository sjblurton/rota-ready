import type { TSESTree } from '@typescript-eslint/utils';
import type { Rule } from 'eslint';
import { classStringListeners } from './class-strings.ts';

const bracketedTextSize =
  /(?:^|[\s:!])(?:text-\[(?:length:)?|\[font-size:)(?:-?\.?\d|(?:calc|clamp|min|max)\(|(?<=length:)var\()[^\s\]]*\]/;

export const noBracketedTextSize: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      bracketedSize:
        "'{{found}}' sets a text size in brackets. Use the nearest named size: text-xs (12 px), text-sm (14), text-base (16), text-lg (18), text-xl (20), text-2xl (24) or larger (docs/building-ui/looks.md, Text size and sizes).",
    },
  },
  create(context) {
    function check({ loc }: TSESTree.Node, text: string) {
      const found = bracketedTextSize.exec(text)?.[0].replace(/^[\s:!]/, '');
      if (found) {
        context.report({ loc, messageId: 'bracketedSize', data: { found } });
      }
    }
    return classStringListeners(check);
  },
};
