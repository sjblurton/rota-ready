import { z } from 'zod';

export const ERROR_MESSAGE_MAX_LENGTH = 300;
export const ERROR_STACK_MAX_LENGTH = 8000;
export const ERROR_SCREEN_MAX_LENGTH = 200;
export const ERROR_OCCURRENCES_SHOWN = 20;
export const ERROR_GROUPS_SHOWN = 100;

export const errorSourceSchema = z.enum(['browser', 'api', 'staff_link']);

export const errorSource = errorSourceSchema.enum;

export type ErrorSource = z.infer<typeof errorSourceSchema>;

export const errorKindSchema = z.enum(['crash', 'uncaught', 'rejection', 'server_error', 'network']);

export const errorKind = errorKindSchema.enum;

export type ErrorKind = z.infer<typeof errorKindSchema>;

function cappedText(maxLength: number) {
  return z.string().transform((text) => text.slice(0, maxLength));
}

export const reportBrowserErrorRequestSchema = z.object({
  kind: errorKindSchema,
  message: cappedText(ERROR_MESSAGE_MAX_LENGTH),
  stack: cappedText(ERROR_STACK_MAX_LENGTH),
  screen: cappedText(ERROR_SCREEN_MAX_LENGTH),
  appVersion: cappedText(64),
  browser: cappedText(64),
  venueId: z.uuid().nullable(),
});

export const reportStaffLinkErrorRequestSchema = reportBrowserErrorRequestSchema.omit({
  venueId: true,
  screen: true,
});

export type ReportStaffLinkErrorRequest = z.input<typeof reportStaffLinkErrorRequestSchema>;

export type ReportStaffLinkError = z.output<typeof reportStaffLinkErrorRequestSchema>;

export type ReportBrowserErrorRequest = z.input<typeof reportBrowserErrorRequestSchema>;

export type ReportBrowserError = z.output<typeof reportBrowserErrorRequestSchema>;

export const errorGroupSchema = z.object({
  id: z.uuid(),
  source: errorSourceSchema,
  message: z.string(),
  screen: z.string(),
  count: z.number().int(),
  firstSeenAt: z.iso.datetime(),
  lastSeenAt: z.iso.datetime(),
  mutedAt: z.iso.datetime().nullable(),
});

export type ErrorGroup = z.infer<typeof errorGroupSchema>;

export const errorGroupListSchema = z.array(errorGroupSchema);

export const errorOccurrenceSchema = z.object({
  id: z.uuid(),
  kind: errorKindSchema,
  occurredAt: z.iso.datetime(),
  appVersion: z.string(),
  browser: z.string(),
  venueId: z.uuid().nullable(),
  userId: z.uuid().nullable(),
});

export type ErrorOccurrence = z.infer<typeof errorOccurrenceSchema>;

export const errorGroupDetailSchema = errorGroupSchema.extend({
  stack: z.string(),
  stackMapped: z.boolean(),
  occurrences: z.array(errorOccurrenceSchema),
});

export type ErrorGroupDetail = z.infer<typeof errorGroupDetailSchema>;

export const errorGroupPathSchema = z.object({ groupId: z.uuid() });
