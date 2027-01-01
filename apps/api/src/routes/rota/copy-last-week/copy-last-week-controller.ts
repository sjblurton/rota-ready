import type { MemberRole, Rota as RotaResponse } from '@rota-ready/shared';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import type { Venue } from '#src/generated/prisma/client.js';
import type { RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { copyLastWeekContract } from './copy-last-week-contract.js';
import type { CopyLastWeekService } from './copy-last-week-service.js';

type RotaOfArguments = { venue: Venue; role: MemberRole; department: RotaDepartment; weekStart: string };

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
