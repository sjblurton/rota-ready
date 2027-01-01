import { builtinRules } from 'eslint/use-at-your-own-risk';

const coreRestrictedSyntax = builtinRules.get('no-restricted-syntax');
if (!coreRestrictedSyntax) {
  throw new Error('ESLint no longer exports no-restricted-syntax');
}

export const restrictedSyntaxCopy = { rules: { 'no-restricted-syntax': coreRestrictedSyntax } };
