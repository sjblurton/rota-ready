import { apiErrorCode, departmentSchema, newDepartmentSchema, renameDepartmentSchema } from '@rota-ready/shared';
import { z } from 'zod';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { DepartmentService } from './department-service.js';

const departmentIdSchema = z.uuid();

export function departmentController(departments: DepartmentService) {
  const listDepartments: VenueRequestHandler<object> = async (_req, res) => {
    const list = await departments.list(res.locals.venue.id);
    res.json(list.map((department) => departmentSchema.parse(department)));
  };

  const addDepartment: VenueRequestHandler<object> = async (req, res) => {
    const request = parseBody(newDepartmentSchema, req.body, res);
    if (!request) return;
    const result = await departments.add(res.locals.venue.id, request);
    if (!result.ok) return sendError(res, result.code);
    res.status(201).json(departmentSchema.parse(result.department));
  };

  const renameDepartment: VenueRequestHandler<{ departmentId: string }> = async (req, res) => {
    const id = departmentIdSchema.safeParse(req.params.departmentId);
    if (!id.success) return sendError(res, apiErrorCode.not_found);
    const request = parseBody(renameDepartmentSchema, req.body, res);
    if (!request) return;
    const result = await departments.rename({ id: id.data, venueId: res.locals.venue.id }, request);
    if (!result.ok) return sendError(res, result.code);
    res.json(departmentSchema.parse(result.department));
  };

  const archiveDepartment: VenueRequestHandler<{ departmentId: string }> = async (req, res) => {
    const id = departmentIdSchema.safeParse(req.params.departmentId);
    if (!id.success) return sendError(res, apiErrorCode.not_found);
    const result = await departments.archive({ id: id.data, venueId: res.locals.venue.id });
    if (!result.ok) return sendError(res, result.code);
    res.status(204).end();
  };

  return { listDepartments, addDepartment, renameDepartment, archiveDepartment };
}
