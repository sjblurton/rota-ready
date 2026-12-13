import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { getStaffLinkContract } from './get-staff-link-contract.js';
import type { GetStaffLinkService } from './get-staff-link-service.js';

export function getStaffLinkController(getStaffLink: GetStaffLinkService) {
  return handlerFor(getStaffLinkContract, async ({ venue, params }) => {
    const result = await getStaffLink({ id: params.staffMemberId, venueId: venue.id });
    return result.ok ? reply({ token: result.token }) : result;
  });
}
