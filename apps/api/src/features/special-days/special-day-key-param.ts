import { apiErrorCode } from '@rota-ready/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { sendError } from '#src/lib/http-errors.js';
import type { VenueMemberLocals, VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { SpecialDayKey } from './special-day-service.js';

export type SpecialDayRequestHandler = VenueRequestHandler<{ specialDayId: string }>;

const specialDayIdSchema = z.uuid();

export function specialDayKeyOrReject(
  res: Response<unknown, VenueMemberLocals>,
  specialDayId: string,
): SpecialDayKey | undefined {
  const id = specialDayIdSchema.safeParse(specialDayId);
  if (!id.success) {
    sendError(res, apiErrorCode.not_found);
    return undefined;
  }
  return { id: id.data, venue: res.locals.venue };
}
