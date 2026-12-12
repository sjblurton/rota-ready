import { apiErrorCode } from '@rota-ready/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { sendError } from '#src/lib/http-errors.js';
import type { DepartmentLocals, DepartmentRequestHandler } from '#src/features/departments/require-department.js';
import type { ShiftNeedKey } from './shift-need-data.js';

export type ShiftNeedRequestHandler = DepartmentRequestHandler<{ shiftNeedId: string }>;

const shiftNeedIdSchema = z.uuid();

export function shiftNeedKeyOrReject(
  res: Response<unknown, DepartmentLocals>,
  shiftNeedId: string,
): ShiftNeedKey | undefined {
  const id = shiftNeedIdSchema.safeParse(shiftNeedId);
  if (!id.success) {
    sendError(res, apiErrorCode.not_found);
    return undefined;
  }
  const { department } = res.locals;
  return { id: id.data, department: { id: department.id, venueId: department.venueId } };
}
