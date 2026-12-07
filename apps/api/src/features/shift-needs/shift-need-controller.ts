import { apiErrorCode, shiftNeedRequestSchema, shiftNeedSchema } from '@rota-ready/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { parseBody, sendError } from '#src/lib/http-errors.js';
import type { DepartmentLocals, DepartmentRequestHandler } from '#src/features/departments/require-department.js';
import type { ShiftNeedKey } from './shift-need-data.js';
import type { ShiftNeedService } from './shift-need-service.js';

type ShiftNeedRequestHandler = DepartmentRequestHandler<{ shiftNeedId: string }>;

const shiftNeedIdSchema = z.uuid();

function shiftNeedKeyOrReject(res: Response<unknown, DepartmentLocals>, shiftNeedId: string): ShiftNeedKey | undefined {
  const id = shiftNeedIdSchema.safeParse(shiftNeedId);
  if (!id.success) {
    sendError(res, apiErrorCode.not_found);
    return undefined;
  }
  const { department } = res.locals;
  return { id: id.data, department: { id: department.id, venueId: department.venueId } };
}

export function shiftNeedController(shiftNeeds: ShiftNeedService) {
  const listShiftNeeds: DepartmentRequestHandler<object> = async (_req, res) => {
    const list = await shiftNeeds.list(res.locals.department);
    res.json(list.map((shiftNeed) => shiftNeedSchema.parse(shiftNeed)));
  };

  const addShiftNeed: DepartmentRequestHandler<object> = async (req, res) => {
    const request = parseBody(shiftNeedRequestSchema, req.body, res);
    if (!request) return;
    const result = await shiftNeeds.add(res.locals.department, request);
    if (!result.ok) return sendError(res, result.code);
    res.status(201).json(shiftNeedSchema.parse(result.shiftNeed));
  };

  const editShiftNeed: ShiftNeedRequestHandler = async (req, res) => {
    const key = shiftNeedKeyOrReject(res, req.params.shiftNeedId);
    if (!key) return;
    const request = parseBody(shiftNeedRequestSchema, req.body, res);
    if (!request) return;
    const result = await shiftNeeds.edit(key, request);
    if (!result.ok) return sendError(res, result.code);
    res.json(shiftNeedSchema.parse(result.shiftNeed));
  };

  const removeShiftNeed: ShiftNeedRequestHandler = async (req, res) => {
    const key = shiftNeedKeyOrReject(res, req.params.shiftNeedId);
    if (!key) return;
    const result = await shiftNeeds.remove(key);
    if (!result.ok) return sendError(res, result.code);
    res.status(204).end();
  };

  return { listShiftNeeds, addShiftNeed, editShiftNeed, removeShiftNeed };
}
