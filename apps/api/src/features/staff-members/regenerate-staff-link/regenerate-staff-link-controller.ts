import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { regenerateStaffLinkContract } from './regenerate-staff-link-contract.js';
import type { RegenerateStaffLinkService } from './regenerate-staff-link-service.js';

export function regenerateStaffLinkController(regenerateStaffLink: RegenerateStaffLinkService) {
  return handlerFor(regenerateStaffLinkContract, async ({ venue, params }) => {
    const result = await regenerateStaffLink({ id: params.staffMemberId, venueId: venue.id });
    return result.ok ? reply({ token: result.token }) : result;
  });
}
