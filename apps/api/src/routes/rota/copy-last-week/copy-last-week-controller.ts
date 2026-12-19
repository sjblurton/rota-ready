import type { Rota as RotaResponse } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import type { RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { copyLastWeekContract } from './copy-last-week-contract.js';
import type { CopyLastWeekService } from './copy-last-week-service.js';

type RotaOf = (venue: Venue, department: RotaDepartment, weekStart: string) => Promise<RotaResponse>;

export function copyLastWeekController(copyLastWeek: CopyLastWeekService, rotaOf: RotaOf) {
  async function copied(...input: Parameters<CopyLastWeekService>) {
    const [venue, , department, weekStart] = input;
    const result = await copyLastWeek(...input);
    if (!result.ok) return result;
    return reply({
      rota: await rotaOf(venue, department, weekStart),
      skippedShifts: result.skippedShifts,
    });
  }

  return {
    inDepartment: handlerFor(copyLastWeekContract, ({ venue, userId, department, params }) =>
      copied(venue, userId, department, params.weekStart),
    ),
  };
}
