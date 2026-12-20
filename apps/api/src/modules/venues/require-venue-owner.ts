import { apiErrorCode, memberRole } from '@rota-ready/shared';
import type { Request } from 'express';
import { z } from 'zod';
import type { AuthConfig } from '#src/lib/auth.js';
import type { Db } from '#src/lib/db.js';
import { found, refuse } from '#src/lib/service-result.js';
import { signedInUserOf } from '#src/modules/users/require-user.js';
import type { Venue } from '#src/generated/prisma/client.js';
import type { VenueService } from './venue-service.js';

interface VenueOwnerLocals {
  venue: Venue;
  userId: string;
}

const venueIdSchema = z.uuid();

type VenueOwnerOfArguments = {
  req: Request;
  config: AuthConfig;
  db: Db;
  venues: VenueService;
};

export async function venueOwnerOf({ req, config, db, venues }: VenueOwnerOfArguments) {
  const signedIn = await signedInUserOf(req, config, db);
  if (!signedIn.ok) {
    return signedIn;
  }
  const venueId = venueIdSchema.safeParse(req.params.venueId);
  const membership = venueId.success
    ? await venues.membershipOf({ userId: signedIn.user.id, venueId: venueId.data })
    : null;
  if (membership?.role !== memberRole.owner) {
    return refuse(apiErrorCode.not_found);
  }
  const owner: VenueOwnerLocals = { venue: membership.venue, userId: signedIn.user.id };
  return found({ owner });
}
