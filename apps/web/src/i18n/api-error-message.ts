import type { ApiErrorCode } from '@rota-ready/shared';
import type { ParseKeys, TFunction } from 'i18next';
import { ApiError } from '@/lib/api/api';

const messageKeys = {
  invalid_request: 'errors.invalidRequest',
  unauthorized: 'errors.unauthorized',
  forbidden: 'errors.forbidden',
  not_found: 'errors.notFound',
  venue_already_exists: 'errors.venueAlreadyExists',
  staff_member_email_taken: 'validation.staffMemberEmailTaken',
  shift_overlaps: 'validation.shiftOverlaps',
  shift_overlaps_other_department: 'validation.shiftOverlaps',
  shift_no_close: 'validation.shiftNoClose',
  rota_already_published: 'errors.rotaAlreadyPublished',
  rota_not_published: 'errors.rotaNotPublished',
  rota_has_shifts: 'errors.rotaHasShifts',
  rota_has_no_shifts: 'errors.rotaHasNoShifts',
  rota_week_ended: 'errors.rotaWeekEnded',
  rota_row_shift_started: 'errors.rotaRowShiftStarted',
  shift_changed: 'errors.shiftChanged',
  shift_out_of_date: 'errors.shiftOutOfDate',
  shift_started: 'errors.shiftStarted',
  staff_member_has_upcoming_shifts: 'errors.staffMemberHasUpcomingShifts',
  staff_member_hours_out_of_date: 'errors.staffMemberHoursOutOfDate',
  staff_member_limit_reached: 'errors.staffMemberLimitReached',
  role_name_taken: 'errors.roleNameTaken',
  role_limit_reached: 'errors.roleLimitReached',
  role_is_usual_role: 'errors.roleIsUsualRole',
  department_name_taken: 'errors.departmentNameTaken',
  department_limit_reached: 'errors.departmentLimitReached',
  department_is_last: 'errors.departmentIsLast',
  department_has_roles: 'errors.departmentHasRoles',
  department_has_upcoming_shifts: 'errors.departmentHasUpcomingShifts',
  special_day_taken: 'validation.specialDayTaken',
  special_day_past: 'validation.specialDayPast',
  special_day_not_bank_holiday: 'validation.specialDayNotBankHoliday',
  not_in_plan: 'errors.notInPlan',
  draft_unavailable: 'errors.draftUnavailable',
  draft_failed: 'errors.draftFailed',
  draft_needs_cover: 'errors.draftNeedsCover',
  draft_in_progress: 'errors.draftInProgress',
  draft_rate_limited: 'errors.draftRateLimited',
  internal_error: 'errors.internal',
} as const satisfies Record<ApiErrorCode, ParseKeys>;

export function apiErrorCodeMessage(t: TFunction, code: ApiErrorCode | undefined): string {
  return code ? t(messageKeys[code]) : t('errors.generic');
}

export function apiErrorMessage(t: TFunction, error: unknown): string {
  return apiErrorCodeMessage(t, error instanceof ApiError ? error.code : undefined);
}
