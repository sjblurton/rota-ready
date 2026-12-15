import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { getVenueUsageContract } from './get-venue-usage-contract.js';
import type { GetVenueUsageService } from './get-venue-usage-service.js';

export function getVenueUsageController(getVenueUsage: GetVenueUsageService) {
  return handlerFor(getVenueUsageContract, async ({ params }) => {
    const usage = await getVenueUsage(params.venueId);
    return usage.ok ? reply(usage.summary) : usage;
  });
}
