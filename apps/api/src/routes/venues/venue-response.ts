import { venueSchema } from '@rota-ready/shared';
import type { Plan, Venue } from '#src/generated/prisma/client.js';

type VenueCheck = (venue: { plan: Plan }) => boolean;

export interface VenueFeatures {
  canAskAboutThisWeek: VenueCheck;
  canDraftRota: VenueCheck;
}

export function toVenue({ id, name, timeZone, plan }: Venue, features: VenueFeatures) {
  return venueSchema.parse({
    id,
    name,
    timeZone,
    plan,
    canAskAboutThisWeek: features.canAskAboutThisWeek({ plan }),
    canDraftRota: features.canDraftRota({ plan }),
  });
}
