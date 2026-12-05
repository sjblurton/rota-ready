import {
  createVenueRequestSchema,
  DEFAULT_CLOSE_DOWN_MINUTES,
  updateVenueRequestSchema,
  venueSchema,
} from '@rota-ready/shared';
import type { Request, Response } from 'express';
import type { Plan, User } from '#src/generated/prisma/client.js';
import type { VenueWithCloseDown } from './venue-data.js';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { VenueRequestHandler } from './require-venue-member.js';
import type { VenueService } from './venue-service.js';

export function venueController(
  venues: VenueService,
  canAskAboutThisWeek: (venue: { plan: Plan }) => boolean,
) {
  function toVenue({ id, name, timeZone, plan, departments: [first] }: VenueWithCloseDown) {
    return venueSchema.parse({
      id,
      name,
      timeZone,
      plan,
      canAskAboutThisWeek: canAskAboutThisWeek({ plan }),
      closeDownMinutes: first?.closeDownMinutes ?? DEFAULT_CLOSE_DOWN_MINUTES,
    });
  }

  async function createVenue(req: Request, res: Response, user: User) {
    const body = parseBody(createVenueRequestSchema, req.body, res);
    if (!body) return;
    const result = await venues.create(user.id, body);
    if (!result.ok) return sendError(res, result.code);
    res.status(201).json(toVenue(result.venue));
  }

  async function listVenues(_req: Request, res: Response, user: User) {
    const list = await venues.listFor(user.id);
    res.json(list.map(toVenue));
  }

  const getVenue: VenueRequestHandler = (_req, res) => {
    res.json(toVenue(res.locals.venue));
  };

  const updateVenue: VenueRequestHandler = async (req, res) => {
    const body = parseBody(updateVenueRequestSchema, req.body, res);
    if (!body) return;
    res.json(toVenue(await venues.update(res.locals.venue.id, body)));
  };

  return { createVenue, listVenues, getVenue, updateVenue };
}
