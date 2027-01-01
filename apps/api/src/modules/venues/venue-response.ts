import { staffAppOf, venueSchema, type MemberRole, type Plan } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';

type VenueCheck = (venue: { plan: Plan }) => boolean;

export interface VenueFeatures {
  canDraftRota: VenueCheck;
}

export function toVenue(venue: Venue, features: VenueFeatures, role: MemberRole) {
  const { id, name, timeZone, plan } = venue;
  return venueSchema.parse({
    id,
    name,
    timeZone,
    plan,
    canDraftRota: features.canDraftRota({ plan }),
    memberRole: role,
    staffApp: staffAppOf(venue),
  });
}
