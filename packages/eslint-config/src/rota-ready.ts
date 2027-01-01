import { defineConfig } from 'eslint/config';
import { codeStylePlugin } from './code-style-plugin.ts';
import { apiLayers } from './configs/api-layers.ts';
import { base } from './configs/base.ts';
import { deepNesting } from './configs/deep-nesting.ts';
import { domLookups } from './configs/dom-lookups.ts';
import { elseIf } from './configs/else-if.ts';
import { i18n } from './configs/i18n.ts';
import { jsxA11y } from './configs/jsx-a11y.ts';
import { maxParams } from './configs/max-params.ts';
import { namedValues } from './configs/named-values.ts';
import { playwrightRules } from './configs/playwright.ts';
import { prismaSets } from './configs/prisma-sets.ts';
import { privateFolders } from './configs/private-folders.ts';
import { sharedFolders } from './configs/shared-folders.ts';
import { signatureTypes } from './configs/signature-types.ts';
import { reactHooksRules } from './configs/react-hooks.ts';
import { reactEffectsRules } from './configs/react-effects.ts';
import { tanstackQueryRules } from './configs/tanstack-query.ts';
import { tests } from './configs/tests.ts';
import { unicorn } from './configs/unicorn.ts';
import { webItems } from './configs/web-items.ts';

export function rotaReady({ root }: { root: string }) {
  return defineConfig([
    base(root, codeStylePlugin(root)),
    unicorn,
    namedValues,
    prismaSets,
    deepNesting,
    elseIf,
    maxParams,
    signatureTypes,
    tests,
    apiLayers,
    reactHooksRules,
    reactEffectsRules,
    jsxA11y,
    webItems,
    domLookups,
    i18n,
    privateFolders,
    sharedFolders,
    playwrightRules,
    tanstackQueryRules,
  ]);
}
