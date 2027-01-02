import { z } from 'zod';
import { ROLE_LIMIT, staffMemberRoleSchema } from '../venue/role.js';
import { optionalText, validationMessage } from '../system/validation.js';
import { venuePathSchema } from '../venue/venue.js';

export const STAFF_MEMBER_NAME_MAX_LENGTH = 100;
export const STAFF_MEMBER_EMAIL_MAX_LENGTH = 254;
export const STAFF_MEMBER_PHONE_MAX_LENGTH = 30;
export const STAFF_MEMBER_NOTE_MAX_LENGTH = 500;
export const WEEKLY_HOURS_MAX = 168;
const QUARTERS_PER_HOUR = 4;

const PHONE_NUMBER = /^\+?[\d\s()-]*\d[\d\s()-]*$/;

const emailOrBlankSchema = z.union([z.literal(''), z.email(validationMessage.invalidEmail)]);

export const staffMemberContactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, validationMessage.required)
    .max(STAFF_MEMBER_NAME_MAX_LENGTH, validationMessage.staffMemberNameTooLong),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(
      emailOrBlankSchema.refine(
        (email) => email.length <= STAFF_MEMBER_EMAIL_MAX_LENGTH,
        validationMessage.invalidEmail,
      ),
    )
    .nullish()
    .transform((email) => email || null),
  phone: z
    .string()
    .trim()
    .max(STAFF_MEMBER_PHONE_MAX_LENGTH, validationMessage.invalidPhone)
    .refine((phone) => phone === '' || PHONE_NUMBER.test(phone), validationMessage.invalidPhone)
    .nullish()
    .transform((phone) => phone || null),
});

export type StaffMemberContact = z.output<typeof staffMemberContactSchema>;

export const staffMemberDetailsSchema = staffMemberContactSchema.extend({
  roleId: z.uuid(validationMessage.required),
});

export type StaffMemberDetails = z.output<typeof staffMemberDetailsSchema>;

const tickedRoleIds = z
  .array(z.uuid())
  .min(1, validationMessage.staffMemberNeedsARole)
  .max(ROLE_LIMIT)
  .transform((roleIds) => [...new Set(roleIds)]);

export const staffMemberWithRolesSchema = staffMemberContactSchema.extend({ roleIds: tickedRoleIds });

const seenVersion = { version: z.int().positive().optional() };

export const staffMemberContactRequestSchema = staffMemberContactSchema.extend(seenVersion);

export type StaffMemberContactRequest = z.output<typeof staffMemberContactRequestSchema>;

export const newStaffMemberSchema = z.union([staffMemberWithRolesSchema, staffMemberDetailsSchema]);

export type NewStaffMember = z.output<typeof newStaffMemberSchema>;

export const staffMemberRolesSchema = z
  .object({
    roleIds: tickedRoleIds,
    usualRoleId: z.uuid(validationMessage.required),
    shownRoleIds: z.array(z.uuid()).optional(),
  })
  .refine(({ roleIds, usualRoleId }) => roleIds.includes(usualRoleId), {
    path: ['usualRoleId'],
    error: validationMessage.usualRoleNotTicked,
  });

export type StaffMemberRoles = z.output<typeof staffMemberRolesSchema>;

export const staffMemberRolesRequestSchema = staffMemberRolesSchema.safeExtend(seenVersion);

export type StaffMemberRolesRequest = z.output<typeof staffMemberRolesRequestSchema>;

const weeklyHours = z
  .number(validationMessage.weeklyHours)
  .positive(validationMessage.weeklyHours)
  .max(WEEKLY_HOURS_MAX, validationMessage.weeklyHours)
  .refine((hours) => Number.isSafeInteger(hours * QUARTERS_PER_HOUR), validationMessage.weeklyHours)
  .nullable();

export const staffMemberHoursSchema = z
  .object({ targetHours: weeklyHours, maximumHours: weeklyHours })
  .refine(
    ({ targetHours, maximumHours }) => targetHours === null || maximumHours === null || targetHours <= maximumHours,
    { path: ['targetHours'], error: validationMessage.targetHoursOverMaximum },
  );

export type StaffMemberHours = z.output<typeof staffMemberHoursSchema>;

export const staffMemberHoursRequestSchema = staffMemberHoursSchema.safeExtend(seenVersion);

export type StaffMemberHoursRequest = z.output<typeof staffMemberHoursRequestSchema>;

export const staffMemberNoteSchema = z.object({
  note: optionalText(STAFF_MEMBER_NOTE_MAX_LENGTH, validationMessage.staffMemberNoteTooLong),
});

export type StaffMemberNote = z.output<typeof staffMemberNoteSchema>;

export const staffMemberNoteRequestSchema = staffMemberNoteSchema.extend(seenVersion);

export type StaffMemberNoteRequest = z.output<typeof staffMemberNoteRequestSchema>;

export const staffMemberSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  usualRole: staffMemberRoleSchema,
  roles: z.array(staffMemberRoleSchema),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  targetHours: z.number().nullable(),
  maximumHours: z.number().nullable(),
  version: z.int().positive(),
  note: z.string().nullable(),
});

export type StaffMember = z.infer<typeof staffMemberSchema>;

export const staffMemberListSchema = z.array(staffMemberSchema);

const nameCollator = new Intl.Collator('en-GB', { sensitivity: 'base', numeric: true });

export function byStaffMemberName(a: { name: string }, b: { name: string }): number {
  return nameCollator.compare(a.name, b.name);
}

export const staffMemberPathSchema = venuePathSchema.extend({ staffMemberId: z.uuid() });
