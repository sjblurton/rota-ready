import type {
  ErrorGroupDetail,
  ErrorGroup as ErrorGroupResponse,
  ErrorOccurrence as ErrorOccurrenceResponse,
} from '@rota-ready/shared';
import type { ErrorGroup, ErrorOccurrence } from '#src/generated/prisma/client.js';

export function toErrorGroup(group: ErrorGroup): ErrorGroupResponse {
  return {
    id: group.id,
    source: group.source,
    message: group.message,
    screen: group.screen,
    count: group.count,
    firstSeenAt: group.firstSeenAt.toISOString(),
    lastSeenAt: group.lastSeenAt.toISOString(),
    mutedAt: group.mutedAt?.toISOString() ?? null,
  };
}

function toErrorOccurrence(occurrence: ErrorOccurrence): ErrorOccurrenceResponse {
  return {
    id: occurrence.id,
    kind: occurrence.kind,
    occurredAt: occurrence.occurredAt.toISOString(),
    appVersion: occurrence.appVersion,
    browser: occurrence.browser,
    venueId: occurrence.venueId,
    userId: occurrence.userId,
  };
}

export function toErrorGroupDetail(group: ErrorGroup, occurrences: readonly ErrorOccurrence[]): ErrorGroupDetail {
  return {
    ...toErrorGroup(group),
    stack: occurrences[0]?.stack ?? '',
    stackMapped: occurrences[0]?.stackMapped ?? false,
    occurrences: occurrences.map(toErrorOccurrence),
  };
}
