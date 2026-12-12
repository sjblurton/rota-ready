import type { Request, Response } from 'express';
import type { User } from '#src/generated/prisma/client.js';
import { toVenue, type CanAskAboutThisWeek } from '#src/features/venues/venue-response.js';
import type { ListVenuesService } from './list-venues-service.js';

export function listVenuesController(listVenues: ListVenuesService, canAskAboutThisWeek: CanAskAboutThisWeek) {
  return async (_req: Request, res: Response, user: User) => {
    const list = await listVenues(user.id);
    res.json(list.map((venue) => toVenue(venue, canAskAboutThisWeek)));
  };
}
