import { z } from 'zod';
import { openingPeriodsSchema } from './opening-hours.js';
import type { SpecialDayRule } from './special-day-rule.js';
import { optionalText, validationMessage } from '../system/validation.js';
import { venuePathSchema } from './venue.js';
import { isLocalDate } from '../time/week.js';

export const SPECIAL_DAY_NOTE_MAX_LENGTH = 100;

const specialDayDateSchema = z
  .string()
  .min(1, { error: validationMessage.required, abort: true })
  .refine(isLocalDate, validationMessage.invalid);

const specialDayNoteSchema = optionalText(SPECIAL_DAY_NOTE_MAX_LENGTH, validationMessage.specialDayNoteTooLong);

export const specialDayHoursSchema = z.enum(['closed', 'open']);

export const specialDayHours = specialDayHoursSchema.enum;

export const departmentHoursSchema = z.enum(['usual', 'closed', 'open']);

export const departmentHours = departmentHoursSchema.enum;

const periodsOfOpenDaySchema = openingPeriodsSchema.refine((periods) => periods.length > 0, {
  error: validationMessage.specialDayNeedsPeriod,
});

function specialDayDepartmentSchemaWith<Periods extends z.ZodType>(periods: Periods) {
  return z.discriminatedUnion('hours', [
    z.object({ departmentId: z.uuid(), hours: z.literal(departmentHours.usual) }),
    z.object({ departmentId: z.uuid(), hours: z.literal(departmentHours.closed) }),
    z.object({ departmentId: z.uuid(), hours: z.literal(departmentHours.open), periods }),
  ]);
}

const specialDayDepartmentRequestSchema = specialDayDepartmentSchemaWith(periodsOfOpenDaySchema);

function eachDepartmentOnce(departments: { departmentId: string }[]): boolean {
  return new Set(departments.map(({ departmentId }) => departmentId)).size === departments.length;
}

export const specialDayRequestSchema = z.object({
  date: specialDayDateSchema,
  note: specialDayNoteSchema,
  periods: openingPeriodsSchema,
  departments: z.array(specialDayDepartmentRequestSchema).refine(eachDepartmentOnce).default([]),
  repeatsEveryYear: z.boolean().default(false),
  followsBankHoliday: z.boolean().default(false),
});

export type SpecialDayRequest = z.output<typeof specialDayRequestSchema>;

export type SpecialDayDepartment = z.output<typeof specialDayDepartmentRequestSchema>;

export const departmentFormHoursSchema = z.enum(['sameAsEveryDepartment', ...departmentHoursSchema.options]);

export const departmentFormHours = departmentFormHoursSchema.enum;

const unvalidatedPeriodsSchema = z.array(z.unknown());

const departmentFormSchema = z.discriminatedUnion('hours', [
  z.object({
    departmentId: z.string(),
    hours: z.enum([departmentFormHours.sameAsEveryDepartment, departmentFormHours.usual, departmentFormHours.closed]),
    periods: unvalidatedPeriodsSchema,
  }),
  z.object({ departmentId: z.string(), hours: z.literal(departmentFormHours.open), periods: periodsOfOpenDaySchema }),
]);

type DepartmentFormOutput = z.output<typeof departmentFormSchema>;

function departmentRequestOf(department: DepartmentFormOutput): SpecialDayDepartment | null {
  const { departmentId } = department;
  if (department.hours === departmentFormHours.open) {
    return { departmentId, hours: department.hours, periods: department.periods };
  }
  if (department.hours === departmentFormHours.sameAsEveryDepartment) {
    return null;
  }
  return { departmentId, hours: department.hours };
}

const openHoursSchema = z.literal(specialDayHours.open);
const closedHoursSchema = z.literal(specialDayHours.closed);
export const specialDayFormSchema = z
  .object({
    date: specialDayDateSchema,
    note: specialDayNoteSchema,
    repeatsEveryYear: z.boolean(),
    departments: z.array(departmentFormSchema),
  })
  .and(
    z.discriminatedUnion('hours', [
      z.object({ hours: closedHoursSchema, periods: unvalidatedPeriodsSchema }),
      z.object({ hours: openHoursSchema, periods: periodsOfOpenDaySchema }),
    ]),
  )
  .transform((form): SpecialDayRequest => ({
    date: form.date,
    note: form.note,
    periods: form.hours === specialDayHours.open ? form.periods : [],
    departments: form.departments.map(departmentRequestOf).filter((department) => department !== null),
    repeatsEveryYear: form.repeatsEveryYear,
    followsBankHoliday: false,
  }));

export type SpecialDayForm = z.input<typeof specialDayFormSchema>;

export const shownPeriodsSchema = z.array(z.object({ opensAt: z.string(), closesAt: z.string() }));

const followedBankHolidaySchema = z.object({ title: z.string(), dates: z.array(z.string()) });

export const specialDaySchema = z.object({
  id: z.uuid(),
  date: z.string(),
  note: z.string().nullable(),
  periods: shownPeriodsSchema,
  departments: z.array(specialDayDepartmentSchemaWith(shownPeriodsSchema)),
  repeatsEveryYear: z.boolean(),
  followsBankHoliday: followedBankHolidaySchema.nullable(),
});

export type SpecialDay = z.infer<typeof specialDaySchema>;

export const specialDayListSchema = z.array(specialDaySchema);

export const specialDayPathSchema = venuePathSchema.extend({ specialDayId: z.uuid() });

export interface DepartmentSpecialDayRule extends SpecialDayRule {
  keepsUsualHours?: boolean;
  note?: string | null;
}

export function specialDayRulesOfDepartment<Rule extends SpecialDayRule & { departments: SpecialDayDepartment[] }>(
  departmentId: string,
  specialDays: Rule[],
): (Rule & DepartmentSpecialDayRule)[] {
  return specialDays.map((specialDay) => {
    const choice = specialDay.departments.find((department) => department.departmentId === departmentId);
    if (!choice) {
      return specialDay;
    }
    if (choice.hours === departmentHours.usual) {
      return { ...specialDay, periods: [], keepsUsualHours: true };
    }
    return { ...specialDay, periods: choice.hours === departmentHours.open ? choice.periods : [] };
  });
}
