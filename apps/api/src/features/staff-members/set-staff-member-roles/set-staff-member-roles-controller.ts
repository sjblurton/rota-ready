import { staffMemberRolesSchema } from '@rota-ready/shared';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import {
  staffMemberKeyOrReject,
  type StaffMemberRequestHandler,
} from '#src/features/staff-members/staff-member-key-param.js';
import { toStaffMember } from '#src/features/staff-members/staff-member-response.js';
import type { SetStaffMemberRolesService } from './set-staff-member-roles-service.js';

export function setStaffMemberRolesController(
  setStaffMemberRoles: SetStaffMemberRolesService,
): StaffMemberRequestHandler {
  return async (req, res) => {
    const roles = parseBody(staffMemberRolesSchema, req.body, res);
    if (!roles) return;
    const key = staffMemberKeyOrReject(res, req.params.staffMemberId);
    if (!key) return;
    const result = await setStaffMemberRoles(key, roles);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.json(toStaffMember(result.staffMember));
  };
}
