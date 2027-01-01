import {
  byStaffMemberName,
  emailStatus,
  notifiedBy,
  sendUpdatesResultSchema,
  shiftUpdateKind,
  type MemberRole,
  type ShiftUpdate as ShiftUpdateResponse,
} from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toEmails, toStaffMemberToNotify } from '#src/modules/notify-staff/notify-staff-response.js';
import type { NotifyResult } from '#src/modules/notify-staff/notify-staff-service.js';
import { toShiftTimes } from '#src/modules/shifts/shift-response.js';
import { sendUpdatesContract } from './send-updates-contract.js';
import type { SendUpdatesService, ShiftUpdate, StaffMemberToUpdate } from './send-updates-service.js';

function toShiftUpdate(update: ShiftUpdate): ShiftUpdateResponse {
  if (update.kind === shiftUpdateKind.changed) {
    return { kind: update.kind, ...toShiftTimes(update.times), previous: toShiftTimes(update.previous) };
  }
  return { kind: update.kind, ...toShiftTimes(update.times) };
}

function toSendUpdatesResult(result: NotifyResult<StaffMemberToUpdate>, role: MemberRole) {
  if (result.notifiedBy === notifiedBy.rota_ready) {
    const updatesOf = new Map(
      result.emails.map(({ staffMember, status, updates }) => [
        staffMember.id,
        status === emailStatus.sent ? [] : updates.map(toShiftUpdate),
      ]),
    );
    return sendUpdatesResultSchema.parse({
      notifiedBy: result.notifiedBy,
      emails: toEmails(result.emails, role).map((email) => ({ ...email, updates: updatesOf.get(email.staffMemberId) })),
    });
  }
  return sendUpdatesResultSchema.parse({
    notifiedBy: result.notifiedBy,
    staffMembers: result.staffMembers
      .map((each) => ({ ...toStaffMemberToNotify(each), updates: each.updates.map(toShiftUpdate) }))
      .toSorted(byStaffMemberName),
  });
}

export function sendUpdatesController(sendUpdates: SendUpdatesService) {
  async function sent(input: Parameters<SendUpdatesService>[0], role: MemberRole) {
    const result = await sendUpdates(input);
    if (!result.ok) {
      return result;
    }
    return reply(toSendUpdatesResult(result, role));
  }

  return {
    inDepartment: handlerFor(sendUpdatesContract, ({ venue, userId, role, department, params, body }) =>
      sent({ venue, userId, department, weekStart: params.weekStart, seenShifts: body?.seenShifts }, role),
    ),
  };
}
