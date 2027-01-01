import { byStaffMemberName, notifiedBy, publishResultSchema } from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { toEmails, toStaffMemberToNotify } from '#src/modules/notify-staff/notify-staff-response.js';
import type { NotifyResult, StaffMemberToNotify } from '#src/modules/notify-staff/notify-staff-service.js';
import { publishContract } from './publish-contract.js';
import type { PublishService } from './publish-service.js';

function toPublishResult(result: NotifyResult<StaffMemberToNotify>) {
  if (result.notifiedBy === notifiedBy.rota_ready) {
    return publishResultSchema.parse({ notifiedBy: result.notifiedBy, emails: toEmails(result.emails) });
  }
  return publishResultSchema.parse({
    notifiedBy: result.notifiedBy,
    staffMembers: result.staffMembers.map(toStaffMemberToNotify).toSorted(byStaffMemberName),
  });
}

export function publishController(publish: PublishService) {
  async function published(input: Parameters<PublishService>[0]) {
    const result = await publish(input);
    return result.ok ? reply(toPublishResult(result)) : result;
  }

  return {
    inDepartment: handlerFor(publishContract, ({ venue, userId, department, params, body }) =>
      published({ venue, userId, department, weekStart: params.weekStart, seenShifts: body?.seenShifts }),
    ),
  };
}
