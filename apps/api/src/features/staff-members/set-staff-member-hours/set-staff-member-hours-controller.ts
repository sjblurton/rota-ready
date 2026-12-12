import { staffMemberHoursSchema } from '@rota-ready/shared';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import {
  staffMemberKeyOrReject,
  type StaffMemberRequestHandler,
} from '#src/features/staff-members/staff-member-key-param.js';
import { toStaffMember } from '#src/features/staff-members/staff-member-response.js';
import type { SetStaffMemberHoursService } from './set-staff-member-hours-service.js';

export function setStaffMemberHoursController(
  setStaffMemberHours: SetStaffMemberHoursService,
): StaffMemberRequestHandler {
  return async (req, res) => {
    const hours = parseBody(staffMemberHoursSchema, req.body, res);
    if (!hours) return;
    const key = staffMemberKeyOrReject(res, req.params.staffMemberId);
    if (!key) return;
    const result = await setStaffMemberHours(key, hours);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.json(toStaffMember(result.staffMember));
  };
}
