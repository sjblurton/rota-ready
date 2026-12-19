import { usageEventName, type UsageEventName } from '@rota-ready/shared';
import { ErrorKind, ErrorSource, UsageKind, type Plan } from '#src/generated/prisma/client.js';

const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;
const HOURS_PER_DAY = 24;
const SEEDED_APP_VERSION = '4f1c9ab';
const SEEDED_BROWSERS = ['Chrome 131', 'Firefox 133', 'Safari 18'] as const;

const SCREEN_VIEWS: readonly [screen: string, perWeek: number][] = [
  ['/venues/:venueId/rota/:weekStart', 14],
  ['/venues/:venueId/staff', 6],
  ['/venues/:venueId', 4],
  ['/venues/:venueId/rota', 3],
  ['/help', 1],
];

const EVENTS: readonly [name: UsageEventName, perWeek: number][] = [
  [usageEventName.rota_published, 3],
  [usageEventName.staff_member_added, 2],
  [usageEventName.draft_started, 2],
  [usageEventName.draft_finished, 1],
];

const WEEKS_SEEDED = 4;
const HOURS_PER_WEEK = 7 * HOURS_PER_DAY;

const MAPPED_STACK = [
  'TypeError: Cannot read properties of undefined (reading "name")',
  '    at shiftLabel (src/features/rota/utils/shift-label/shift-label.ts:14:22)',
  '    at ShiftCell (src/features/rota/components/shift-cell/shift-cell.tsx:31:18)',
  '    at RotaGrid (src/features/rota/components/rota-grid/rota-grid.tsx:58:9)',
].join('\n');

const MINIFIED_STACK = [
  'TypeError: Failed to fetch',
  '    at e (https://rota-ready.example/assets/index-9d3f1c2a.js:1:48213)',
  '    at async t (https://rota-ready.example/assets/index-9d3f1c2a.js:1:51877)',
].join('\n');

const API_STACK = [
  'Error: Connection terminated due to connection timeout',
  '    at Connection.<anonymous> (src/lib/db.ts:27:15)',
  '    at listVenueStaff (src/routes/staff-members/list-staff-members/list-staff-members-service.ts:19:11)',
].join('\n');

interface PlannedErrorGroup {
  source: ErrorSource;
  kind: ErrorKind;
  message: string;
  screen: string;
  stack: string;
  stackMapped: boolean;
  hoursAgo: readonly number[];
  withUser: boolean;
}

const ERROR_GROUPS: readonly PlannedErrorGroup[] = [
  {
    source: ErrorSource.browser,
    kind: ErrorKind.uncaught,
    message: 'Cannot read properties of undefined (reading "name")',
    screen: '/venues/:venueId/rota/:weekStart',
    stack: MAPPED_STACK,
    stackMapped: true,
    hoursAgo: [3, 20, 52, 130, 200],
    withUser: true,
  },
  {
    source: ErrorSource.browser,
    kind: ErrorKind.network,
    message: 'Failed to fetch',
    screen: '/venues/:venueId/staff',
    stack: MINIFIED_STACK,
    stackMapped: false,
    hoursAgo: [30, 75, 300],
    withUser: true,
  },
  {
    source: ErrorSource.api,
    kind: ErrorKind.server_error,
    message: 'Connection terminated due to connection timeout',
    screen: '/api/venues/:venueId/staff-members',
    stack: API_STACK,
    stackMapped: false,
    hoursAgo: [100, 410],
    withUser: false,
  },
  {
    source: ErrorSource.staff_link,
    kind: ErrorKind.network,
    message: 'Load failed',
    screen: '/s/:token',
    stack: '',
    stackMapped: false,
    hoursAgo: [8],
    withUser: false,
  },
];

function hoursBefore(now: Date, hours: number) {
  return new Date(now.getTime() - hours * MILLISECONDS_PER_HOUR);
}

function spreadOverWeeks(count: number, now: Date) {
  const spanInHours = HOURS_PER_WEEK * WEEKS_SEEDED - 2;
  return Array.from({ length: count }, (_, index) => hoursBefore(now, 1 + Math.floor((index * spanInHours) / count)));
}

type OperatorRecordsForArgs = { id: string; plan: Plan };

export function operatorRecordsFor(venue: OperatorRecordsForArgs, userId: string, now: Date) {
  const venueId = venue.id;
  const plan = venue.plan;
  const usageRecords = [
    ...SCREEN_VIEWS.flatMap(([screen, perWeek]) =>
      spreadOverWeeks(perWeek * WEEKS_SEEDED, now).map((occurredAt) => ({
        kind: UsageKind.page_view,
        screen,
        venueId,
        userId,
        plan,
        occurredAt,
      })),
    ),
    ...EVENTS.flatMap(([name, perWeek]) =>
      spreadOverWeeks(perWeek * WEEKS_SEEDED, now).map((occurredAt) => ({
        kind: UsageKind.event,
        name,
        venueId,
        userId,
        plan,
        occurredAt,
      })),
    ),
  ];

  return {
    usageRecords,
    errorGroups: ERROR_GROUPS.map((group) => {
      const seenAt = group.hoursAgo.map((hours) => hoursBefore(now, hours));
      return {
        group: {
          source: group.source,
          message: group.message,
          screen: group.screen,
          count: seenAt.length,
          firstSeenAt: seenAt[seenAt.length - 1] ?? now,
          lastSeenAt: seenAt[0] ?? now,
        },
        occurrences: seenAt.map((occurredAt, index) => ({
          kind: group.kind,
          stack: group.stack,
          stackMapped: group.stackMapped,
          appVersion: SEEDED_APP_VERSION,
          browser: SEEDED_BROWSERS[index % SEEDED_BROWSERS.length] ?? SEEDED_BROWSERS[0],
          venueId: group.source === ErrorSource.staff_link || group.withUser ? venueId : null,
          userId: group.withUser ? userId : null,
          occurredAt,
        })),
      };
    }),
  };
}
