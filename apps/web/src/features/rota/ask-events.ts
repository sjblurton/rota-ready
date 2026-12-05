import { askEventSchema, type AskEvent } from '@rota-ready/shared';
import { typedEventsFrom, type EventStreamMessage } from '@/lib/event-stream';

export function askEventsFrom(messages: EventStreamMessage[]): AskEvent[] {
  return typedEventsFrom(askEventSchema, messages);
}
