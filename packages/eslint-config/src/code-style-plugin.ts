import type { ESLint } from 'eslint';
import { controllerInEndpointFolder } from './rules/controller-in-endpoint-folder.ts';
import { itemFolders } from './rules/item-folders.ts';
import { noComments } from './rules/no-comments.ts';
import { noDirectRoute } from './rules/no-direct-route.ts';
import { noHooksInTsx } from './rules/no-hooks-in-tsx.ts';
import { noNativeDateInput } from './rules/no-native-date-input.ts';
import { noTryInServices } from './rules/no-try-in-services.ts';
import { oneComponentPerFile } from './rules/one-component-per-file.ts';
import { privateChildren } from './rules/private-children.ts';

export function codeStylePlugin(root: string): ESLint.Plugin {
  return {
    rules: {
      'no-comments': noComments,
      'no-native-date-input': noNativeDateInput,
      'private-children': privateChildren(root),
      'item-folders': itemFolders(root),
      'controller-in-endpoint-folder': controllerInEndpointFolder(root),
      'one-component-per-file': oneComponentPerFile,
      'no-direct-route': noDirectRoute,
      'no-hooks-in-tsx': noHooksInTsx,
      'no-try-in-services': noTryInServices,
    },
  };
}
