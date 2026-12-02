import {
  apiErrorCode,
  DEPARTMENT_LIMIT,
  departmentNameKey,
  type Department,
  type NewDepartment,
  type RenameDepartment,
} from '@rota-ready/shared';
import { isPrismaError, type Db } from '#src/lib/db.js';
import { refuse, type Refused } from '#src/lib/service-result.js';
import { lockVenueUntilCommit } from '#src/features/venues/venue-data.js';
import {
  createDepartment,
  findActiveDepartments,
  renameActiveDepartment,
} from './department-data.js';

interface DepartmentKey {
  id: string;
  venueId: string;
}

type AddRefusal = 'invalid_request' | 'department_name_taken' | 'department_limit_reached';

export function createDepartmentService({ db }: { db: Db }) {
  return {
    list(venueId: string): Promise<Department[]> {
      return findActiveDepartments(db, venueId);
    },

    async add(
      venueId: string,
      { name, currentDepartmentName }: NewDepartment,
    ): Promise<{ ok: true; department: Department } | Refused<AddRefusal>> {
      try {
        return await db.$transaction(async (tx) => {
          await lockVenueUntilCommit(tx, venueId);
          const departments = await findActiveDepartments(tx, venueId);
          if (departments.length >= DEPARTMENT_LIMIT) return refuse(apiErrorCode.department_limit_reached);
          const [onlyDepartment, ...others] = departments;
          if (currentDepartmentName !== undefined) {
            if (!onlyDepartment || others.length > 0) return refuse(apiErrorCode.invalid_request);
            await renameActiveDepartment(
              tx,
              venueId,
              onlyDepartment.id,
              currentDepartmentName,
              departmentNameKey(currentDepartmentName),
            );
          }
          return { ok: true, department: await createDepartment(tx, venueId, name, departmentNameKey(name)) };
        });
      } catch (error) {
        if (isPrismaError(error, 'P2002')) return refuse(apiErrorCode.department_name_taken);
        throw error;
      }
    },

    async rename(
      { id, venueId }: DepartmentKey,
      { name }: RenameDepartment,
    ): Promise<{ ok: true; department: Department } | Refused<'not_found' | 'department_name_taken'>> {
      try {
        return { ok: true, department: await renameActiveDepartment(db, venueId, id, name, departmentNameKey(name)) };
      } catch (error) {
        if (isPrismaError(error, 'P2025')) return refuse(apiErrorCode.not_found);
        if (isPrismaError(error, 'P2002')) return refuse(apiErrorCode.department_name_taken);
        throw error;
      }
    },
  };
}

export type DepartmentService = ReturnType<typeof createDepartmentService>;
