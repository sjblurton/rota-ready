import type { Rota as RotaResponse } from '@rota-ready/shared';
import type { Venue } from '#src/generated/prisma/client.js';
import { handlerFor, reply } from '#src/contracts/endpoint.js';
import type { DepartmentService } from '#src/features/departments/department-service.js';
import { departmentOfVenue } from '#src/features/departments/require-department.js';
import type { RotaDepartment } from '#src/features/rota/rota-data.js';
import { copyLastWeekContract, copyLastWeekInFirstDepartmentContract } from './copy-last-week-contract.js';
import type { CopyLastWeekService } from './copy-last-week-service.js';

type RotaOf = (venue: Venue, department: RotaDepartment, weekStart: string) => Promise<RotaResponse>;

export function copyLastWeekController(
  copyLastWeek: CopyLastWeekService,
  rotaOf: RotaOf,
  departments: DepartmentService,
) {
  async function copied(...input: Parameters<CopyLastWeekService>) {
    const [venue, department, weekStart] = input;
    const result = await copyLastWeek(...input);
    if (!result.ok) return result;
    return reply({
      rota: await rotaOf(venue, department, weekStart),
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
