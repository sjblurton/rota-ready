import { staffMemberContactSchema } from '@rota-ready/shared';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import {
  staffMemberKeyOrReject,
  type StaffMemberRequestHandler,
} from '#src/features/staff-members/staff-member-key-param.js';
import { toStaffMember } from '#src/features/staff-members/staff-member-response.js';
import type { EditStaffMemberService } from './edit-staff-member-service.js';

export function editStaffMemberController(editStaffMember: EditStaffMemberService): StaffMemberRequestHandler {
  return async (req, res) => {
    const contact = parseBody(staffMemberContactSchema, req.body, res);
    if (!contact) return;
    const key = staffMemberKeyOrReject(res, req.params.staffMemberId);
    if (!key) return;
    const result = await editStaffMember(key, contact);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.json(toStaffMember(result.staffMember));
  };
}
