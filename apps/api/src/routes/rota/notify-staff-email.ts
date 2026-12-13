import { firstNameOf, formatLocalDate } from '@rota-ready/shared';
import type { StaffMember, Venue } from '#src/generated/prisma/client.js';

export function staffLinkEmailDetails(venue: Venue, weekStart: string, staffMember: StaffMember) {
  return {
    firstName: firstNameOf(staffMember.name),
    venueName: venue.name,
    week: formatLocalDate(weekStart, { withYear: true }),
  };
}
