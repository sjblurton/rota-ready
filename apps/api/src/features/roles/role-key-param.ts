import { apiErrorCode } from '@rota-ready/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { sendError } from '#src/lib/http-errors.js';
import type { VenueMemberLocals, VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { RoleKey } from './role-key.js';

export type RoleRequestHandler = VenueRequestHandler<{ roleId: string }>;

const roleIdSchema = z.uuid();

export function roleKeyOrReject(res: Response<unknown, VenueMemberLocals>, roleId: string): RoleKey | undefined {
  const id = roleIdSchema.safeParse(roleId);
  if (!id.success) {
    sendError(res, apiErrorCode.not_found);
    return undefined;
  }
  return { id: id.data, venueId: res.locals.venue.id };
}
