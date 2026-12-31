import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { getStaffLinkRotaContract } from './get-staff-link-rota-contract.js';
import type { GetStaffLinkRotaService } from './get-staff-link-rota-service.js';

export function getStaffLinkRotaController(getStaffLinkRota: GetStaffLinkRotaService) {
  return handlerFor(getStaffLinkRotaContract, async ({ staffMember, params }) => {
    const found = await getStaffLinkRota(staffMember, params);
    if (!found.ok) {
      return found;
    }
    return reply(found.rota);
  });
}
