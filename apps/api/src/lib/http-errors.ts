import { apiErrorCode, type ApiErrorCode, type ApiErrorResponse } from '@rota-ready/shared';
import type { ErrorRequestHandler, Response } from 'express';
import type { RecordApiFailure } from '#src/modules/error-records/api-error-recorder.js';

export const apiErrorStatus = {
  invalid_request: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  venue_already_exists: 409,
  staff_member_email_taken: 409,
  shift_overlaps: 409,
  shift_overlaps_other_department: 409,
  shift_no_close: 409,
  rota_already_published: 409,
  rota_not_published: 409,
  rota_has_shifts: 409,
  rota_has_no_shifts: 409,
  rota_week_ended: 409,
  rota_row_shift_started: 409,
  shift_changed: 409,
  shift_out_of_date: 409,
  shift_started: 409,
  staff_member_has_upcoming_shifts: 409,
  staff_member_hours_out_of_date: 409,
  staff_member_limit_reached: 409,
  role_name_taken: 409,
  role_limit_reached: 409,
  role_is_usual_role: 409,
  department_name_taken: 409,
  department_limit_reached: 409,
  department_is_last: 409,
  department_has_roles: 409,
  department_has_upcoming_shifts: 409,
  special_day_taken: 409,
  special_day_past: 409,
  special_day_not_bank_holiday: 409,
  not_in_plan: 403,
  draft_unavailable: 503,
  draft_failed: 502,
  draft_needs_cover: 409,
  draft_in_progress: 409,
  draft_rate_limited: 429,
  internal_error: 500,
} as const satisfies Record<ApiErrorCode, number>;

export type ErrorStatuses<Code extends ApiErrorCode> = { readonly [C in Code]: (typeof apiErrorStatus)[C] };

export function sendError(res: Response, code: ApiErrorCode, details: Omit<ApiErrorResponse, 'code'> = {}): void {
  res.status(apiErrorStatus[code]).json({ code, ...details } satisfies ApiErrorResponse);
}

export const handleMalformedJson: ErrorRequestHandler = (error, _req, res, next) => {
  if (error instanceof SyntaxError && 'type' in error && error.type === 'entity.parse.failed') {
    sendError(res, apiErrorCode.invalid_request);
    return;
  }
  next(error);
};

export function handleUnexpectedError(recordFailure: RecordApiFailure): ErrorRequestHandler {
  return (error: Error, req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    res.err = error;
    sendError(res, apiErrorCode.internal_error);
    recordFailure(req, { message: error.message, stack: error.stack ?? '' });
  };
}
