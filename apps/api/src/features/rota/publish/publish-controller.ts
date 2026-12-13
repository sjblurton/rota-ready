import { byStaffMemberName, notifiedBy, publishResultSchema } from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import type { DepartmentService } from '#src/features/departments/department-service.js';
import { departmentOfVenue } from '#src/features/departments/require-department.js';
import { toEmails, toStaffMemberToNotify } from '#src/features/rota/notify-staff-response.js';
import type { NotifyResult, StaffMemberToNotify } from '#src/features/rota/notify-staff-service.js';
import { publishContract, publishInFirstDepartmentContract } from './publish-contract.js';
import type { PublishService } from './publish-service.js';

function toPublishResult(result: NotifyResult<StaffMemberToNotify>) {
  if (result.notifiedBy === notifiedBy.rota_ready) {
    return publishResultSchema.parse({ notifiedBy: result.notifiedBy, emails: toEmails(result.emails) });
  }
  return publishResultSchema.parse({
    notifiedBy: result.notifiedBy,
    staffMembers: result.staffMembers.map(toStaffMemberToNotify).sort(byStaffMemberName),
  });
}

export function publishController(publish: PublishService, departments: DepartmentService) {
  async function published(...input: Parameters<PublishService>) {
    const result = await publish(...input);
    return result.ok ? reply(toPublishResult(result)) : result;
  }

  return {
    inDepartment: handlerFor(publishContract, async ({ venue, params }) => {
      const found = await departmentOfVenue(
        departments,
        { venue, departmentId: params.departmentId },
        { archived: 'refused' },
      );
      return found.ok ? published(venue, found.department, params.weekStart) : found;
    }),
    inFirstDepartment: handlerFor(publishInFirstDepartmentContract, async ({ venue, params }) =>
      published(venue, await departments.firstDepartmentOf(venue.id), params.weekStart),
    ),
  };
}
