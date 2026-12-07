import { addedUnavailableEveryWeekSchema, apiErrorCode, unavailableEveryWeekRequestSchema, unavailableEveryWeekSchema } from '@rota-ready/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { VenueMemberLocals, VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { StaffMemberKey } from '#src/features/staff-members/staff-member-data.js';
import type { UnavailableEveryWeekKey } from './unavailable-every-week-data.js';
import type { UnavailableEveryWeekService } from './unavailable-every-week-service.js';

const idSchema = z.uuid();

function idOrReject(res: Response<unknown, VenueMemberLocals>, id: string): string | undefined {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) {
    sendError(res, apiErrorCode.not_found);
    return undefined;
  }
  return parsed.data;
}

function staffMemberKeyOrReject(
  res: Response<unknown, VenueMemberLocals>,
  staffMemberId: string,
): StaffMemberKey | undefined {
  const id = idOrReject(res, staffMemberId);
  return id === undefined ? undefined : { id, venueId: res.locals.venue.id };
}

function unavailableEveryWeekKeyOrReject(
  res: Response<unknown, VenueMemberLocals>,
  { staffMemberId, unavailableEveryWeekId }: { staffMemberId: string; unavailableEveryWeekId: string },
): UnavailableEveryWeekKey | undefined {
  const staffMemberKey = staffMemberKeyOrReject(res, staffMemberId);
  if (!staffMemberKey) return undefined;
  const id = idOrReject(res, unavailableEveryWeekId);
  return id === undefined ? undefined : { id, staffMemberId: staffMemberKey.id, venueId: staffMemberKey.venueId };
}

export function unavailableEveryWeekController(unavailableEveryWeek: UnavailableEveryWeekService) {
  const listUnavailableEveryWeek: VenueRequestHandler<object> = async (_req, res) => {
    const list = await unavailableEveryWeek.list(res.locals.venue.id);
    res.json(list.map((entry) => unavailableEveryWeekSchema.parse(entry)));
  };

  const addUnavailableEveryWeek: VenueRequestHandler<{ staffMemberId: string }> = async (req, res) => {
    const request = parseBody(unavailableEveryWeekRequestSchema, req.body, res);
    if (!request) return;
    const staffMemberKey = staffMemberKeyOrReject(res, req.params.staffMemberId);
    if (!staffMemberKey) return;
    const result = await unavailableEveryWeek.add(staffMemberKey, request, res.locals.venue.timeZone);
    if (!result.ok) return sendError(res, result.code);
    res.status(201).json(addedUnavailableEveryWeekSchema.parse(result.unavailableEveryWeek));
  };

  const removeUnavailableEveryWeek: VenueRequestHandler<{
    staffMemberId: string;
    unavailableEveryWeekId: string;
  }> = async (req, res) => {
    const key = unavailableEveryWeekKeyOrReject(res, req.params);
    if (!key) return;
    const result = await unavailableEveryWeek.remove(key);
    if (!result.ok) return sendError(res, result.code);
    res.status(204).end();
  };

  return { listUnavailableEveryWeek, addUnavailableEveryWeek, removeUnavailableEveryWeek };
}
