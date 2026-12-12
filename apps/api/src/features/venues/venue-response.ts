import { venueSchema } from '@rota-ready/shared';
import type { Plan, Venue } from '#src/generated/prisma/client.js';

export type CanAskAboutThisWeek = (venue: { plan: Plan }) => boolean;

export function toVenue({ id, name, timeZone, plan }: Venue, canAskAboutThisWeek: CanAskAboutThisWeek) {
  return venueSchema.parse({
    id,
    name,
    timeZone,
    plan,
    canAskAboutThisWeek: canAskAboutThisWeek({ plan }),
  });
}
