import { apiErrorCode } from '@rota-ready/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { sendError } from '#src/lib/http-errors.js';
import type { VenueMemberLocals, VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { StaffMemberKey } from './staff-member-data.js';

export type StaffMemberRequestHandler = VenueRequestHandler<{ staffMemberId: string }>;

const staffMemberIdSchema = z.uuid();

export function staffMemberKeyOrReject(
  res: Response<unknown, VenueMemberLocals>,
  staffMemberId: string,
): StaffMemberKey | undefined {
  const id = staffMemberIdSchema.safeParse(staffMemberId);
  if (!id.success) {
    sendError(res, apiErrorCode.not_found);
    return undefined;
  }
  return { id: id.data, venueId: res.locals.venue.id };
}
