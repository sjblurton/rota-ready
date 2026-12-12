import { apiErrorCode } from '@rota-ready/shared';
import type { Request, RequestHandler } from 'express';
import { z } from 'zod';
import type { AuthConfig } from '#src/lib/auth.js';
import type { Db } from '#src/lib/db.js';
import { sendError } from '#src/lib/http-errors.js';
import { found, refuse } from '#src/lib/service-result.js';
import { signedInUserOf } from '#src/features/users/require-user.js';
import type { Venue } from '#src/generated/prisma/client.js';
import type { VenueService } from './venue-service.js';

export interface VenueMemberLocals {
  venue: Venue;
  userId: string;
}

export type VenueRequestHandler<Params = { venueId: string }> = RequestHandler<
  Params,
  unknown,
  unknown,
  Request['query'],
  VenueMemberLocals
>;

const venueIdSchema = z.uuid();

export async function venueMemberOf(req: Request, config: AuthConfig, db: Db, venues: VenueService) {
  const signedIn = await signedInUserOf(req, config, db);
  if (!signedIn.ok) return signedIn;
  const venueId = venueIdSchema.safeParse(req.params.venueId);
  const membership = venueId.success ? await venues.membershipOf(signedIn.user.id, venueId.data) : null;
  if (!membership) return refuse(apiErrorCode.not_found);
  const member: VenueMemberLocals = { venue: membership.venue, userId: signedIn.user.id };
  return found({ member });
}

export function requireVenueMember(config: AuthConfig, db: Db, venues: VenueService): VenueRequestHandler {
  return async (req, res, next) => {
    const membership = await venueMemberOf(req, config, db, venues);
    if (!membership.ok) {
      sendError(res, membership.code);
      return;
    }
    res.locals.venue = membership.member.venue;
    res.locals.userId = membership.member.userId;
    next();
  };
}
