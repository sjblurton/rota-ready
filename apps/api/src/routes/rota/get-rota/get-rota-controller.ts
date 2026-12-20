import type { Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import type { RotaDepartment } from '#src/modules/rotas/rota-data.js';
import { getRotaContract } from './get-rota-contract.js';
import { toRotaResponse } from '#src/routes/rota/get-rota/controller-utils/get-rota-response.js';
import type { GetRotaService } from './get-rota-service.js';

export function getRotaController(getRota: GetRotaService, clock: Clock) {
  async function rotaOf(venue: Venue, department: RotaDepartment, weekStart: string) {
    return toRotaResponse(await getRota(venue, department, weekStart), {
      weekStart,
      departmentId: department.id,
      now: clock.now(),
    });
  }

  return {
    rotaOf,
    inDepartment: handlerFor(getRotaContract, async ({ venue, department, params }) =>
      reply(await rotaOf(venue, department, params.weekStart)),
    ),
  };
}
