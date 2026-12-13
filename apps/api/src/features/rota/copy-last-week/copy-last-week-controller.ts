import type { Clock } from '#src/lib/clock.js';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import type { DepartmentService } from '#src/features/departments/department-service.js';
import { departmentOfVenue } from '#src/features/departments/require-department.js';
import { toRotaResponse } from '#src/features/rota/rota-response.js';
import type { RotaService } from '#src/features/rota/rota-service.js';
import { copyLastWeekContract, copyLastWeekInFirstDepartmentContract } from './copy-last-week-contract.js';
import type { CopyLastWeekService } from './copy-last-week-service.js';

export function copyLastWeekController(
  copyLastWeek: CopyLastWeekService,
  rotas: Pick<RotaService, 'get'>,
  departments: DepartmentService,
  clock: Clock,
) {
  async function copied(...input: Parameters<CopyLastWeekService>) {
    const [venue, department, weekStart] = input;
    const result = await copyLastWeek(...input);
    if (!result.ok) return result;
    return reply({
      rota: toRotaResponse(await rotas.get(venue, department, weekStart), {
        weekStart,
        departmentId: department.id,
        now: clock.now(),
      }),
      skippedShifts: result.skippedShifts,
    });
  }

  return {
    inDepartment: handlerFor(copyLastWeekContract, async ({ venue, params }) => {
      const found = await departmentOfVenue(
        departments,
        { venue, departmentId: params.departmentId },
        { archived: 'refused' },
      );
      return found.ok ? copied(venue, found.department, params.weekStart) : found;
    }),
    inFirstDepartment: handlerFor(copyLastWeekInFirstDepartmentContract, async ({ venue, params }) =>
      copied(venue, await departments.firstDepartmentOf(venue.id), params.weekStart),
    ),
  };
}
