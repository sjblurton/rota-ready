import { venueSchema, type MemberRole } from '@rota-ready/shared';
import type { Plan, Venue } from '#src/generated/prisma/client.js';

type VenueCheck = (venue: { plan: Plan }) => boolean;

export interface VenueFeatures {
  canDraftRota: VenueCheck;
}

export function toVenue({ id, name, timeZone, plan }: Venue, features: VenueFeatures, role: MemberRole) {
  return venueSchema.parse({
    id,
    name,
    timeZone,
    plan,
    canDraftRota: features.canDraftRota({ plan }),
    memberRole: role,
  });
}
