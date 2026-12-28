import { z } from 'zod';

export const validationMessage = {
  required: 'validation.required',
  invalid: 'validation.invalid',
  invalidEmail: 'validation.invalidEmail',
  venueNameTooLong: 'validation.venueNameTooLong',
  appLettersTooLong: 'validation.appLettersTooLong',
  appNameTooLong: 'validation.appNameTooLong',
  staffMemberNameTooLong: 'validation.staffMemberNameTooLong',
  roleNameTooLong: 'validation.roleNameTooLong',
  roleNameTaken: 'validation.roleNameTaken',
  departmentNameTooLong: 'validation.departmentNameTooLong',
  departmentNameTaken: 'validation.departmentNameTaken',
  staffMemberNeedsARole: 'validation.staffMemberNeedsARole',
  usualRoleNotTicked: 'validation.usualRoleNotTicked',
  invalidPhone: 'validation.invalidPhone',
  staffMemberEmailTaken: 'validation.staffMemberEmailTaken',
  shiftEndsBeforeStart: 'validation.shiftEndsBeforeStart',
  shiftTooLong: 'validation.shiftTooLong',
  shiftQuarterHour: 'validation.shiftQuarterHour',
  shiftOverlaps: 'validation.shiftOverlaps',
  shiftNoClose: 'validation.shiftNoClose',
  declineReasonTooLong: 'validation.declineReasonTooLong',
  shiftNotesTooLong: 'validation.shiftNotesTooLong',
  unavailableDateNoteTooLong: 'validation.unavailableDateNoteTooLong',
  unavailableLastDateBeforeFirst: 'validation.unavailableLastDateBeforeFirst',
  unavailableEndsBeforeStart: 'validation.unavailableEndsBeforeStart',
  instructionsTooLong: 'validation.instructionsTooLong',
  openingPeriodEmpty: 'validation.openingPeriodEmpty',
  openingPeriodsOverlap: 'validation.openingPeriodsOverlap',
  closeDownMinutes: 'validation.closeDownMinutes',
  specialDayNoteTooLong: 'validation.specialDayNoteTooLong',
  specialDayNeedsPeriod: 'validation.specialDayNeedsPeriod',
  specialDayTaken: 'validation.specialDayTaken',
  specialDayPast: 'validation.specialDayPast',
  specialDayNotBankHoliday: 'validation.specialDayNotBankHoliday',
  weeklyHours: 'validation.weeklyHours',
  targetHoursOverMaximum: 'validation.targetHoursOverMaximum',
  staffMemberNoteTooLong: 'validation.staffMemberNoteTooLong',
  shiftNeedHeadcount: 'validation.shiftNeedHeadcount',
} as const;

export type ValidationMessageKey = (typeof validationMessage)[keyof typeof validationMessage];

export function toSavedText(text: string) {
  return text.trim();
}

export function optionalText(maxLength: number, tooLong: ValidationMessageKey) {
  return z
    .string()
    .overwrite(toSavedText)
    .max(maxLength, tooLong)
    .nullish()
    .transform((text) => text || null);
}
