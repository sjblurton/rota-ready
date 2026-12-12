import { apiErrorCode } from '@rota-ready/shared';
import type { Request, RequestHandler } from 'express';
import { z } from 'zod';
import { sendError } from '#src/lib/http-errors.js';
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

export function requireDepartmentOfVenue(
  departments: DepartmentService,
): DepartmentRequestHandler<{ departmentId: string }> {
  return async (req, res, next) => {
    const departmentId = departmentIdSchema.safeParse(req.params.departmentId);
    if (!departmentId.success) {
      sendError(res, apiErrorCode.not_found);
      return;
    }
    const department = await departments.departmentOf(res.locals.venue.id, departmentId.data);
    if (!department) {
      sendError(res, apiErrorCode.not_found);
      return;
    }
    const { archivedAt, ...readable } = department;
    if (archivedAt && req.method !== 'GET') {
      sendError(res, apiErrorCode.not_found);
      return;
    }
    res.locals.department = readable;
    next();
  };
}

export function withFirstDepartment(departments: DepartmentService): DepartmentRequestHandler<unknown> {
  return async (_req, res, next) => {
    res.locals.department = await departments.firstDepartmentOf(res.locals.venue.id);
    next();
  };
}
