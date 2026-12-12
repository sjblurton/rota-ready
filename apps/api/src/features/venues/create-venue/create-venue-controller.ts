import { createVenueRequestSchema } from '@rota-ready/shared';
import type { Request, Response } from 'express';
import type { User } from '#src/generated/prisma/client.js';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import { toVenue, type CanAskAboutThisWeek } from '#src/features/venues/venue-response.js';
import type { CreateVenueService } from './create-venue-service.js';

export function createVenueController(createVenue: CreateVenueService, canAskAboutThisWeek: CanAskAboutThisWeek) {
  return async (req: Request, res: Response, user: User) => {
    const body = parseBody(createVenueRequestSchema, req.body, res);
    if (!body) return;
    const result = await createVenue(user.id, body);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.status(201).json(toVenue(result.venue, canAskAboutThisWeek));
  };
}
