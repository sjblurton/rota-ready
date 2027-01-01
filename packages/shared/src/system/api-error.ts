import { z } from 'zod';

export const apiErrorCodeSchema = z.enum([
  'invalid_request',
  'unauthorized',
  'forbidden',
  'not_found',
  'venue_already_exists',
  'staff_member_email_taken',
  'shift_overlaps',
  'shift_overlaps_other_department',
  'shift_no_close',
  'rota_already_published',
  'rota_not_published',
  'rota_has_shifts',
  'rota_has_no_shifts',
  'rota_week_ended',
  'rota_row_shift_started',
  'shift_changed',
  'shift_out_of_date',
  'shift_started',
  'staff_member_has_upcoming_shifts',
  'staff_member_hours_out_of_date',
  'staff_member_limit_reached',
  'role_name_taken',
  'role_limit_reached',
  'role_is_usual_role',
  'department_name_taken',
  'department_limit_reached',
  'department_is_last',
  'department_has_roles',
  'department_has_upcoming_shifts',
  'special_day_taken',
  'special_day_past',
  'special_day_not_bank_holiday',
  'not_in_plan',
  'draft_unavailable',
  'draft_failed',
  'draft_needs_cover',
  'draft_in_progress',
  'draft_rate_limited',
  'internal_error',
]);

export const apiErrorCode = apiErrorCodeSchema.enum;

export type ApiErrorCode = z.infer<typeof apiErrorCodeSchema>;

export const otherDepartmentShiftSchema = z.object({
  department: z.string(),
  startsAt: z.iso.datetime(),
  endsAt: z.iso.datetime(),
  untilClose: z.boolean(),
});

export type OtherDepartmentShift = z.infer<typeof otherDepartmentShiftSchema>;

export const apiErrorResponseSchema = z.object({
  code: apiErrorCodeSchema,
  otherDepartmentShift: otherDepartmentShiftSchema.optional(),
});

export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;
