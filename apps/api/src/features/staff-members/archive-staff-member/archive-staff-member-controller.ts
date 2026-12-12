import { sendError } from '#src/lib/http-errors.js';
import {
  staffMemberKeyOrReject,
  type StaffMemberRequestHandler,
} from '#src/features/staff-members/staff-member-key-param.js';
import type { ArchiveStaffMemberService } from './archive-staff-member-service.js';

export function archiveStaffMemberController(archiveStaffMember: ArchiveStaffMemberService): StaffMemberRequestHandler {
  return async (req, res) => {
    const key = staffMemberKeyOrReject(res, req.params.staffMemberId);
    if (!key) return;
    const result = await archiveStaffMember(key);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.status(204).end();
  };
}
