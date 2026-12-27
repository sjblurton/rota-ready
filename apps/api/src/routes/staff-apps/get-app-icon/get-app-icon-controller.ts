import { appIconSvg, appLettersFor } from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { getAppIconContract } from './get-app-icon-contract.js';
import type { GetAppIconService } from './get-app-icon-service.js';

export function getAppIconController(getAppIcon: GetAppIconService) {
  return handlerFor(getAppIconContract, async ({ params }) => {
    const found = await getAppIcon(params.staffMemberId);
    return found.ok ? reply(appIconSvg(appLettersFor(found.venueName))) : found;
  });
}
