import type { Rota as RotaResponse } from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import { copyLastWeekContract } from './copy-last-week-contract.js';
import type { RotaOfArguments } from '#src/modules/rotas/rota-of.js';
import type { CopyLastWeekService } from './copy-last-week-service.js';

type RotaOf = (asked: RotaOfArguments) => Promise<RotaResponse>;

export function copyLastWeekController(copyLastWeek: CopyLastWeekService, rotaOf: RotaOf) {
  return {
    inDepartment: handlerFor(
      copyLastWeekContract,
      async ({ venue, userId, role, department, params: { weekStart } }) => {
        const result = await copyLastWeek({ venue, userId, department, weekStart });
        if (!result.ok) {
          return result;
        }
        return reply({
          rota: await rotaOf({ venue, role, department, weekStart }),
          skippedShifts: result.skippedShifts,
        });
      },
    ),
  };
}
