import { addedUnavailableDateSchema, apiErrorCode, unavailableDateRequestSchema, unavailableDateSchema } from '@rota-ready/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { VenueMemberLocals, VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { StaffMemberKey } from '#src/features/staff-members/staff-member-data.js';
import type { UnavailableDateKey } from './unavailable-date-data.js';
import type { UnavailableDateService } from './unavailable-date-service.js';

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

function unavailableDateKeyOrReject(
  res: Response<unknown, VenueMemberLocals>,
  { staffMemberId, unavailableDateId }: { staffMemberId: string; unavailableDateId: string },
): UnavailableDateKey | undefined {
  const staffMemberKey = staffMemberKeyOrReject(res, staffMemberId);
  if (!staffMemberKey) return undefined;
  const id = idOrReject(res, unavailableDateId);
  return id === undefined ? undefined : { id, staffMemberId: staffMemberKey.id, venueId: staffMemberKey.venueId };
}

export function unavailableDateController(unavailableDates: UnavailableDateService) {
  const listUnavailableDates: VenueRequestHandler<object> = async (_req, res) => {
    const list = await unavailableDates.list(res.locals.venue.id);
    res.json(list.map((unavailableDate) => unavailableDateSchema.parse(unavailableDate)));
  };

  const addUnavailableDate: VenueRequestHandler<{ staffMemberId: string }> = async (req, res) => {
    const request = parseBody(unavailableDateRequestSchema, req.body, res);
    if (!request) return;
    const staffMemberKey = staffMemberKeyOrReject(res, req.params.staffMemberId);
    if (!staffMemberKey) return;
    const result = await unavailableDates.add(staffMemberKey, request, res.locals.venue.timeZone);
    if (!result.ok) return sendError(res, result.code);
    res.status(201).json(addedUnavailableDateSchema.parse(result.unavailableDate));
  };

  const removeUnavailableDate: VenueRequestHandler<{ staffMemberId: string; unavailableDateId: string }> = async (
    req,
    res,
  ) => {
    const key = unavailableDateKeyOrReject(res, req.params);
    if (!key) return;
    const result = await unavailableDates.remove(key);
    if (!result.ok) return sendError(res, result.code);
    res.status(204).end();
  };

  return { listUnavailableDates, addUnavailableDate, removeUnavailableDate };
}
