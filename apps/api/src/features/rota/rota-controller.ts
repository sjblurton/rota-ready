import { z } from 'zod';
import { apiErrorCode, newRotaRowSchema, rotaRowSchema, rotaStatusesSchema } from '@rota-ready/shared';
import type { Clock } from '#src/lib/clock.js';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { VenueRequestHandler } from '#src/features/venues/require-venue-member.js';
import type { DepartmentLocals, DepartmentRequestHandler } from '#src/features/departments/require-department.js';
import type { RotaService } from './rota-service.js';
import { toRotaResponse } from './rota-response.js';

export type RotaRequestHandler = DepartmentRequestHandler<{ weekStart: string }>;

type RowRequestHandler = DepartmentRequestHandler<{ weekStart: string; staffMemberId: string }>;

const staffMemberIdSchema = z.uuid();

export function rotaController(rotas: RotaService, clock: Clock) {
  async function rotaOf({ venue, department }: DepartmentLocals, weekStart: string) {
    return toRotaResponse(await rotas.get(venue, department, weekStart), {
      weekStart,
      departmentId: department.id,
      now: clock.now(),
    });
  }

  const getRotaStatuses: VenueRequestHandler<{ weekStart: string }> = async (req, res) => {
    res.json(rotaStatusesSchema.parse(await rotas.statuses(res.locals.venue, req.params.weekStart)));
  };

  const getRota: RotaRequestHandler = async (req, res) => {
    res.json(await rotaOf(res.locals, req.params.weekStart));
  };

  const addRow: RotaRequestHandler = async (req, res) => {
    const row = parseBody(newRotaRowSchema, req.body, res);
    if (!row) return;
    const { venue, department } = res.locals;
    const result = await rotas.addRow(venue, department, req.params.weekStart, row);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.status(201).json(rotaRowSchema.parse(row));
  };

  const removeRow: RowRequestHandler = async (req, res) => {
    const staffMemberId = staffMemberIdSchema.safeParse(req.params.staffMemberId);
    if (!staffMemberId.success) {
      sendError(res, apiErrorCode.not_found);
      return;
    }
    const { venue, department } = res.locals;
    const result = await rotas.removeRow(venue, department, req.params.weekStart, staffMemberId.data);
    if (!result.ok) {
      sendError(res, result.code);
      return;
    }
    res.status(204).end();
  };

  return { getRotaStatuses, getRota, addRow, removeRow };
}
