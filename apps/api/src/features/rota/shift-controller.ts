import { apiErrorCode, shiftRequestSchema, shiftSchema } from '@rota-ready/shared';
import { z } from 'zod';
import type { RotaStatus, Shift } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { RotaRequestHandler } from './rota-controller.js';
import type { ShiftWithRole } from './shift-data.js';
import { isChangedShift, notifiedTimesOf, type ShiftService } from './shift-service.js';

type ShiftRequestHandler = VenueRequestHandler<{ weekStart: string; shiftId: string }>;

const shiftIdSchema = z.uuid();

export function shiftFields(
  {
    id,
    staffMemberId,
    startsAt,
    endsAt,
    untilClose,
    roleId,
    role,
    notes,
    response,
    declineReason,
  }: ShiftWithRole,
  now: Date,
) {
  return {
    id,
    staffMemberId,
    startsAt: startsAt.toISOString(),
    endsAt: endsAt.toISOString(),
    untilClose,
    roleId,
    role: role.name,
    notes,
    response,
    declineReason,
    started: startsAt <= now,
  };
}

export function toShift(
  shift: ShiftWithRole,
  rotaStatus: RotaStatus,
  now: Date,
  noCloseTime: boolean,
) {
  return shiftSchema.parse({
    ...shiftFields(shift, now),
    changed: isChangedShift(shift, rotaStatus),
    noCloseTime,
  });
}

function toSavedShift(shift: ShiftWithRole, rotaStatus: RotaStatus, now: Date) {
  return toShift(shift, rotaStatus, now, false);
}

export function toRemovedShift(shift: Shift) {
  const notified = notifiedTimesOf(shift);
  return {
    id: shift.id,
    staffMemberId: notified?.staffMemberId,
    startsAt: notified?.startsAt.toISOString(),
    endsAt: notified?.endsAt.toISOString(),
    untilClose: notified?.untilClose,
  };
}

export function shiftController(shifts: ShiftService, clock: Clock) {
  const addShift: RotaRequestHandler = async (req, res) => {
    const request = parseBody(shiftRequestSchema, req.body, res);
    if (!request) return;
    const result = await shifts.add(res.locals.venue, req.params.weekStart, request);
    if (!result.ok) return sendError(res, result.code);
    res.status(201).json(toSavedShift(result.shift, result.rotaStatus, clock.now()));
  };

  const editShift: ShiftRequestHandler = async (req, res) => {
    const request = parseBody(shiftRequestSchema, req.body, res);
    if (!request) return;
    const id = shiftIdSchema.safeParse(req.params.shiftId);
    if (!id.success) return sendError(res, apiErrorCode.not_found);
    const result = await shifts.edit(res.locals.venue, req.params.weekStart, id.data, request);
    if (!result.ok) return sendError(res, result.code);
    res.json(toSavedShift(result.shift, result.rotaStatus, clock.now()));
  };

  const deleteShift: ShiftRequestHandler = async (req, res) => {
    const id = shiftIdSchema.safeParse(req.params.shiftId);
    if (!id.success) return sendError(res, apiErrorCode.not_found);
    const result = await shifts.delete(res.locals.venue.id, req.params.weekStart, id.data);
    if (!result.ok) return sendError(res, result.code);
    res.status(204).end();
  };

  return { addShift, editShift, deleteShift };
}
