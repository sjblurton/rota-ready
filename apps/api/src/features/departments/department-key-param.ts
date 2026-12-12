import { apiErrorCode } from '@rota-ready/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { sendError } from '#src/lib/http-errors.js';
import type { VenueMemberLocals, VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { DepartmentKey } from './department-data.js';

export type DepartmentKeyRequestHandler = VenueRequestHandler<{ departmentId: string }>;

const departmentIdSchema = z.uuid();

export function departmentKeyOrReject(
  res: Response<unknown, VenueMemberLocals>,
  departmentId: string,
): DepartmentKey | undefined {
  const id = departmentIdSchema.safeParse(departmentId);
  if (!id.success) {
    sendError(res, apiErrorCode.not_found);
    return undefined;
  }
  return { id: id.data, venueId: res.locals.venue.id };
}
