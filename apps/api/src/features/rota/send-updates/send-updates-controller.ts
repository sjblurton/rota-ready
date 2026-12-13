import {
  byStaffMemberName,
  notifiedBy,
  sendUpdatesResultSchema,
  shiftUpdateKind,
  type ShiftUpdate as ShiftUpdateResponse,
} from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import type { DepartmentService } from '#src/features/departments/department-service.js';
import { departmentOfVenue } from '#src/features/departments/require-department.js';
import { toEmails, toStaffMemberToNotify } from '#src/features/rota/notify-staff-response.js';
import type { NotifyResult } from '#src/features/rota/notify-staff-service.js';
import { toShiftTimes } from '#src/features/rota/shift-response.js';
import { sendUpdatesContract, sendUpdatesInFirstDepartmentContract } from './send-updates-contract.js';
import type { SendUpdatesService, ShiftUpdate, StaffMemberToUpdate } from './send-updates-service.js';

function toShiftUpdate(update: ShiftUpdate): ShiftUpdateResponse {
  if (update.kind === shiftUpdateKind.changed) {
    return { kind: update.kind, ...toShiftTimes(update.times), previous: toShiftTimes(update.previous) };
  }
  return { kind: update.kind, ...toShiftTimes(update.times) };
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

export function sendUpdatesController(sendUpdates: SendUpdatesService, departments: DepartmentService) {
  async function sent(...input: Parameters<SendUpdatesService>) {
    const result = await sendUpdates(...input);
    return result.ok ? reply(toSendUpdatesResult(result)) : result;
  }

  return {
    inDepartment: handlerFor(sendUpdatesContract, async ({ venue, params }) => {
      const found = await departmentOfVenue(
        departments,
        { venue, departmentId: params.departmentId },
        { archived: 'refused' },
      );
      return found.ok ? sent(venue, found.department, params.weekStart) : found;
    }),
    inFirstDepartment: handlerFor(sendUpdatesInFirstDepartmentContract, async ({ venue, params }) =>
      sent(venue, await departments.firstDepartmentOf(venue.id), params.weekStart),
    ),
  };
}
