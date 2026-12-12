import { firstNameOf, removedShiftSchema, staffLinkPageSchema, type ShownShiftTimes } from '@rota-ready/shared';
import type { Request, Response } from 'express';
import type { Clock } from '#src/lib/clock.js';
import { sendError } from '#src/lib/http-errors.js';
import type { StaffLinkService } from '#src/features/staff-links/staff-link-service.js';
import { toIsoTimes, toStaffLinkShift } from '#src/features/staff-links/staff-link-shift-response.js';
import type { GetStaffLinkPageService } from './get-staff-link-page-service.js';

function toStaffLinkRemovedShift({ id, ...times }: ShownShiftTimes & { id: string }) {
  return removedShiftSchema.parse({ id, ...toIsoTimes(times) });
}

export function getStaffLinkPageController(
  staffLinks: StaffLinkService,
  getStaffLinkPage: GetStaffLinkPageService,
  clock: Clock,
) {
  return async (req: Request<{ token: string }>, res: Response) => {
    const found = await staffLinks.staffMemberFor(req.params.token);
    if (!found.ok) {
      sendError(res, found.code);
      return;
    }
    const { staffMember } = found;
    const { shifts, removedShifts, showsDepartments } = await getStaffLinkPage(staffMember);
    res.json(
      staffLinkPageSchema.parse({
        firstName: firstNameOf(staffMember.name),
        venueName: staffMember.venue.name,
        timeZone: staffMember.venue.timeZone,
        showsDepartments,
        shifts: shifts.map((shift) => toStaffLinkShift(shift, clock)),
        removedShifts: removedShifts.map(toStaffLinkRemovedShift),
      }),
    );
  };
}
