import type { Venue } from '#src/generated/prisma/client.js';

export function createGetVenueService() {
  return function getVenue(venue: Venue): Venue {
    return venue;
  };
}

export type GetVenueService = ReturnType<typeof createGetVenueService>;
