import { apiErrorCode } from '@rota-ready/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { sendError } from '#src/lib/http-errors.js';
import type { VenueMemberLocals } from '#src/features/venues/require-venue-member.js';
import type { StaffMemberKey } from '#src/features/staff-members/staff-member-data.js';

const idSchema = z.uuid();

export function idOrReject(res: Response<unknown, VenueMemberLocals>, id: string): string | undefined {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) {
    sendError(res, apiErrorCode.not_found);
    return undefined;
  }
  return parsed.data;
}

export function staffMemberKeyOrReject(
  res: Response<unknown, VenueMemberLocals>,
  staffMemberId: string,
): StaffMemberKey | undefined {
  const id = idOrReject(res, staffMemberId);
  return id === undefined ? undefined : { id, venueId: res.locals.venue.id };
}
