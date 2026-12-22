import { busyTimesPathSchema, busyTimesSchema } from '@rota-ready/shared';
import { contract } from '#src/contracts/endpoint.js';

export const getBusyTimesContract = contract({
  method: 'get',
  path: '/api/venues/{venueId}/staff-members/{staffMemberId}/busy-times/{date}',
  access: 'venueEditor',
  summary: 'List when an active Staff Member is working on a day, across every Department',
  description:
    "Every live Shift of theirs that overlaps the Venue's local day or the day after it, so a Shift picker can block the times they cannot be in two places. Each Shift is only an id and its times: no Department, Role or notes, so a Manager learns that the person is busy, not where. The Owner, and a Manager with Can edit on at least one Department, can ask; a Manager with only Can view or No access gets a 404.",
  params: busyTimesPathSchema,
  response: { status: 200, schema: busyTimesSchema },
  errors: { not_found: 404 },
});
