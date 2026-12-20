import { z } from 'zod';
import { planSchema } from './plan.js';
import { validationMessage } from '../system/validation.js';

export const DEFAULT_TIME_ZONE = 'Europe/London';
export const VENUE_NAME_MAX_LENGTH = 100;
export const DEFAULT_CLOSE_DOWN_MINUTES = 60;
export const CLOSE_DOWN_MAX_MINUTES = 240;

function canonicalTimeZone(timeZone: string): string | undefined {
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone }).resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

export const timeZoneSchema = z.string(validationMessage.required).transform((timeZone, context) => {
  const canonical = canonicalTimeZone(timeZone);
  if (!canonical) {
    context.addIssue({ code: 'custom', message: validationMessage.invalid });
    return z.NEVER;
  }
  return canonical;
});

export const venueNameSchema = z
  .string()
  .trim()
  .min(1, validationMessage.required)
  .max(VENUE_NAME_MAX_LENGTH, validationMessage.venueNameTooLong);

export const memberRoleSchema = z.enum(['owner', 'manager']);

export const memberRole = memberRoleSchema.enum;

export type MemberRole = z.infer<typeof memberRoleSchema>;

export const venueSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  timeZone: z.string(),
  plan: planSchema,
  canDraftRota: z.boolean(),
  memberRole: memberRoleSchema,
});

export type Venue = z.infer<typeof venueSchema>;

export const venueListSchema = z.array(venueSchema);

export const createVenueRequestSchema = z.object({
  name: venueNameSchema,
  timeZone: timeZoneSchema,
});

export type CreateVenueRequest = z.output<typeof createVenueRequestSchema>;

export const renameVenueRequestSchema = z.object({
  name: venueNameSchema,
});

export type RenameVenueRequest = z.output<typeof renameVenueRequestSchema>;

export const closeDownMinutesSchema = z
  .number(validationMessage.closeDownMinutes)
  .int(validationMessage.closeDownMinutes)
  .min(0, validationMessage.closeDownMinutes)
  .max(CLOSE_DOWN_MAX_MINUTES, validationMessage.closeDownMinutes);

export const closeDownTimeRequestSchema = z.object({
  closeDownMinutes: closeDownMinutesSchema,
});

export type CloseDownTimeRequest = z.output<typeof closeDownTimeRequestSchema>;

export const venuePathSchema = z.object({ venueId: z.uuid() });
