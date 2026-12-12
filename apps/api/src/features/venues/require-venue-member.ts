import { apiErrorCode } from '@rota-ready/shared';
import type { Request, RequestHandler } from 'express';
import { z } from 'zod';
import type { AuthConfig } from '#src/lib/auth.js';
import type { Db } from '#src/lib/db.js';
import { sendError } from '#src/lib/http-errors.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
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

export async function venueMemberOf(
  req: Request,
  config: AuthConfig,
  db: Db,
  venues: VenueService,
): Promise<{ ok: true; member: VenueMemberLocals } | Refused<'unauthorized' | 'forbidden' | 'not_found'>> {
  const found = await signedInUserOf(req, config, db);
  if (!found.ok) return found;
  const venueId = venueIdSchema.safeParse(req.params.venueId);
  const membership = venueId.success ? await venues.membershipOf(found.user.id, venueId.data) : null;
  if (!membership) return refuse(apiErrorCode.not_found);
  return { ok: true, member: { venue: membership.venue, userId: found.user.id } };
}

export function requireVenueMember(config: AuthConfig, db: Db, venues: VenueService): VenueRequestHandler {
  return async (req, res, next) => {
    const found = await venueMemberOf(req, config, db, venues);
    if (!found.ok) {
      sendError(res, found.code);
      return;
    }
    res.locals.venue = found.member.venue;
    res.locals.userId = found.member.userId;
    next();
  };
}
