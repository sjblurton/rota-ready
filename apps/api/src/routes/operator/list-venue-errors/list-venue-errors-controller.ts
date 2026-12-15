import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { listVenueErrorsContract } from './list-venue-errors-contract.js';
import type { ListVenueErrorsService } from './list-venue-errors-service.js';

export function listVenueErrorsController(listVenueErrors: ListVenueErrorsService) {
  return handlerFor(listVenueErrorsContract, async ({ params }) => {
    const errors = await listVenueErrors(params.venueId);
    return errors.ok ? reply(errors.groups) : errors;
  });
}
