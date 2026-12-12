import { staffMemberDetailsSchema } from '@rota-ready/shared';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import { toStaffMember } from '#src/features/staff-members/staff-member-response.js';
import type { AddStaffMemberService } from './add-staff-member-service.js';

export function addStaffMemberController(addStaffMember: AddStaffMemberService): VenueRequestHandler<object> {
  return async (req, res) => {
    const details = parseBody(staffMemberDetailsSchema, req.body, res);
    if (!details) return;
    const result = await addStaffMember(res.locals.venue, details);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.status(201).json(toStaffMember(result.staffMember));
  };
}
