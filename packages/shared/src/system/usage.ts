import { z } from 'zod';
import { planSchema } from '../venue/plan.js';

export const USAGE_SCREEN_MAX_LENGTH = 200;
export const USAGE_SCREENS_SHOWN = 50;
export const USAGE_SHORT_WINDOW_DAYS = 7;
export const USAGE_LONG_WINDOW_DAYS = 30;

export const usageEventNameSchema = z.enum(['draft_started', 'draft_finished', 'rota_published', 'staff_member_added']);

export const usageEventName = usageEventNameSchema.enum;

export type UsageEventName = z.infer<typeof usageEventNameSchema>;

export const usageEventNames = usageEventNameSchema.options;

export const usageKindSchema = z.enum(['page_view', 'event']);

export const usageKind = usageKindSchema.enum;

export type UsageKind = z.infer<typeof usageKindSchema>;

export const pageViewRequestSchema = z.object({
  kind: z.literal(usageKind.page_view),
  screen: z
    .string()
    .regex(/^\/[^?#\s]*$/)
    .transform((screen) => screen.slice(0, USAGE_SCREEN_MAX_LENGTH)),
  venueId: z.uuid().nullable(),
});

export const STAFF_LINK_SCREEN = '/s/:token';

export const staffLinkPageViewRequestSchema = z.object({});

function namedEventRequestSchema<Name extends UsageEventName>(name: Name) {
  return z.object({ kind: z.literal(usageKind.event), name: z.literal(name), venueId: z.uuid() });
}

export const usageEventRequestSchemas = {
  draft_started: namedEventRequestSchema(usageEventName.draft_started),
  draft_finished: namedEventRequestSchema(usageEventName.draft_finished),
  rota_published: namedEventRequestSchema(usageEventName.rota_published),
  staff_member_added: namedEventRequestSchema(usageEventName.staff_member_added),
} satisfies Record<UsageEventName, z.ZodType>;

export const recordUsageRequestSchema = z.union([
  pageViewRequestSchema,
  usageEventRequestSchemas.draft_started,
  usageEventRequestSchemas.draft_finished,
  usageEventRequestSchemas.rota_published,
  usageEventRequestSchemas.staff_member_added,
]);

export type RecordUsageRequest = z.input<typeof recordUsageRequestSchema>;

export type RecordUsage = z.output<typeof recordUsageRequestSchema>;

const usageCountSchema = z.object({
  last7Days: z.number().int(),
  last30Days: z.number().int(),
});

const screenUsageCountSchema = usageCountSchema.extend({ screen: z.string() });

export const usageSummarySchema = z.object({
  venueCount: z.number().int(),
  events: z.array(usageCountSchema.extend({ name: usageEventNameSchema })),
  screens: z.array(screenUsageCountSchema),
});

export type UsageSummary = z.infer<typeof usageSummarySchema>;

export const operatorVenueSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  plan: planSchema,
  lastActiveAt: z.iso.datetime().nullable(),
  eventsLast30Days: z.number().int(),
});

export type OperatorVenue = z.infer<typeof operatorVenueSchema>;

export const operatorVenueListSchema = z.array(operatorVenueSchema);

export const operatorVenuePathSchema = z.object({ venueId: z.uuid() });
