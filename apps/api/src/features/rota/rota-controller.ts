import { z } from 'zod';
import {
  apiErrorCode,
  byStaffMemberName,
  copyLastWeekResultSchema,
  newRotaRowSchema,
  notifiedBy,
  publishResultSchema,
  rotaRowSchema,
  rotaSchema,
  rotaStatusesSchema,
  restRule,
  sendUpdatesResultSchema,
  shiftUpdateKind,
  type ShownShiftTimes,
  type ShiftUpdate as ShiftUpdateResponse,
} from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { DepartmentLocals, DepartmentRequestHandler } from '#src/features/departments/require-department.js';
import type { RotaCloses, RotaService, ShiftUpdate, StaffMemberToUpdate } from './rota-service.js';
import type { RestWarning } from './shift-warnings.js';
import type {
  NotifyResult,
  StaffLinkEmailResult,
  StaffMemberWithStaffLink,
  StaffMemberToNotify,
} from './notify-staff-service.js';
import { toRemovedShift, toShift } from './shift-controller.js';

export type RotaRequestHandler = DepartmentRequestHandler<{ weekStart: string }>;

type RowRequestHandler = DepartmentRequestHandler<{ weekStart: string; staffMemberId: string }>;

const staffMemberIdSchema = z.uuid();

function toStaffMemberToNotify({ staffMember: { id, name }, staffLinkToken }: StaffMemberWithStaffLink) {
  return { staffMemberId: id, name, staffLinkToken };
}

function toShiftTimes({ startsAt, endsAt, untilClose }: ShownShiftTimes) {
  return { startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), untilClose };
}

function toShiftUpdate(update: ShiftUpdate): ShiftUpdateResponse {
  if (update.kind === shiftUpdateKind.changed) {
    return { kind: update.kind, ...toShiftTimes(update.times), previous: toShiftTimes(update.previous) };
  }
  return { kind: update.kind, ...toShiftTimes(update.times) };
}

function toEmails(emails: StaffLinkEmailResult[]) {
  return emails
    .map(({ staffMember: { id, name }, status }) => ({ staffMemberId: id, name, status }))
    .sort(byStaffMemberName);
}

function toPublishResult(result: NotifyResult<StaffMemberToNotify>) {
  if (result.notifiedBy === notifiedBy.rota_ready) {
    return publishResultSchema.parse({ notifiedBy: result.notifiedBy, emails: toEmails(result.emails) });
  }
  return publishResultSchema.parse({
    notifiedBy: result.notifiedBy,
    staffMembers: result.staffMembers.map(toStaffMemberToNotify).sort(byStaffMemberName),
  });
}

function toSendUpdatesResult(result: NotifyResult<StaffMemberToUpdate>) {
  if (result.notifiedBy === notifiedBy.rota_ready) {
    return sendUpdatesResultSchema.parse({ notifiedBy: result.notifiedBy, emails: toEmails(result.emails) });
  }
  return sendUpdatesResultSchema.parse({
    notifiedBy: result.notifiedBy,
    staffMembers: result.staffMembers
      .map((each) => ({ ...toStaffMemberToNotify(each), updates: each.updates.map(toShiftUpdate) }))
      .sort(byStaffMemberName),
  });
}

function toRestWarning(warning: RestWarning, departmentId: string) {
  if (warning.rule === restRule.weekly_rest) return warning;
  const { otherShift, ...daily } = warning;
  return {
    ...daily,
    otherShift: {
      ...toShiftTimes(otherShift),
      department: otherShift.departmentId === departmentId ? null : otherShift.department.name,
    },
  };
}

function toDepartmentCloses({ days, ...departmentCloses }: RotaCloses) {
  return {
    ...departmentCloses,
    days: days.map(({ closesAt, ...day }) => ({ ...day, closesAt: closesAt.map((closeAt) => closeAt.toISOString()) })),
  };
}

export function rotaController(rotas: RotaService, clock: Clock) {
  async function rotaOf({ venue, department }: DepartmentLocals, weekStart: string) {
    const {
      rota,
      rows,
      shifts,
      removedShifts,
      closedDates,
      bankHolidays,
      restWarnings,
      maximumHoursWarnings,
      unavailableWarnings,
      unavailable,
      closes,
    } = await rotas.get(venue, department, weekStart);
    const now = clock.now();
    return rotaSchema.parse({
      weekStart,
      status: rota.status,
      rows: rows.map((staffMemberId) => ({ staffMemberId })),
      shifts: shifts.map(({ shift, ...closeWarnings }) => toShift(shift, rota.status, now, closeWarnings)),
      removedShifts: removedShifts.map(toRemovedShift),
      closedDates,
      bankHolidays,
      restWarnings: restWarnings.map((warning) => toRestWarning(warning, department.id)),
      maximumHoursWarnings,
      unavailableWarnings,
      unavailable,
      closes: closes.map(toDepartmentCloses),
    });
  }

  const getRotaStatuses: VenueRequestHandler<{ weekStart: string }> = async (req, res) => {
    res.json(rotaStatusesSchema.parse(await rotas.statuses(res.locals.venue, req.params.weekStart)));
  };

  const getRota: RotaRequestHandler = async (req, res) => {
    res.json(await rotaOf(res.locals, req.params.weekStart));
  };

  const copyLastWeek: RotaRequestHandler = async (req, res) => {
    const result = await rotas.copyLastWeek(res.locals.venue, res.locals.department, req.params.weekStart);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.json(
      copyLastWeekResultSchema.parse({
        rota: await rotaOf(res.locals, req.params.weekStart),
        skippedShifts: result.skippedShifts,
      }),
    );
  };

  const addRow: RotaRequestHandler = async (req, res) => {
    const row = parseBody(newRotaRowSchema, req.body, res);
    if (!row) return;
    const { venue, department } = res.locals;
    const result = await rotas.addRow(venue, department, req.params.weekStart, row);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.status(201).json(rotaRowSchema.parse(row));
  };

  const removeRow: RowRequestHandler = async (req, res) => {
    const staffMemberId = staffMemberIdSchema.safeParse(req.params.staffMemberId);
    if (!staffMemberId.success) {
      sendError(res, apiErrorCode.not_found);
      return;
    }
    const { venue, department } = res.locals;
    const result = await rotas.removeRow(venue, department, req.params.weekStart, staffMemberId.data);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.status(204).end();
  };

  const publishRota: RotaRequestHandler = async (req, res) => {
    const result = await rotas.publish(res.locals.venue, res.locals.department, req.params.weekStart);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.json(toPublishResult(result));
  };

  const sendUpdates: RotaRequestHandler = async (req, res) => {
    const result = await rotas.sendUpdates(res.locals.venue, res.locals.department, req.params.weekStart);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.json(toSendUpdatesResult(result));
  };

  return { getRotaStatuses, getRota, addRow, removeRow, publishRota, sendUpdates, copyLastWeek };
}
