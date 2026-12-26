import { discardPreviewSchema } from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import type { NotifiedShiftTimes } from '#src/modules/shifts/shift-data.js';
import { toShiftTimes } from '#src/modules/shifts/shift-response.js';
import { previewDiscardContract } from './preview-discard-contract.js';
import type { PreviewDiscardService } from './preview-discard-service.js';

export function previewDiscardController(previewDiscard: PreviewDiscardService) {
  return {
    inDepartment: handlerFor(previewDiscardContract, async ({ venue, department, params }) => {
      const result = await previewDiscard({ venue, department, weekStart: params.weekStart });
      if (!result.ok) {
        return result;
      }
      const { seen, changes, comingBack, nameOf } = result;
      const named = (times: NotifiedShiftTimes | null) =>
        times && { ...toShiftTimes(times), name: nameOf.get(times.staffMemberId) };
      return reply(
        discardPreviewSchema.parse({
          seen,
          comingBack: comingBack.map((staffMemberId) => ({ staffMemberId, name: nameOf.get(staffMemberId) })),
          changes: changes.map(({ shiftId, current, lastSent, keptReason }) => ({
            shiftId,
            current: named(current),
            lastSent: named(lastSent),
            keptReason,
          })),
        }),
      );
    }),
  };
}
