import type { Venue } from '#src/generated/prisma/client.js';
import type { Db } from '#src/lib/db.js';
import { found, refuse } from '#src/lib/service-result.js';
import { apiErrorCode } from '@rota-ready/shared';
import { createDepartmentService } from '#src/features/departments/department-service.js';
import { departmentOfVenue, type ArchivedDepartment } from '#src/features/departments/require-department.js';
import { findShiftInWeek } from '#src/features/rota/shift-data.js';
import { departmentIfPlanHasShiftNeeds } from '#src/features/shift-needs/shift-need-department.js';

interface DepartmentInput {
  venue: Venue;
  params: { departmentId: string };
}

interface ShiftInput {
  params: { weekStart: string; shiftId: string };
  department: { id: string };
}

export function recordFinders({ db }: { db: Db }) {
  const departments = createDepartmentService({ db });

  function departmentIn(archived: ArchivedDepartment) {
    return async ({ venue, params }: DepartmentInput) => {
      const located = await departmentOfVenue(departments, { venue, departmentId: params.departmentId }, { archived });
      return located.ok ? found({ context: { department: located.department } }) : located;
    };
  }

  function shiftNeedsDepartmentIn(archived: ArchivedDepartment) {
    return async ({ venue, params }: DepartmentInput) => {
      const located = await departmentIfPlanHasShiftNeeds(
        departments,
        { venue, departmentId: params.departmentId },
        { archived },
      );
      return located.ok ? found({ context: { department: located.department } }) : located;
    };
  }

  return {
    activeDepartment: departmentIn('refused'),
    readableDepartment: departmentIn('readable'),
    activeShiftNeedsDepartment: shiftNeedsDepartmentIn('refused'),
    readableShiftNeedsDepartment: shiftNeedsDepartmentIn('readable'),
    shiftInWeek: async ({ params, department }: ShiftInput) => {
      const shift = await findShiftInWeek(db, {
        id: params.shiftId,
        departmentId: department.id,
        weekStart: params.weekStart,
      });
      return shift ? found({ context: {} }) : refuse(apiErrorCode.not_found);
    },
  };
}

export type RecordFinders = ReturnType<typeof recordFinders>;

export type RecordName = keyof RecordFinders;

type FinderResult<Name extends RecordName> = Awaited<ReturnType<RecordFinders[Name]>>;

type FoundContext<Result> = Result extends { ok: true; context: infer Context } ? Context : never;

type RefusedCode<Result> = Result extends { ok: false; code: infer Code } ? Code : never;

type UnionToIntersection<Union> = (Union extends unknown ? (value: Union) => void : never) extends (
  value: infer Intersection,
) => void
  ? Intersection
  : never;

export type RecordsContext<Names> = Names extends readonly RecordName[]
  ? UnionToIntersection<FoundContext<FinderResult<Names[number]>>>
  : unknown;

export type RecordsCode<Names> = Names extends readonly RecordName[] ? RefusedCode<FinderResult<Names[number]>> : never;

export type RecordsParams<Names> = Names extends readonly RecordName[]
  ? UnionToIntersection<Parameters<RecordFinders[Names[number]]>[0]['params']>
  : unknown;
