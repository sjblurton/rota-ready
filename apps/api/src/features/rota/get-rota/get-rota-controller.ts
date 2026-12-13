import type { Venue } from '#src/generated/prisma/client.js';
import type { Clock } from '#src/lib/clock.js';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import type { DepartmentService } from '#src/features/departments/department-service.js';
import { departmentOfVenue } from '#src/features/departments/require-department.js';
import type { RotaDepartment } from '#src/features/rota/rota-data.js';
import { getRotaContract, getRotaInFirstDepartmentContract } from './get-rota-contract.js';
import { toRotaResponse } from './get-rota-response.js';
import type { GetRotaService } from './get-rota-service.js';

export function getRotaController(getRota: GetRotaService, departments: DepartmentService, clock: Clock) {
  async function rotaOf(venue: Venue, department: RotaDepartment, weekStart: string) {
    return toRotaResponse(await getRota(venue, department, weekStart), {
      weekStart,
      departmentId: department.id,
      now: clock.now(),
    });
  }

  return {
    rotaOf,
    inDepartment: handlerFor(getRotaContract, async ({ venue, params }) => {
      const found = await departmentOfVenue(
        departments,
        { venue, departmentId: params.departmentId },
        { archived: 'readable' },
      );
      return found.ok ? reply(await rotaOf(venue, found.department, params.weekStart)) : found;
    }),
    inFirstDepartment: handlerFor(getRotaInFirstDepartmentContract, async ({ venue, params }) =>
      reply(await rotaOf(venue, await departments.firstDepartmentOf(venue.id), params.weekStart)),
    ),
  };
}
