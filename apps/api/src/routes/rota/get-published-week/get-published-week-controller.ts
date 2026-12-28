import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { getPublishedWeekContract } from './get-published-week-contract.js';
import type { GetPublishedWeekService } from './get-published-week-service.js';

export function getPublishedWeekController(getPublishedWeek: GetPublishedWeekService) {
  return handlerFor(getPublishedWeekContract, async ({ venue }) => reply(await getPublishedWeek(venue.id)));
}
