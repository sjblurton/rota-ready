import { defineConfig } from 'eslint/config';
import { restrictedSyntaxCopy } from './restricted-syntax-copy.ts';

const noElseIfSyntax = {
  selector: 'IfStatement > IfStatement.alternate',
  message:
    'No else if: give each case its own if with braces that returns (or continues the loop), or look the case up.',
};

export const elseIf = defineConfig([
  {
    plugins: { 'no-else-if': restrictedSyntaxCopy },
    rules: {
      'no-else-if/no-restricted-syntax': ['error', noElseIfSyntax],
      'no-lonely-if': 'error',
    },
  },
]);
