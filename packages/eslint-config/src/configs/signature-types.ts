import { defineConfig } from 'eslint/config';
import { testFiles } from './base.ts';
import { restrictedSyntaxCopy } from './restricted-syntax-copy.ts';

const noFieldsInSignature = {
  selector: ':function > .params TSTypeLiteral[members.length>1]',
  message:
    'Two or more fields get a named type above the function, not one typed inside its brackets: <FunctionName>Arguments, or <Component>Props for a component. Use an existing type when one fits.',
};

export const signatureTypes = defineConfig([
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    ignores: testFiles,
    plugins: { 'no-fields-in-signature': restrictedSyntaxCopy },
    rules: {
      'no-fields-in-signature/no-restricted-syntax': ['error', noFieldsInSignature],
    },
  },
]);
