import { apiErrorCode, shiftRequestSchema, shiftSchema, type ApiErrorCode } from '@rota-ready/shared';
import type { Response } from 'express';
import { z } from 'zod';
import type { RotaStatus } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { Refused } from '#src/lib/service-result.js';
import type { DepartmentRequestHandler } from '#src/features/departments/require-department.js';
import type { RotaRequestHandler } from './rota-controller.js';
import type { NotifiedShiftTimes, ShiftWithRole } from './shift-data.js';
import { notificationOf } from './shift-notification.js';
import type { OverlapInOtherDepartment, ShiftService } from './shift-service.js';

type ShiftRequestHandler = DepartmentRequestHandler<{ weekStart: string; shiftId: string }>;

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
    departmentId,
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
    departmentId,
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
  { noCloseTime, notFollowingClose }: { noCloseTime: boolean; notFollowingClose: boolean },
) {
  return shiftSchema.parse({
    ...shiftFields(shift, now),
    changed: notificationOf(shift, rotaStatus).changed,
    noCloseTime,
    ...(notFollowingClose && { notFollowingClose }),
  });
}

function toSavedShift(shift: ShiftWithRole, rotaStatus: RotaStatus, now: Date) {
  return toShift(shift, rotaStatus, now, { noCloseTime: false, notFollowingClose: false });
}

export function toRemovedShift({
  id,
  staffMemberId,
  startsAt,
  endsAt,
  untilClose,
}: NotifiedShiftTimes & { id: string }) {
  return { id, staffMemberId, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), untilClose };
}

function sendShiftRefusal(res: Response, refused: Refused<ApiErrorCode> | OverlapInOtherDepartment) {
  if (!('otherDepartmentShift' in refused)) {
    sendError(res, refused.code);
    return;
  }
  const { department, startsAt, endsAt, untilClose } = refused.otherDepartmentShift;
  sendError(res, refused.code, {
    otherDepartmentShift: { department, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), untilClose },
  });
}

export function shiftController(shifts: ShiftService, clock: Clock) {
  const addShift: RotaRequestHandler = async (req, res) => {
    const request = parseBody(shiftRequestSchema, req.body, res);
    if (!request) return;
    const result = await shifts.add(res.locals.venue, req.params.weekStart, request);
    if (!result.ok) {
      sendShiftRefusal(res, result);
      return;
    }
    res.status(201).json(toSavedShift(result.shift, result.rotaStatus, clock.now()));
  };

  const editShift: ShiftRequestHandler = async (req, res) => {
    const request = parseBody(shiftRequestSchema, req.body, res);
    if (!request) return;
    const id = shiftIdSchema.safeParse(req.params.shiftId);
    if (!id.success) {
      sendError(res, apiErrorCode.not_found);
      return;
    }
    const { venue, department } = res.locals;
    const result = await shifts.edit(venue, department, req.params.weekStart, id.data, request);
    if (!result.ok) {
      sendShiftRefusal(res, result);
      return;
    }
    res.json(toSavedShift(result.shift, result.rotaStatus, clock.now()));
  };

  const deleteShift: ShiftRequestHandler = async (req, res) => {
    const id = shiftIdSchema.safeParse(req.params.shiftId);
    if (!id.success) {
      sendError(res, apiErrorCode.not_found);
      return;
    }
    const result = await shifts.delete(res.locals.department, req.params.weekStart, id.data);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.status(204).end();
  };

  return { addShift, editShift, deleteShift };
}
