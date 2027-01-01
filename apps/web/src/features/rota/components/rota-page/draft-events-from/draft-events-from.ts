import { receivedDraftEventSchema } from '@rota-ready/shared';
import { typedEventsFrom, type EventStreamMessage } from '@/lib/event-stream/event-stream';

export function draftEventsFrom(messages: EventStreamMessage[]) {
  return typedEventsFrom(receivedDraftEventSchema, messages);
}
