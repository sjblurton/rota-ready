import type { ESLint } from 'eslint';
import { areaRootHoldsOnlyRouter } from './rules/area-root-holds-only-router.ts';
import { controllerInEndpointFolder } from './rules/controller-in-endpoint-folder.ts';
import { endpointFolderHoldsOnlyLayers } from './rules/endpoint-folder-holds-only-layers.ts';
import { iconButtonHasName } from './rules/icon-button-has-name.ts';
import { itemFolders } from './rules/item-folders.ts';
import { noBracketedPixelSize } from './rules/no-bracketed-pixel-size.ts';
import { noBracketedTextSize } from './rules/no-bracketed-text-size.ts';
import { noBrickClassName } from './rules/no-brick-class-name.ts';
import { noDirectRoute } from './rules/no-direct-route.ts';
import { noHooksInTsx } from './rules/no-hooks-in-tsx.ts';
import { noNativeDateInput } from './rules/no-native-date-input.ts';
import { noOtherLayerUtilities } from './rules/no-other-layer-utils.ts';
import { noRoutesInModules } from './rules/no-routes-in-modules.ts';
import { noSwappableParameters } from './rules/no-swappable-parameters.ts';
import { noTryInServices } from './rules/no-try-in-services.ts';
import { noWeekLinkClick } from './rules/no-week-link-click.ts';
import { oneClassCondition } from './rules/one-class-condition.ts';
import { oneComponentPerFile } from './rules/one-component-per-file.ts';
import { privateChildren } from './rules/private-children.ts';
import { stateUpdaterFunction } from './rules/state-updater-function.ts';
import { sharedSourceLayout } from './rules/shared-source-layout.ts';
import { testPlacement } from './rules/test-placement.ts';

export function codeStylePlugin(root: string): ESLint.Plugin {
  return {
    rules: {
      'icon-button-has-name': iconButtonHasName,
      'no-native-date-input': noNativeDateInput,
      'no-brick-class-name': noBrickClassName,
      'no-bracketed-text-size': noBracketedTextSize,
      'no-bracketed-pixel-size': noBracketedPixelSize,
      'private-children': privateChildren(root),
      'item-folders': itemFolders(root),
      'controller-in-endpoint-folder': controllerInEndpointFolder(root),
      'area-root-holds-only-router': areaRootHoldsOnlyRouter(root),
      'endpoint-folder-holds-only-layers': endpointFolderHoldsOnlyLayers(root),
      'test-placement': testPlacement(root),
      'no-other-layer-utils': noOtherLayerUtilities(root),
      'shared-source-layout': sharedSourceLayout(root),
      'no-routes-in-modules': noRoutesInModules(root),
      'one-component-per-file': oneComponentPerFile,
      'one-class-condition': oneClassCondition,
      'no-direct-route': noDirectRoute,
      'no-hooks-in-tsx': noHooksInTsx,
      'no-try-in-services': noTryInServices,
      'no-week-link-click': noWeekLinkClick,
      'no-swappable-parameters': noSwappableParameters,
      'state-updater-function': stateUpdaterFunction,
    },
  };
}
