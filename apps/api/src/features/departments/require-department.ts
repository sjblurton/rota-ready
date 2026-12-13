import { apiErrorCode } from '@rota-ready/shared';
import type { Request, RequestHandler } from 'express';
import { z } from 'zod';
import { sendError } from '#src/lib/http-errors.js';
import { found, refuse } from '#src/lib/service-result.js';
import type { VenueMemberLocals } from '#src/features/venues/require-venue-member.js';
import type { DepartmentService } from './department-service.js';

export interface DepartmentLocals extends VenueMemberLocals {
  department: { id: string; name: string; venueId: string };
}

export type DepartmentRequestHandler<Params> = RequestHandler<
  Params,
  unknown,
  unknown,
  Request['query'],
  DepartmentLocals
>;

const departmentIdSchema = z.uuid();

export type ArchivedDepartment = 'readable' | 'refused';

export async function departmentOfVenue(
  departments: DepartmentService,
  { venue, departmentId }: { venue: { id: string }; departmentId: string },
  { archived }: { archived: ArchivedDepartment },
) {
  const department = await departments.departmentOf(venue.id, departmentId);
  if (!department) return refuse(apiErrorCode.not_found);
  const { archivedAt, ...readable } = department;
  if (archivedAt && archived === 'refused') return refuse(apiErrorCode.not_found);
  return found({ department: readable });
}

export function requireDepartmentOfVenue(
  departments: DepartmentService,
): DepartmentRequestHandler<{ departmentId: string }> {
  return async (req, res, next) => {
    const departmentId = departmentIdSchema.safeParse(req.params.departmentId);
    if (!departmentId.success) {
      sendError(res, apiErrorCode.not_found);
      return;
    }
    const result = await departmentOfVenue(
      departments,
      { venue: res.locals.venue, departmentId: departmentId.data },
      { archived: req.method === 'GET' ? 'readable' : 'refused' },
    );
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.locals.department = result.department;
    next();
  };
}

export function withFirstDepartment(departments: DepartmentService): DepartmentRequestHandler<unknown> {
  return async (_req, res, next) => {
    res.locals.department = await departments.firstDepartmentOf(res.locals.venue.id);
    next();
  };
}
