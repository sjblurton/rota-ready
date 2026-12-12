import { staffLinkSchema } from '@rota-ready/shared';
import { sendError } from '#src/lib/http-errors.js';
import {
  staffMemberKeyOrReject,
  type StaffMemberRequestHandler,
} from '#src/features/staff-members/staff-member-key-param.js';
import type { RegenerateStaffLinkService } from './regenerate-staff-link-service.js';

export function regenerateStaffLinkController(
  regenerateStaffLink: RegenerateStaffLinkService,
): StaffMemberRequestHandler {
  return async (req, res) => {
    const key = staffMemberKeyOrReject(res, req.params.staffMemberId);
    if (!key) return;
    const result = await regenerateStaffLink(key);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.json(staffLinkSchema.parse({ token: result.token }));
  };
}
